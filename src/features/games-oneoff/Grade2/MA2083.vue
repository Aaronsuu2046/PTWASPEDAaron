<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>
      <p class="question">比比看，哪一個容量比較大？</p>

      <div class="play">
        <div class="stage">
          <!-- 橘色操作提示 -->
          <p class="guide" data-guide-text>👉 {{ gameData.prompt }}</p>
          <svg
            ref="svg"
            class="scene"
            :viewBox="`0 60 ${sceneW} 355`"
            @pointermove="onDrag"
            @pointerup="endDrag"
            @pointercancel="cancelDrag"
          >
            <rect
              x="10"
              :y="GROUND"
              :width="sceneW - 20"
              height="9"
              rx="4"
              fill="#d7ccc8"
            />

            <!-- 接水的杯子 -->
            <g
              v-for="(target, k) in gameData.targets"
              :key="`t-${k}`"
              :data-target="k"
            >
              <rect
                :x="targetX[k] - 80"
                :y="GROUND - targetH(k) - 24"
                width="160"
                :height="targetH(k) + 28"
                rx="14"
                :fill="
                  dropTarget === k ? 'rgba(255, 193, 7, 0.22)' : 'transparent'
                "
              />
              <!-- 溢出：沿杯壁流下＋桌上一灘水 -->
              <g v-if="spill[k] > 0" data-spill>
                <rect
                  v-for="side in [-1, 1]"
                  :key="side"
                  :x="targetX[k] + side * (rimOf(target.shape) + 4) - 3"
                  :y="GROUND - targetH(k) - 2"
                  width="6"
                  :height="targetH(k) + 2"
                  rx="3"
                  :fill="WATER"
                />
                <ellipse
                  :cx="targetX[k]"
                  :cy="GROUND + 2"
                  :rx="rimOf(target.shape) + 14 + spill[k] / 40"
                  ry="7"
                  :fill="WATER"
                  opacity="0.8"
                />
                <text
                  :x="targetX[k] + rimOf(target.shape) + 18"
                  :y="GROUND - 30"
                  class="spill-text"
                >
                  溢出來了！
                </text>
              </g>
              <DrinkVessel
                :shape="target.shape"
                :volume="targetVolume[k]"
                :color="WATER"
                :x="targetX[k]"
                :y="GROUND"
              />
              <text :x="targetX[k]" :y="GROUND + 32" class="label">
                {{ target.label }}
              </text>
            </g>

            <!-- 橘色箭頭：從容器指到要倒進去的杯子 -->
            <template v-for="(source, k) in gameData.sources" :key="`a-${k}`">
              <path
                v-if="!poured[k] && !pour"
                :d="arrowPath(k)"
                fill="none"
                stroke="#ff9800"
                stroke-width="4"
                stroke-dasharray="10 7"
                marker-end="url(#ma2083-arrow)"
                data-arrow
              />
            </template>
            <defs>
              <marker
                id="ma2083-arrow"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto"
              >
                <path d="M0 0 L10 5 L0 10 Z" fill="#ff9800" />
              </marker>
            </defs>

            <!-- 水流 -->
            <line
              v-if="stream"
              :x1="stream.x"
              :y1="stream.y1"
              :x2="stream.x"
              :y2="stream.y2"
              :stroke="WATER"
              stroke-width="8"
              stroke-linecap="round"
              data-stream
            />

            <!-- 裝滿水的容器（可以拖或點） -->
            <g
              v-for="(source, k) in gameData.sources"
              :key="`s-${k}`"
              :transform="sourceTransform(k)"
              class="source"
              :class="{
                'source--ready': !poured[k] && !pour,
                'source--done': poured[k] && pour?.k !== k,
              }"
              :data-source="k"
              @pointerdown="startDrag($event, k)"
              @click="tapSource(k)"
            >
              <DrinkVessel
                :shape="source.shape"
                :volume="sourceVolume(k)"
                :color="WATER"
                :tint="source.tint"
                :handle="!!source.handle"
                :x="0"
                :y="sourceH(k) / 2"
              />
            </g>
            <text
              v-for="(source, k) in gameData.sources"
              :key="`sl-${k}`"
              :x="SOURCE_HOME_X[k]"
              :y="GROUND + 32"
              class="label"
            >
              {{ source.label }}
            </text>
          </svg>
        </div>

        <!-- 選項：兩個容器（順序隨機） -->
        <div class="options">
          <button
            v-for="opt in shownOptions"
            :key="opt.id"
            type="button"
            class="option"
            :class="{
              'option--picked': picked === opt.id,
              'option--wrong': wrongId === opt.id,
              'option--right': answered && opt.id === gameData.answer,
            }"
            :data-option="opt.id"
            :disabled="answered"
            @click="pick(opt.id)"
          >
            <svg
              class="option__svg"
              :viewBox="optionBox(opt)"
              aria-hidden="true"
            >
              <DrinkVessel
                :shape="opt.shape"
                :tint="opt.tint"
                :handle="!!opt.handle"
              />
            </svg>
            <span class="option__name">{{ opt.name }}</span>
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
import {
  capacity,
  totalHeight,
  levelOf,
  vesselOf,
  rimHalfWidth,
} from "./lib/vessels.js";

