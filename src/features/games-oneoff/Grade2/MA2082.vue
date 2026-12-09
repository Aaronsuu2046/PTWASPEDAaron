<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>
      <p class="question">比比看，哪一杯裝的水比較多？在□裡打√。</p>

      <div class="main">
        <!-- 原題圖：兩杯（左右順序隨機），點杯子或□打√ -->
        <div class="pick-area">
          <button
            v-for="cup in shownCups"
            :key="cup.id"
            type="button"
            class="cup-card"
            :class="{
              'cup-card--checked': checked === cup.id,
              'cup-card--wrong': wrongId === cup.id,
              'cup-card--right': answered && cup.id === gameData.answer,
            }"
            :data-cup-id="cup.id"
            :disabled="answered"
            @click="check(cup.id)"
          >
            <svg
              class="cup-card__svg"
              :viewBox="cardViewBox"
              aria-hidden="true"
            >
              <DrinkVessel
                :shape="cup.shape"
                :volume="volumeOf(cup)"
                :color="gameData.color"
                :x="0"
                :y="0"
              />
            </svg>
            <span class="cup-card__box" data-box>
              {{ checked === cup.id ? "✓" : "" }}
            </span>
          </button>
        </div>

        <!-- 第 3、4 關：倒倒看（輔助，不計分） -->
        <div v-if="pourTask" class="pour-area">
          <p class="pour-area__label">倒倒看：把細杯的水倒進空杯</p>
          <svg
            ref="svg"
            class="pour-area__svg"
            viewBox="20 0 410 340"
            @pointermove="onDrag"
            @pointerup="endDrag"
            @pointercancel="cancelDrag"
          >
            <rect x="10" y="318" width="420" height="8" rx="4" fill="#d7ccc8" />
            <!-- 空杯（和較寬的杯子同型），紅色虛線是原來較寬杯的水位 -->
            <g data-target>
              <rect
                :x="TARGET_X - 100"
                :y="GROUND - targetH - 20"
                width="200"
                :height="targetH + 24"
                rx="14"
                :fill="dropping ? 'rgba(255, 193, 7, 0.2)' : 'transparent'"
              />
              <DrinkVessel
                :shape="pourTask.target.shape"
                :volume="targetVolume"
                :color="gameData.color"
                :x="TARGET_X"
                :y="GROUND"
                :guide="pourTask.target.level"
              />
            </g>
            <text :x="TARGET_X" :y="GROUND - targetH - 28" class="note">
              紅線：原來的水位
            </text>

            <!-- 水流 -->
            <line
              v-if="stream"
              :x1="stream.x"
              :y1="stream.y1"
              :x2="stream.x"
              :y2="stream.y2"
              :stroke="gameData.color"
              stroke-width="8"
              stroke-linecap="round"
              data-stream
            />

            <!-- 細杯（可以點或拖） -->
            <g
              :transform="sourceTransform"
              class="source"
              :class="{ 'source--done': poured && !pour }"
              data-source
              @pointerdown="startDrag"
              @click="tapSource"
            >
              <DrinkVessel
                :shape="pourTask.source.shape"
                :volume="sourceVolume"
                :color="gameData.color"
                :x="0"
                :y="sourceH / 2"
              />
            </g>
          </svg>
          <button
            type="button"
            class="pour-area__reset"
            data-pour-reset
            :disabled="!!pour || !poured"
            @click="resetPour"
          >
            ↺ 再倒一次
          </button>
        </div>
      </div>

      <p
        class="feedback"
        :class="{ 'feedback--ok': answered, 'feedback--hidden': !feedback }"
      >
        {{ feedback || "-" }}
      </p>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import DrinkVessel from "./components/DrinkVessel.vue";
import {
  totalHeight,
  volumeBelow,
  levelOf,
  vesselOf,
  rimHalfWidth,
} from "./lib/vessels.js";

