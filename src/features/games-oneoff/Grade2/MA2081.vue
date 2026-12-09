<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>
      <p class="question">哪一杯裝的飲料比較多，圈圈看。</p>

      <div class="play">
        <div class="stage">
          <svg
            ref="svg"
            class="scene"
            viewBox="0 0 800 500"
            @pointermove="onDrag"
            @pointerup="endDrag"
            @pointercancel="cancelDrag"
          >
            <!-- 桌面 -->
            <rect
              x="20"
              y="450"
              width="760"
              height="10"
              rx="5"
              fill="#d7ccc8"
            />

            <!-- 兩個杯子 -->
            <g v-for="(cup, k) in cups" :key="`cup-${k}`" :data-cup="k">
              <rect
                :x="CUP_X[k] - 110"
                y="190"
                width="220"
                height="262"
                rx="16"
                :fill="
                  dropCup === k ? 'rgba(255, 193, 7, 0.18)' : 'transparent'
                "
              />
              <DrinkVessel
                :shape="cup"
                :volume="cupVolume[k]"
                :color="drinkColor"
                :x="CUP_X[k]"
                :y="GROUND"
              />
              <text :x="CUP_X[k]" y="488" class="cup-label">
                {{ CUP_NAMES[k] }}
              </text>
            </g>

            <!-- 倒飲料時的水流 -->
            <line
              v-if="stream"
              :x1="stream.x1"
              :y1="stream.y1"
              :x2="stream.x2"
              :y2="stream.y2"
              :stroke="drinkColor"
              stroke-width="9"
              stroke-linecap="round"
              data-stream
            />

            <!-- 兩瓶同量的飲料 -->
            <g
              v-for="(bottle, k) in bottles"
              :key="`bottle-${k}`"
              :transform="bottleTransform(k)"
              class="bottle"
              :class="{
                'bottle--empty': bottle.used && !isPouring(k),
                'bottle--ready': !bottle.used && !busy,
              }"
              :data-bottle="k"
              :data-used="bottle.used"
              @pointerdown="startDrag($event, k)"
              @click="tapBottle(k)"
            >
              <!-- 瓶身（原點在瓶子中央） -->
              <rect
                x="-11"
                y="-82"
                width="22"
                height="12"
                rx="3"
                :fill="capColor"
              />
              <path
                d="M-10 -70 L10 -70 L10 -52 Q28 -46 28 -30 L28 66 Q28 74 20 74 L-20 74 Q-28 74 -28 66 L-28 -30 Q-28 -46 -10 -52 Z"
                fill="rgba(255, 255, 255, 0.85)"
                stroke="#78909c"
                stroke-width="3"
              />
              <rect
                v-if="bottleFill(k) > 0"
                x="-24"
                :y="70 - 96 * bottleFill(k)"
                width="48"
                :height="96 * bottleFill(k)"
                rx="4"
                :fill="drinkColor"
                data-bottle-liquid
              />
              <rect
                x="-24"
                y="2"
                width="48"
                height="24"
                rx="4"
                fill="#ffffff"
                opacity="0.9"
              />
              <text x="0" y="15" class="bottle-label">{{ drinkName }}</text>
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
import { totalHeight, levelOf, vesselOf } from "./lib/vessels.js";

