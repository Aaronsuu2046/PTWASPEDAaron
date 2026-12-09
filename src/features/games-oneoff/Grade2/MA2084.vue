<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>
      <p class="question">哪一個裝得多，圈圈看。</p>

      <div class="play">
        <div class="stage">
          <svg
            ref="svg"
            class="scene"
            viewBox="50 0 810 510"
            @pointermove="onDrag"
            @pointerup="endDrag"
            @pointercancel="cancelDrag"
          >
            <g
              v-for="(source, r) in gameData.sources"
              :key="`row-${r}`"
              :data-row="r"
            >
              <rect
                x="10"
                :y="rowGround(r)"
                width="880"
                height="8"
                rx="4"
                fill="#d7ccc8"
              />
              <text x="24" :y="rowGround(r) - 8" class="row-name">
                {{ source.label }}
              </text>
              <!-- 五個相同的小杯 -->
              <g
                v-for="i in SMALL_COUNT"
                :key="`cup-${r}-${i}`"
                class="small"
                :class="{
                  'small--target':
                    dropCup && dropCup.r === r && dropCup.i === i - 1,
                }"
                :data-small="`${r}-${i - 1}`"
                :data-filled="filled[r][i - 1]"
                @click="tapSmall(r, i - 1)"
              >
                <rect
                  :x="smallX(i - 1) - 45"
                  :y="rowGround(r) - 95"
                  width="90"
                  height="99"
                  rx="10"
                  fill="transparent"
                />
                <g
                  :transform="`translate(${smallX(i - 1)} ${rowGround(r)}) scale(${SMALL_SCALE})`"
                >
                  <DrinkVessel
                    shape="small-cup"
                    :volume="smallVolume(r, i - 1)"
                    :color="WATER"
                  />
                </g>
              </g>
              <text
                :x="SMALL_X0 + 2 * SMALL_GAP"
                :y="rowGround(r) + 30"
                class="count"
                :data-count="r"
              >
                倒滿 {{ filledCount(r) }} 杯
              </text>
            </g>

            <!-- 水流 -->
            <line
              v-if="stream"
              :x1="stream.x"
              :y1="stream.y1"
              :x2="stream.x"
              :y2="stream.y2"
              :stroke="WATER"
              stroke-width="7"
              stroke-linecap="round"
              data-stream
            />

            <!-- 原來的容器（點它、點空小杯，或拖到空小杯上） -->
            <g
              v-for="(source, r) in gameData.sources"
              :key="`src-${r}`"
              :transform="sourceTransform(r)"
              class="source"
              :class="{
                'source--ready': remaining[r] > 0 && !pour,
                'source--empty': remaining[r] === 0 && pour?.r !== r,
              }"
              :data-source="r"
              @pointerdown="startDrag($event, r)"
              @click="tapSource(r)"
            >
              <DrinkVessel
                :shape="source.shape"
                :tint="source.tint"
                :volume="sourceVolume(r)"
                :color="WATER"
                :x="0"
                :y="sourceH(r) / 2"
              />
            </g>
          </svg>
        </div>

        <!-- 選項：圈起來 -->
        <div class="options">
          <button
            v-for="opt in OPTIONS"
            :key="opt"
            type="button"
            class="option"
            :class="{
              'option--picked': picked === opt,
              'option--wrong': wrongPick === opt,
              'option--right': answered && opt === gameData.answer,
            }"
            :data-option="opt"
            :disabled="answered"
            @click="pick(opt)"
          >
            {{ opt }}
          </button>
        </div>
      </div>

      <p
        class="feedback"
        :class="{
          'feedback--ok': answered,
          'feedback--info': feedbackInfo && !answered,
          'feedback--hidden': !feedback,
        }"
      >
        {{ feedback || "-" }}
      </p>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import DrinkVessel from "./components/DrinkVessel.vue";
import { capacity, totalHeight, levelOf, rimHalfWidth } from "./lib/vessels.js";