const GROUND = 318;
const TARGET_X = 300;
const SOURCE_HOME = [100, 200];
const TILT = 105;
const POUR_MS = 2000;
const DRAG_THRESHOLD = 8;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// 容量比比看－比較水位與杯寬
// 題目 { code, color, cups: [{ id, shape, level }], answer（杯子 id）, pour?: { source: id, target: { shape, level } } }
// 兩杯左右順序每次隨機，依 id 判定，不綁左右；點杯子或下面的□打√，送出時判定。
// 第 3、4 關多一個「倒倒看」：把細杯的水倒進和寬杯同型的空杯，看到倒入後的水位比紅線（原來寬杯的水位）低
export default {
  name: "MA2082",
  components: { DrinkVessel },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const cups = [...this.gameData.cups];
    if (Math.random() < 0.5) cups.reverse();
    return {
      GROUND,
      TARGET_X,
      shownCups: cups,
      checked: null,
      wrongId: null,
      answered: false,
      feedback: "",
      // 倒倒看
      targetVolume: 0,
      poured: false,
      pour: null,
      raf: null,
      drag: null,
      dropping: false,
      suppressClick: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "容量比比看";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    // 兩張卡片用同一個比例尺：以最高的杯子決定 viewBox
    cardViewBox() {
      const h = Math.max(
        ...this.gameData.cups.map((c) => totalHeight(c.shape))
      );
      const w = Math.max(
        ...this.gameData.cups.map((c) => rimHalfWidth(c.shape))
      );
      const half = Math.max(w + 12, 70);
      return `${-half} ${-h - 12} ${half * 2} ${h + 20}`;
    },
    pourTask() {
      const task = this.gameData.pour;
      if (!task) return null;
      const source = this.gameData.cups.find((c) => c.id === task.source);
      return { source, target: task.target };
    },
    sourceFull() {
      return this.pourTask ? this.volumeOf(this.pourTask.source) : 0;
    },
    sourceVolume() {
      if (!this.pourTask) return 0;
      if (this.pour)
        return this.sourceFull * (1 - clamp01((this.pour.t - 0.25) / 0.55));
      return this.poured ? 0 : this.sourceFull;
    },
    sourceH() {
      return this.pourTask ? totalHeight(this.pourTask.source.shape) : 0;
    },
    targetH() {
      return this.pourTask ? totalHeight(this.pourTask.target.shape) : 0;
    },
    sourcePose() {
      const home = { x: SOURCE_HOME[0], y: SOURCE_HOME[1], angle: 0 };
      if (this.drag?.moved) return { x: this.drag.x, y: this.drag.y, angle: 0 };
      if (!this.pour) return home;
      const { t, from } = this.pour;
      const spot = this.pourSpot();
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
        x: lerp(spot[0], home.x, p),
        y: lerp(spot[1], home.y, p),
        angle: TILT * (1 - p),
      };
    },
    sourceTransform() {
      const { x, y, angle } = this.sourcePose;
      return `translate(${x} ${y}) rotate(${angle})`;
    },
    stream() {
      if (!this.pour) return null;
      const f = (this.pour.t - 0.25) / 0.55;
      if (f <= 0 || f >= 1) return null;
      const { x, y, angle } = this.sourcePose;
      const a = (angle * Math.PI) / 180;
      // 杯口右上角
      const lx = rimHalfWidth(this.pourTask.source.shape);
      const ly = -this.sourceH / 2;
      const mx = x + lx * Math.cos(a) - ly * Math.sin(a);
      const my = y + lx * Math.sin(a) + ly * Math.cos(a);
      const { base } = vesselOf(this.pourTask.target.shape);
      const level = levelOf(this.pourTask.target.shape, this.targetVolume);
      return { x: mx, y1: my, y2: GROUND - base - level };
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
    volumeOf(cup) {
      return volumeBelow(cup.shape, cup.level);
    },
    nameOf(cup) {
      return `${vesselOf(cup.shape).name}（水位 ${cup.level}）`;
    },

    // ── 打√ ──
    check(id) {
      if (this.answered) return;
      this.checked = this.checked === id ? null : id;
      this.wrongId = null;
      this.feedback = "";
    },

    // ── 倒倒看 ──
    pourSpot() {
      const rimY = GROUND - this.targetH;
      // 傾倒時杯口剛好在空杯杯口上方
      return [TARGET_X - 90, rimY - 70];
    },
    startPour(from) {
      if (this.pour || this.poured) return;
      this.pour = { t: 0, from };
      const begin = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - begin) / POUR_MS);
        this.pour = { ...this.pour, t };
        this.targetVolume = this.sourceFull * clamp01((t - 0.25) / 0.55);
        if (t < 1) {
          this.raf = requestAnimationFrame(step);
        } else {
          this.targetVolume = this.sourceFull;
          this.poured = true;
          this.pour = null;
          this.raf = null;
        }
      };
      this.raf = requestAnimationFrame(step);
    },
    tapSource() {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      this.startPour(SOURCE_HOME);
    },
    resetPour() {
      if (this.pour) return;
      this.poured = false;
      this.targetVolume = 0;
    },
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    startDrag(event) {
      if (this.pour || this.poured) return;
      if (event.button !== undefined && event.button !== 0) return;
      const p = this.toSvg(event);
      this.drag = {
        startX: event.clientX,
        startY: event.clientY,
        dx: SOURCE_HOME[0] - p.x,
        dy: SOURCE_HOME[1] - p.y,
        x: SOURCE_HOME[0],
        y: SOURCE_HOME[1],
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
      this.dropping = Math.abs(this.drag.x - TARGET_X) <= 110;
    },
    endDrag() {
      if (!this.drag) return;
      const { moved, x, y } = this.drag;
      this.drag = null;
      this.dropping = false;
      if (!moved) return;
      this.suppressClick = true;
      if (Math.abs(x - TARGET_X) <= 110) this.startPour([x, y]);
    },
    cancelDrag() {
      this.drag = null;
      this.dropping = false;
    },

    // ── 判定 ──
    checkAnswer() {
      if (this.answered) return;
      if (!this.checked) {
        this.feedback = "在比較多的那一杯下面的□打√喔！";
        return;
      }
      const { code, cups, answer } = this.gameData;
      const isCorrect = this.checked === answer;
      const byId = (id) => cups.find((c) => c.id === id);
      const order = this.shownCups.map((c) => this.nameOf(c)).join(" ｜ ");
      this.$emit("add-record", [
        `${code} 左右：${order}（正解：${this.nameOf(byId(answer))}）`,
        `勾選 ${this.nameOf(byId(this.checked))}`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrongId = this.checked;
        this.feedback = this.pourTask
          ? "再看看：水面一樣高時，杯子越胖，裝的水越多。也可以倒倒看喔！"
          : "再看看：一樣的杯子，水面越高，裝的水越多。";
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
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #6d4c41;
  text-align: center;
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

.main {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  gap: 1rem;
  justify-content: center;
}

.pick-area {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 1rem;
  justify-content: center;
}

.cup-card {
  flex: 1;
  max-width: 20rem;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  padding: 0.6rem;
  background-color: #ffffff;
  border: 4px solid #ffcc80;
  border-radius: 18px;
  touch-action: manipulation;

  &__svg {
    flex: 1;
    min-height: 0;
    width: 100%;
  }

  &__box {
    width: 3rem;
    height: 3rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2.2rem;
    font-weight: $font-bold;
    color: #d32f2f;
    background-color: #ffffff;
    border: 3px solid #5d4037;
    border-radius: 6px;
  }

  &--checked {
    border-color: #ff9800;
    box-shadow: 0 0 0 4px rgba(255, 152, 0, 0.3);
  }

  &--wrong {
    border-color: #e53935;
    background-color: #ffebee;
  }

  &--right {
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.pour-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem;
  background-color: #e3f2fd;
  border: 3px dashed #64b5f6;
  border-radius: 18px;

  &__label {
    margin: 0;
    font-size: 1.1rem;
    font-weight: $font-bold;
    color: #0d47a1;
  }

  &__svg {
    flex: 1;
    min-height: 0;
    width: 100%;
    overflow: visible;
    touch-action: none;
    user-select: none;
  }

  &__reset {
    min-height: 2.4rem;
    padding: 0 0.9rem;
    font-size: 1.05rem;
    font-weight: $font-bold;
    color: #ffffff;
    background-color: #78909c;
    border: none;
    border-radius: 10px;

    &:disabled {
      opacity: 0.5;
    }
  }
}

.note {
  font-size: 19px;
  font-weight: 700;
  fill: #d32f2f;
  text-anchor: middle;
}

.source {
  cursor: grab;
  filter: drop-shadow(0 0 6px rgba(255, 152, 0, 0.8));

  &--done {
    opacity: 0.5;
    filter: none;
    cursor: default;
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

  &--hidden {
    visibility: hidden;
  }
}
</style>