const GROUND = 450;
const CUP_X = [230, 570];
const CUP_NAMES = ["甲杯", "乙杯"];
const OPTIONS = ["甲杯", "乙杯", "一樣多"];
// 瓶子平常的位置（在自己的杯子上方）
const HOME = [
  [CUP_X[0], 108],
  [CUP_X[1], 108],
];
const TILT = 115;
const POUR_MS = 2200;
const DRAG_THRESHOLD = 8;
const DRINKS = {
  yogurt: { name: "發酵乳", color: "#ffcc80", cap: "#e53935" },
  juice: { name: "果汁", color: "#fb8c00", cap: "#43a047" },
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// 飲料倒一倒－同量倒入不同容器
// 題目 { code, drink: "yogurt"｜"juice", cups: [甲杯杯型, 乙杯杯型], answer }
// 點瓶子（或把瓶子拖到空杯子上）就把整瓶倒進杯子：瓶子移到杯口、傾倒、出現水流、杯中液面上升、瓶子變空；
// 倒過的瓶子不能再倒。兩瓶都倒完後圈選「甲杯／乙杯／一樣多」並送出
export default {
  name: "MA2081",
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
      GROUND,
      CUP_X,
      CUP_NAMES,
      OPTIONS,
      bottles: [{ used: false }, { used: false }],
      cupVolume: [0, 0],
      // 正在倒：{ bottle, cup, t, from: [x, y] }
      pour: null,
      raf: null,
      drag: null,
      dropCup: null,
      suppressClick: false,
      picked: null,
      wrongPick: null,
      answered: false,
      feedback: "",
      // 提示性的訊息（不是答錯）用藍色
      feedbackInfo: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "倒倒看，哪一杯裝的飲料比較多？";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    volume() {
      return this.gameConfig?.Volume || 4200;
    },
    cups() {
      return this.gameData.cups;
    },
    drink() {
      return DRINKS[this.gameData.drink] || DRINKS.juice;
    },
    drinkName() {
      return this.drink.name;
    },
    drinkColor() {
      return this.drink.color;
    },
    capColor() {
      return this.drink.cap;
    },
    busy() {
      return this.pour !== null;
    },
    allPoured() {
      return this.bottles.every((b) => b.used) && !this.busy;
    },
    stream() {
      if (!this.pour) return null;
      const { t, cup } = this.pour;
      const f = (t - 0.25) / 0.55;
      if (f <= 0 || f >= 1) return null;
      const mouth = this.mouthAt(this.pour.bottle);
      const { base } = vesselOf(this.cups[cup]);
      const level = levelOf(this.cups[cup], this.cupVolume[cup]);
      return {
        x1: mouth.x,
        y1: mouth.y,
        x2: mouth.x,
        y2: GROUND - base - level,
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
    // ── 瓶子的位置與角度 ──
    pourSpot(cup) {
      const rimY = GROUND - totalHeight(this.cups[cup]);
      return [CUP_X[cup] - 75, rimY - 70];
    },
    bottlePose(k) {
      if (this.drag && this.drag.bottle === k && this.drag.moved)
        return { x: this.drag.x, y: this.drag.y, angle: 0 };
      if (!this.pour || this.pour.bottle !== k)
        return { x: HOME[k][0], y: HOME[k][1], angle: 0 };
      const { t, cup, from } = this.pour;
      const spot = this.pourSpot(cup);
      if (t < 0.25) {
        const p = ease(t / 0.25);
        return {
          x: lerp(from[0], spot[0], p),
          y: lerp(from[1], spot[1], p),
          angle: TILT * p,
        };
      }
      if (t < 0.8) return { x: spot[0], y: spot[1], angle: TILT };
      const p = ease((t - 0.8) / 0.2);
      return {
        x: lerp(spot[0], HOME[k][0], p),
        y: lerp(spot[1], HOME[k][1], p),
        angle: TILT * (1 - p),
      };
    },
    bottleTransform(k) {
      const { x, y, angle } = this.bottlePose(k);
      return `translate(${x} ${y}) rotate(${angle})`;
    },
    mouthAt(k) {
      const { x, y, angle } = this.bottlePose(k);
      const a = (angle * Math.PI) / 180;
      return { x: x + 80 * Math.sin(a), y: y - 80 * Math.cos(a) };
    },
    isPouring(k) {
      return this.pour?.bottle === k;
    },
    // 瓶內剩下的比例
    bottleFill(k) {
      if (this.isPouring(k)) return 1 - clamp01((this.pour.t - 0.25) / 0.55);
      return this.bottles[k].used ? 0 : 1;
    },

    // ── 倒 ──
    emptyCupFor(k) {
      if (this.cupVolume[k] === 0) return k;
      const other = 1 - k;
      return this.cupVolume[other] === 0 ? other : null;
    },
    startPour(k, cup, from) {
      if (this.busy || this.bottles[k].used || cup === null) return;
      if (this.cupVolume[cup] !== 0) return;
      this.pour = { bottle: k, cup, t: 0, from };
      this.feedback = "";
      const begin = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - begin) / POUR_MS);
        this.pour = { ...this.pour, t };
        const f = clamp01((t - 0.25) / 0.55);
        const next = [...this.cupVolume];
        next[cup] = this.volume * f;
        this.cupVolume = next;
        if (t < 1) {
          this.raf = requestAnimationFrame(step);
        } else {
          const bottles = [...this.bottles];
          bottles[k] = { used: true };
          this.bottles = bottles;
          next[cup] = this.volume;
          this.cupVolume = [...next];
          this.pour = null;
          this.raf = null;
          if (this.allPoured) {
            this.feedback = "兩瓶都倒好了，比比看哪一杯比較多？";
            this.feedbackInfo = true;
          }
        }
      };
      this.raf = requestAnimationFrame(step);
    },
    tapBottle(k) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      if (this.answered) return;
      if (this.bottles[k].used) {
        this.feedback = "這瓶已經倒完了喔！";
        this.feedbackInfo = true;
        return;
      }
      this.startPour(k, this.emptyCupFor(k), HOME[k]);
    },

    // ── 拖曳：把瓶子拖到空杯子上 ──
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    cupAt(x) {
      const k = CUP_X.findIndex((cx) => Math.abs(x - cx) <= 110);
      return k >= 0 && this.cupVolume[k] === 0 ? k : null;
    },
    startDrag(event, k) {
      if (this.answered || this.busy || this.bottles[k].used) return;
      if (event.button !== undefined && event.button !== 0) return;
      const p = this.toSvg(event);
      this.drag = {
        bottle: k,
        startX: event.clientX,
        startY: event.clientY,
        dx: HOME[k][0] - p.x,
        dy: HOME[k][1] - p.y,
        x: HOME[k][0],
        y: HOME[k][1],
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
      this.dropCup = this.cupAt(this.drag.x);
    },
    endDrag() {
      if (!this.drag) return;
      const { bottle, moved, x, y } = this.drag;
      this.drag = null;
      this.dropCup = null;
      if (!moved) return;
      this.suppressClick = true;
      const cup = this.cupAt(x);
      if (cup !== null) this.startPour(bottle, cup, [x, y]);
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
        this.feedback = "先把兩瓶飲料都倒進杯子裡，再圈答案喔！";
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
        this.feedback = "先點瓶子，把兩瓶飲料都倒進杯子裡喔！";
        return;
      }
      if (!this.picked) {
        this.feedbackInfo = false;
        this.feedback = "圈一個答案再送出喔！";
        return;
      }
      const { code, answer, cups } = this.gameData;
      const isCorrect = this.picked === answer;
      this.$emit("add-record", [
        `${code} ${this.drinkName}倒入 甲：${vesselOf(cups[0]).name}、乙：${vesselOf(cups[1]).name}（正解：${answer}）`,
        `圈「${this.picked}」`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！兩瓶一樣多，倒進不同的杯子還是一樣多。";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrongPick = this.picked;
        this.feedbackInfo = false;
        this.feedback = "再想想看：兩瓶飲料本來就一樣多喔！";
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
  gap: 0.35rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.tip {
  margin: 0;
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #6d4c41;
}

.question {
  margin: 0;
  padding: 0.2rem 1.2rem;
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
  gap: 1rem;
}

.stage {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  justify-content: center;
  background-color: #ffffff;
  border-radius: 18px;
}

.scene {
  height: 100%;
  max-width: 100%;
  touch-action: none;
  user-select: none;
}

.cup-label {
  font-size: 26px;
  font-weight: 700;
  fill: #3e2723;
  text-anchor: middle;
}

.bottle {
  cursor: pointer;

  &--ready {
    filter: drop-shadow(0 0 6px rgba(255, 152, 0, 0.8));
  }

  &--empty {
    opacity: 0.45;
    cursor: default;
  }
}

.bottle-label {
  font-size: 15px;
  font-weight: 700;
  fill: #5d4037;
  text-anchor: middle;
  dominant-baseline: central;
  pointer-events: none;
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
    box-shadow: 0 0 0 4px rgba(67, 160, 71, 0.25);
  }
}

.feedback {
  margin: 0;
  padding: 0.1rem 1rem;
  font-size: 1.15rem;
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