const WATER = "#4fc3f7";
const OPTIONS = ["甲杯", "乙杯", "一樣多"];
const SMALL_COUNT = 5;
const SMALL_X0 = 300;
const SMALL_GAP = 115;
// 小杯畫大一點（只放大圖，不影響容量計算）
const SMALL_SCALE = 1.4;
const SOURCE_X = 150;
const TILT = 100;
const POUR_MS = 1300;
const DRAG_THRESHOLD = 8;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// 杯子裝多少－用同容量小杯比較
// 題目 { code, sources: [{ label, shape, tint }]（甲、乙）, counts: [甲杯數, 乙杯數], answer }
// 甲、乙各有一排 5 個相同的小杯；點容器（或點空小杯、或把容器拖到空小杯上）就倒滿一小杯，
// 容器水位逐步降低，倒滿應有的杯數後變空；同一小杯只能裝滿一次。兩邊都倒完後圈甲杯／乙杯／一樣多
export default {
  name: "MA2084",
  components: { DrinkVessel },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      WATER,
      OPTIONS,
      SMALL_COUNT,
      SMALL_X0,
      SMALL_GAP,
      SMALL_SCALE,
      // 每排還能倒幾杯
      remaining: [...this.gameData.counts],
      filled: this.gameData.sources.map(() => Array(SMALL_COUNT).fill(false)),
      pour: null,
      raf: null,
      drag: null,
      dropCup: null,
      suppressClick: false,
      picked: null,
      wrongPick: null,
      answered: false,
      feedback: "",
      feedbackInfo: false,
    };
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content ||
        "倒進相同的杯子裡，比比看哪一個裝的水比較多？"
      );
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    smallCap() {
      return capacity("small-cup");
    },
    allPoured() {
      return this.remaining.every((n) => n === 0) && !this.pour;
    },
    stream() {
      if (!this.pour) return null;
      const f = (this.pour.t - 0.3) / 0.45;
      if (f <= 0 || f >= 1) return null;
      const { r, i } = this.pour;
      const mouth = this.mouthAt(r);
      const level = levelOf("small-cup", this.smallVolume(r, i));
      return {
        x: mouth.x,
        y1: mouth.y,
        y2: this.rowGround(r) - level * SMALL_SCALE,
      };
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    cancelAnimationFrame(this.raf);
  },
  methods: {
    rowGround(r) {
      return 235 + r * 240;
    },
    smallX(i) {
      return SMALL_X0 + i * SMALL_GAP;
    },
    sourceH(r) {
      return totalHeight(this.gameData.sources[r].shape);
    },
    filledCount(r) {
      return this.filled[r].filter(Boolean).length;
    },
    pourFraction() {
      return this.pour ? clamp01((this.pour.t - 0.3) / 0.45) : 0;
    },
    smallVolume(r, i) {
      if (this.pour && this.pour.r === r && this.pour.i === i)
        return this.smallCap * this.pourFraction();
      return this.filled[r][i] ? this.smallCap : 0;
    },
    sourceVolume(r) {
      let cups = this.remaining[r];
      if (this.pour?.r === r) cups += 1 - this.pourFraction();
      return cups * this.smallCap;
    },
    home(r) {
      return [SOURCE_X, this.rowGround(r) - this.sourceH(r) / 2];
    },
    pourSpot(r, i) {
      const a = (TILT * Math.PI) / 180;
      const rim = rimHalfWidth(this.gameData.sources[r].shape);
      const h2 = this.sourceH(r) / 2;
      const mx = rim * Math.cos(a) + h2 * Math.sin(a);
      const my = rim * Math.sin(a) - h2 * Math.cos(a);
      return [
        this.smallX(i) - mx,
        this.rowGround(r) - totalHeight("small-cup") * SMALL_SCALE - 14 - my,
      ];
    },
    pose(r) {
      const [hx, hy] = this.home(r);
      if (this.drag?.r === r && this.drag.moved)
        return { x: this.drag.x, y: this.drag.y, angle: 0 };
      if (this.pour?.r !== r) return { x: hx, y: hy, angle: 0 };
      const { t, i, from } = this.pour;
      const spot = this.pourSpot(r, i);
      if (t < 0.3) {
        const p = ease(t / 0.3);
        return {
          x: lerp(from[0], spot[0], p),
          y: lerp(from[1], spot[1], p),
          angle: TILT * p,
        };
      }
      if (t < 0.8) return { x: spot[0], y: spot[1], angle: TILT };
      const p = ease((t - 0.8) / 0.2);
      return {
        x: lerp(spot[0], hx, p),
        y: lerp(spot[1], hy, p),
        angle: TILT * (1 - p),
      };
    },
    sourceTransform(r) {
      const { x, y, angle } = this.pose(r);
      return `translate(${x} ${y}) rotate(${angle})`;
    },
    mouthAt(r) {
      const { x, y, angle } = this.pose(r);
      const a = (angle * Math.PI) / 180;
      const lx = rimHalfWidth(this.gameData.sources[r].shape);
      const ly = -this.sourceH(r) / 2;
      return {
        x: x + lx * Math.cos(a) - ly * Math.sin(a),
        y: y + lx * Math.sin(a) + ly * Math.cos(a),
      };
    },

    // ── 倒一小杯 ──
    nextEmpty(r) {
      const i = this.filled[r].findIndex((f) => !f);
      return i >= 0 ? i : null;
    },
    startPour(r, i, from) {
      if (this.pour || this.answered) return;
      if (this.remaining[r] === 0) {
        this.feedback = `${this.gameData.sources[r].label}已經倒完了！`;
        this.feedbackInfo = true;
        return;
      }
      if (i === null || this.filled[r][i]) {
        this.feedback = "這個小杯已經裝滿了，換一個空杯喔！";
        this.feedbackInfo = true;
        return;
      }
      this.feedback = "";
      this.pour = { r, i, t: 0, from };
      const begin = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - begin) / POUR_MS);
        this.pour = { ...this.pour, t };
        if (t < 1) {
          this.raf = requestAnimationFrame(step);
        } else {
          const filled = this.filled.map((row) => [...row]);
          filled[r][i] = true;
          this.filled = filled;
          const remaining = [...this.remaining];
          remaining[r] -= 1;
          this.remaining = remaining;
          this.pour = null;
          this.raf = null;
          if (remaining[r] === 0) {
            this.feedback = `${this.gameData.sources[r].label}倒完了，一共倒滿 ${this.filledCount(r)} 杯。`;
            this.feedbackInfo = true;
          }
          if (this.allPoured) {
            this.feedback = `都倒完了！甲倒滿 ${this.filledCount(0)} 杯，乙倒滿 ${this.filledCount(1)} 杯，哪一個裝得多？`;
            this.feedbackInfo = true;
          }
        }
      };
      this.raf = requestAnimationFrame(step);
    },
    tapSource(r) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      this.startPour(r, this.nextEmpty(r), this.home(r));
    },
    // 點小杯：把同一排的容器倒進這一杯（已裝滿的杯子會提示換一杯）
    tapSmall(r, i) {
      this.startPour(r, i, this.home(r));
    },
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    smallAt(r, x) {
      const i = Math.round((x - SMALL_X0) / SMALL_GAP);
      if (i < 0 || i >= SMALL_COUNT || Math.abs(x - this.smallX(i)) > 55)
        return null;
      return { r, i };
    },
    startDrag(event, r) {
      if (this.pour || this.answered || this.remaining[r] === 0) return;
      if (event.button !== undefined && event.button !== 0) return;
      const p = this.toSvg(event);
      const [hx, hy] = this.home(r);
      this.drag = {
        r,
        startX: event.clientX,
        startY: event.clientY,
        dx: hx - p.x,
        dy: hy - p.y,
        x: hx,
        y: hy,
        moved: false,
      };
      this.suppressClick = false;
    },
    onDrag(event) {
      if (!this.drag) return;
      if (
        !this.drag.moved &&
        Math.hypot(
          event.clientX - this.drag.startX,
          event.clientY - this.drag.startY
        ) > DRAG_THRESHOLD
      )
        this.drag.moved = true;
      if (!this.drag.moved) return;
      const p = this.toSvg(event);
      this.drag.x = p.x + this.drag.dx;
      this.drag.y = p.y + this.drag.dy;
      this.dropCup = this.smallAt(this.drag.r, p.x);
    },
    endDrag(event) {
      if (!this.drag) return;
      const { r, moved, x, y } = this.drag;
      const p = this.toSvg(event);
      this.drag = null;
      this.dropCup = null;
      if (!moved) return;
      this.suppressClick = true;
      const spot = this.smallAt(r, p.x);
      if (spot) this.startPour(r, spot.i, [x, y]);
    },
    cancelDrag() {
      this.drag = null;
      this.dropCup = null;
    },

    // ── 作答 ──
    pick(opt) {
      if (this.answered) return;
      if (!this.allPoured) {
        this.feedbackInfo = false;
        this.feedback = "先把甲、乙都倒完，數一數倒滿幾杯，再圈答案喔！";
        return;
      }
      this.picked = opt;
      this.wrongPick = null;
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      if (!this.allPoured) {
        this.feedbackInfo = false;
        this.feedback = "先把甲、乙都倒完，數一數倒滿幾杯，再圈答案喔！";
        return;
      }
      if (!this.picked) {
        this.feedbackInfo = false;
        this.feedback = "圈一個答案再送出喔！";
        return;
      }
      const { code, counts, answer } = this.gameData;
      const isCorrect = this.picked === answer;
      this.$emit("add-record", [
        `${code} 甲倒滿 ${counts[0]} 杯、乙倒滿 ${counts[1]} 杯（正解：${answer}）`,
        `圈「${this.picked}」`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！倒滿的杯數越多，裝得越多。";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrongPick = this.picked;
        this.feedbackInfo = false;
        this.feedback = "再數一數：哪一邊倒滿的小杯比較多？";
        this.$emit("play-effect", "WrongSound");
      }
    },
  },
};
</script>