const GROUND = 370;
const WATER = "#4fc3f7";
const TILT = 105;
const POUR_MS = 2200;
const DRAG_THRESHOLD = 8;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 容量大比拚－直接倒入與同杯比較
// 題目 { code, prompt, sources: [{ label, shape, tint, handle }], targets: [{ label, shape }],
//        options: [{ id, name, shape, tint, handle }], answer }
// 第 k 個裝滿水的容器倒進第 k 個接水杯：拖到對應的杯口（或點容器）就傾倒，接水杯液面上升、原容器變空；
// 接水杯裝不下時水會溢出（沿杯壁流下、桌上一灘水）。全部倒完後在右邊選容量比較大的容器並送出
export default {
  name: "MA2083",
  components: { DrinkVessel },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const n = this.gameData.sources.length;
    return {
      GROUND,
      WATER,
      poured: Array(n).fill(false),
      targetVolume: Array(n).fill(0),
      spill: Array(n).fill(0),
      pour: null,
      raf: null,
      drag: null,
      dropTarget: null,
      suppressClick: false,
      shownOptions: shuffle(this.gameData.options),
      picked: null,
      wrongId: null,
      answered: false,
      feedback: "",
      feedbackInfo: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "容量大比拚";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    pairs() {
      return this.gameData.sources.length;
    },
    sceneW() {
      return this.pairs === 1 ? 620 : 780;
    },
    SOURCE_HOME_X() {
      return this.pairs === 1 ? [150] : [100, 270];
    },
    targetX() {
      return this.pairs === 1 ? [430] : [490, 670];
    },
    allPoured() {
      return this.poured.every(Boolean) && !this.pour;
    },
    stream() {
      if (!this.pour) return null;
      const f = (this.pour.t - 0.25) / 0.55;
      if (f <= 0 || f >= 1) return null;
      const { k } = this.pour;
      const mouth = this.mouthAt(k);
      const target = this.gameData.targets[k];
      const level = levelOf(target.shape, this.targetVolume[k]);
      return {
        x: mouth.x,
        y1: mouth.y,
        y2: GROUND - vesselOf(target.shape).base - level,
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
    rimOf(shape) {
      return rimHalfWidth(shape);
    },
    targetH(k) {
      return totalHeight(this.gameData.targets[k].shape);
    },
    sourceH(k) {
      return totalHeight(this.gameData.sources[k].shape);
    },
    sourceFull(k) {
      return capacity(this.gameData.sources[k].shape);
    },
    sourceVolume(k) {
      if (this.pour?.k === k)
        return this.sourceFull(k) * (1 - clamp01((this.pour.t - 0.25) / 0.55));
      return this.poured[k] ? 0 : this.sourceFull(k);
    },
    home(k) {
      return [this.SOURCE_HOME_X[k], GROUND - this.sourceH(k) / 2];
    },
    // 傾倒時的位置：讓杯口落在接水杯杯口上方
    pourSpot(k) {
      const a = (TILT * Math.PI) / 180;
      const rim = rimHalfWidth(this.gameData.sources[k].shape);
      const h2 = this.sourceH(k) / 2;
      const mx = rim * Math.cos(a) + h2 * Math.sin(a);
      const my = rim * Math.sin(a) - h2 * Math.cos(a);
      return [this.targetX[k] - mx, GROUND - this.targetH(k) - 16 - my];
    },
    pose(k) {
      const [hx, hy] = this.home(k);
      if (this.drag?.k === k && this.drag.moved)
        return { x: this.drag.x, y: this.drag.y, angle: 0 };
      if (this.pour?.k !== k) return { x: hx, y: hy, angle: 0 };
      const { t, from } = this.pour;
      const spot = this.pourSpot(k);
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
        x: lerp(spot[0], hx, p),
        y: lerp(spot[1], hy, p),
        angle: TILT * (1 - p),
      };
    },
    sourceTransform(k) {
      const { x, y, angle } = this.pose(k);
      return `translate(${x} ${y}) rotate(${angle})`;
    },
    mouthAt(k) {
      const { x, y, angle } = this.pose(k);
      const a = (angle * Math.PI) / 180;
      const lx = rimHalfWidth(this.gameData.sources[k].shape);
      const ly = -this.sourceH(k) / 2;
      return {
        x: x + lx * Math.cos(a) - ly * Math.sin(a),
        y: y + lx * Math.sin(a) + ly * Math.cos(a),
      };
    },
    arrowPath(k) {
      const [hx] = this.home(k);
      const top = GROUND - this.sourceH(k) - 18;
      const tx = this.targetX[k];
      const ty = GROUND - this.targetH(k) - 18;
      const peak = Math.min(top, ty) - 40 - k * 26;
      return `M${hx} ${top} Q${(hx + tx) / 2} ${peak} ${tx - 10} ${ty}`;
    },
    optionBox(opt) {
      const h = totalHeight(opt.shape);
      const w = rimHalfWidth(opt.shape) + (opt.handle ? 40 : 10);
      return `${-w} ${-h - 8} ${w * 2} ${h + 16}`;
    },

    // ── 倒 ──
    startPour(k, from) {
      if (this.pour || this.poured[k] || this.answered) return;
      this.pour = { k, t: 0, from };
      this.feedback = "";
      const full = this.sourceFull(k);
      const cap = capacity(this.gameData.targets[k].shape);
      const begin = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - begin) / POUR_MS);
        this.pour = { ...this.pour, t };
        const amount = full * clamp01((t - 0.25) / 0.55);
        const vols = [...this.targetVolume];
        const spills = [...this.spill];
        vols[k] = Math.min(amount, cap);
        spills[k] = Math.max(0, amount - cap);
        this.targetVolume = vols;
        this.spill = spills;
        if (t < 1) {
          this.raf = requestAnimationFrame(step);
        } else {
          const poured = [...this.poured];
          poured[k] = true;
          this.poured = poured;
          this.pour = null;
          this.raf = null;
          if (this.allPoured) {
            this.feedback = "倒好了！比比看，哪一個容量比較大？";
            this.feedbackInfo = true;
          }
        }
      };
      this.raf = requestAnimationFrame(step);
    },
    tapSource(k) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      if (this.poured[k]) {
        this.feedback = "這個已經倒過了喔！";
        this.feedbackInfo = true;
        return;
      }
      this.startPour(k, this.home(k));
    },
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    targetAt(x) {
      const k = this.targetX.findIndex((tx) => Math.abs(x - tx) <= 85);
      return k >= 0 ? k : null;
    },
    startDrag(event, k) {
      if (this.pour || this.poured[k] || this.answered) return;
      if (event.button !== undefined && event.button !== 0) return;
      const p = this.toSvg(event);
      const [hx, hy] = this.home(k);
      this.drag = {
        k,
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
      this.dropTarget = this.targetAt(this.drag.x);
    },
    endDrag() {
      if (!this.drag) return;
      const { k, moved, x, y } = this.drag;
      this.drag = null;
      this.dropTarget = null;
      if (!moved) return;
      this.suppressClick = true;
      const target = this.targetAt(x);
      if (target === k) this.startPour(k, [x, y]);
      else if (target !== null) {
        this.feedback = "要倒進橘色箭頭指的那一杯喔！";
        this.feedbackInfo = true;
      }
    },
    cancelDrag() {
      this.drag = null;
      this.dropTarget = null;
    },

    // ── 作答 ──
    pick(id) {
      if (this.answered) return;
      if (!this.allPoured) {
        this.feedback = "先照橘色提示倒倒看，再選答案喔！";
        this.feedbackInfo = false;
        return;
      }
      this.picked = id;
      this.wrongId = null;
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      if (!this.allPoured) {
        this.feedback = "先照橘色提示倒倒看，再選答案喔！";
        this.feedbackInfo = false;
        return;
      }
      if (!this.picked) {
        this.feedback = "點一個容量比較大的容器再送出喔！";
        this.feedbackInfo = false;
        return;
      }
      const { code, options, answer } = this.gameData;
      const nameOf = (id) => options.find((o) => o.id === id).name;
      const isCorrect = this.picked === answer;
      const result = this.spill.some((s) => s > 0) ? "（有溢出）" : "";
      this.$emit("add-record", [
        `${code} ${this.gameData.prompt}${result}（正解：${nameOf(answer)}）`,
        `選「${nameOf(this.picked)}」`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrongId = this.picked;
        this.feedbackInfo = false;
        this.feedback =
          this.pairs === 1
            ? "再看看：倒進去沒有滿，接水的杯子比較大；倒到溢出來，原來的杯子比較大。"
            : "再看看：兩個一樣的杯子，水面比較高的，原來的容器容量比較大。";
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
  font-size: 1rem;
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
  flex-direction: column;
  align-items: center;
  background-color: #ffffff;
  border-radius: 18px;
  padding: 0.3rem;
}

.guide {
  margin: 0;
  padding: 0.15rem 0.9rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #e65100;
  background-color: #fff3e0;
  border: 2px solid #ffb74d;
  border-radius: 12px;
}

.scene {
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: visible;
  touch-action: none;
  user-select: none;
}

.label {
  font-size: 22px;
  font-weight: 700;
  fill: #3e2723;
  text-anchor: middle;
}

.spill-text {
  font-size: 22px;
  font-weight: 700;
  fill: #0277bd;
  text-anchor: start;
}

.source {
  cursor: grab;

  &--ready {
    filter: drop-shadow(0 0 7px rgba(255, 152, 0, 0.9));
  }

  &--done {
    opacity: 0.55;
    cursor: default;
  }
}

.options {
  width: 11rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.8rem;
}

.option {
  flex: 0 1 12rem;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.4rem;
  background-color: #fffde7;
  border: 4px solid #ffcc80;
  border-radius: 18px;
  touch-action: manipulation;

  &__svg {
    flex: 1;
    min-height: 0;
    width: 100%;
  }

  &__name {
    font-size: 1.3rem;
    font-weight: $font-bold;
    color: #3e2723;
  }

  &--picked {
    border-color: #ff9800;
    box-shadow: 0 0 0 4px rgba(255, 152, 0, 0.35);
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