<style scoped lang="scss">
.outer-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: $gap--small;

  .title {
    @extend .container-basic;
    justify-content: center;
    background-color: $primary-color;
    padding: $padding--small $padding--medium;
    p {
      font-size: $text-large;
      font-weight: $font-bold;
      margin: 0;
    }
  }
}

.game-area {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.tip {
  margin: 0;
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #6d4c41;
  text-align: center;
}

.question {
  margin: 0;
  padding: 0.15rem 1.2rem;
  font-size: 1.5rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #ffffff;
  border-radius: 14px;
}

.play {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  gap: 0.8rem;
}

.stage {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  justify-content: center;
  background-color: #ffffff;
  border-radius: 18px;
}

.scene {
  width: 100%;
  height: 100%;
  overflow: visible;
  touch-action: none;
  user-select: none;
}

.row-name {
  font-size: 34px;
  font-weight: 700;
  fill: #3e2723;
}

.count {
  font-size: 24px;
  font-weight: 700;
  fill: #0277bd;
  text-anchor: middle;
}

.small {
  cursor: pointer;

  &--target rect {
    fill: rgba(255, 193, 7, 0.25);
  }
}

.source {
  cursor: grab;

  &--ready {
    filter: drop-shadow(0 0 7px rgba(255, 152, 0, 0.9));
  }

  &--empty {
    opacity: 0.55;
    cursor: default;
  }
}

.options {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1rem;
}

.option {
  min-width: 8rem;
  min-height: 3.4rem;
  padding: 0 1.2rem;
  font-size: 1.7rem;
  font-weight: $font-bold;
  color: #3e2723;
  background-color: #fffde7;
  border: 4px solid #ffcc80;
  border-radius: 999px;
  touch-action: manipulation;

  &--picked {
    border-color: #e53935;
    box-shadow: 0 0 0 4px rgba(229, 57, 53, 0.25);
  }

  &--wrong {
    background-color: #ffebee;
    color: #b71c1c;
  }

  &--right {
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.feedback {
  margin: 0;
  padding: 0.1rem 1rem;
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 10px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }

  &--info {
    color: #1565c0;
    background-color: #e3f2fd;
  }

  &--hidden {
    visibility: hidden;
  }
}
</style>
