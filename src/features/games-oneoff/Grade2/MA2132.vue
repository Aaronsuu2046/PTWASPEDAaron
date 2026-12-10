<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>

      <div class="play">
        <div class="stage">
          <svg
            ref="svg"
            class="scene"
            :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
            @pointermove="onDrag"
            @pointerup="endDrag"
            @pointercancel="endDrag"
          >
            <!-- 圖形：彩色的邊，不標長度；點一下邊，尺會對準那條邊 -->
            <polygon
              :points="corners.map((p) => p.join(',')).join(' ')"
              fill="#fffde7"
            />
            <g v-for="(edge, k) in edgeLines" :key="k">
              <line
                :x1="edge.from[0]"
                :y1="edge.from[1]"
                :x2="edge.to[0]"
                :y2="edge.to[1]"
                :stroke="COLORS[edge.color]"
                stroke-width="9"
                stroke-linecap="round"
                class="edge"
                :class="{ 'edge--active': snapped === k }"
                :data-edge="edge.color"
                @click="snapTo(k)"
              />
              <!-- 加寬的點擊範圍 -->
              <line
                :x1="edge.from[0]"
                :y1="edge.from[1]"
                :x2="edge.to[0]"
                :y2="edge.to[1]"
                stroke="transparent"
                stroke-width="30"
                class="edge"
                @click="snapTo(k)"
              />
            </g>
            <circle
              v-for="(p, k) in corners"
              :key="`c${k}`"
              :cx="p[0]"
              :cy="p[1]"
              r="5"
              fill="#37474f"
            />

            <!-- 尺：0～10 公分，原點在 0 的刻度；拖尺身移動、拖右端圓鈕旋轉 -->
            <g
              :transform="`translate(${ruler.x} ${ruler.y}) rotate(${ruler.angle})`"
              class="ruler"
              data-ruler
              :data-angle="ruler.angle.toFixed(1)"
            >
              <rect
                :x="-PAD"
                y="0"
                :width="10 * CM + 2 * PAD"
                :height="RULER_H"
                rx="6"
                fill="rgba(255, 236, 179, 0.88)"
                stroke="#f9a825"
                stroke-width="2"
                class="ruler__body"
                @pointerdown="startDrag($event, 'move')"
              />
              <line
                v-for="mm in 101"
                :key="mm"
                :x1="((mm - 1) * CM) / 10"
                y1="0"
                :x2="((mm - 1) * CM) / 10"
                :y2="tickLen(mm - 1)"
                stroke="#5d4037"
                :stroke-width="(mm - 1) % 10 === 0 ? 2 : 1"
                class="ruler__tick"
              />
              <text
                v-for="n in 11"
                :key="`n${n}`"
                :x="(n - 1) * CM"
                :y="RULER_H - 10"
                class="ruler__num"
              >
                {{ n - 1 }}
              </text>
              <text :x="10 * CM + PAD - 4" y="16" class="ruler__unit">cm</text>
              <g
                :transform="`translate(${10 * CM + PAD + 22} ${RULER_H / 2})`"
                class="ruler__knob"
                data-rotate-knob
                @pointerdown="startDrag($event, 'rotate')"
              >
                <circle
                  r="20"
                  fill="#ff7043"
                  stroke="#ffffff"
                  stroke-width="3"
                />
                <path
                  d="M-8 -3 A 9 9 0 1 1 -3 8"
                  fill="none"
                  stroke="#ffffff"
                  stroke-width="3"
                />
                <path d="M-12 -6 L-8 -2 L-4 -7" fill="#ffffff" />
              </g>
            </g>
          </svg>
        </div>

        <div class="side">
          <p class="question" data-question>{{ gameData.question }}</p>
          <div class="answers">
            <button
              v-for="opt in OPTIONS"
              :key="opt"
              type="button"
              class="answer"
              :class="{
                'answer--picked': picked === opt,
                'answer--wrong': wrongPick === opt,
                'answer--right': answered && opt === gameData.answer,
              }"
              :data-answer="opt"
              :disabled="answered"
              @click="pick(opt)"
            >
              {{ opt }}
            </button>
          </div>
          <div class="tools" aria-label="尺的工具">
            <p class="tools__label">尺</p>
            <button
              type="button"
              class="tool"
              data-turn="-15"
              @click="turn(-15)"
            >
              ↺ 轉
            </button>
            <button type="button" class="tool" data-turn="15" @click="turn(15)">
              轉 ↻
            </button>
            <button
              type="button"
              class="tool"
              data-ruler-reset
              @click="resetRuler"
            >
              放回
            </button>
            <p class="tools__tip">點一下彩色的邊，尺會自動對準。</p>
          </div>
        </div>
      </div>

      <p
        class="feedback"
        :class="{
          'feedback--ok': answered,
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

// 尺與圖形用同一個比例：1 公分 = CM 個 SVG 單位（整張 SVG 縮放時一起縮放）
const CM = 46;
const PAD = 14;
const RULER_H = 46;
const VIEW_W = 760;
const VIEW_H = 520;
const CENTER = [380, 205];
const RULER_HOME = { x: 120, y: 430, angle: 0 };
const OPTIONS = ["是", "不是"];
const COLORS = {
  red: "#e53935",
  purple: "#8e24aa",
  blue: "#1e88e5",
  yellow: "#fbc02d",
};
// 圖形隨機轉一個角度，讓學生練習把尺轉到不同方向
const TILTS = [-30, -15, 0, 15, 30];
// 題目有 rotate（第 5 關）：一定要轉，底邊（紅邊）不能和畫面底部平行
const ROTATED_TILTS = [-35, -25, 25, 35];
const DRAG_THRESHOLD = 6;

const rotate = ([x, y], deg) => {
  const r = (deg * Math.PI) / 180;
  return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
};

// 圖形驗證所－旋轉尺量邊長
// 題目 { code, question, kind, shape: "triangle"｜"rect", edges: [{ color, cm }], answer: "是"｜"不是", rotate? }
// 三角形依紅、藍、黃三邊長構圖；四邊形四個直角，紅、紫、藍、黃依周界順序排列。
// 圖上不標長度，用 0～10 公分的尺量：拖尺身移動、拖圓鈕或按「轉」旋轉，點一下彩色的邊尺會自動對準。
// 量尺只是輔助，送出時判「是／不是」
export default {
  name: "MA2132",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      CM,
      PAD,
      RULER_H,
      VIEW_W,
      VIEW_H,
      OPTIONS,
      COLORS,
      tilt: 0,
      ruler: { ...RULER_HOME },
      snapped: null,
      drag: null,
      picked: null,
      wrongPick: null,
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "動手量邊長，再判斷圖形。";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    // 頂點（SVG 座標），依邊的順序：第 k 條邊從 corners[k] 到 corners[k+1]
    corners() {
      const L = this.gameData.edges.map((e) => e.cm * CM);
      let pts;
      if (this.gameData.shape === "triangle") {
        const [a, b, c] = L; // 紅＝AB、藍＝BC、黃＝CA
        const cx = (a * a + c * c - b * b) / (2 * a);
        const cy = -Math.sqrt(Math.max(0, c * c - cx * cx));
        pts = [
          [0, 0],
          [a, 0],
          [cx, cy],
        ];
      } else {
        const [w, h] = L; // 紅＝上、紫＝右、藍＝下、黃＝左
        pts = [
          [0, 0],
          [w, 0],
          [w, h],
          [0, h],
        ];
      }
      // 以中心為準旋轉後放到畫面中央
      const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
      const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      return pts.map(([x, y]) => {
        const [rx, ry] = rotate([x - mx, y - my], this.tilt);
        return [CENTER[0] + rx, CENTER[1] + ry];
      });
    },
    edgeLines() {
      const n = this.corners.length;
      return this.gameData.edges.map((e, k) => ({
        color: e.color,
        from: this.corners[k],
        to: this.corners[(k + 1) % n],
      }));
    },
  },
  watch: {
    gameData: {
      handler() {
        this.reset();
      },
      immediate: true,
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    reset() {
      const tilts = this.gameData.rotate ? ROTATED_TILTS : TILTS;
      this.tilt = tilts[Math.floor(Math.random() * tilts.length)];
      this.resetRuler();
      this.picked = null;
      this.wrongPick = null;
      this.answered = false;
      this.feedback = "";
    },
    tickLen(mm) {
      if (mm % 10 === 0) return 20;
      return mm % 5 === 0 ? 14 : 8;
    },
    resetRuler() {
      this.ruler = { ...RULER_HOME };
      this.snapped = null;
      this.drag = null;
    },
    turn(deg) {
      this.ruler = { ...this.ruler, angle: this.ruler.angle + deg };
      this.snapped = null;
    },
    // 尺的刻度邊貼著這條邊，0 對準一端；尺身放在圖形外側
    snapTo(k) {
      const { from, to } = this.edgeLines[k];
      const cx =
        this.corners.reduce((s, p) => s + p[0], 0) / this.corners.length;
      const cy =
        this.corners.reduce((s, p) => s + p[1], 0) / this.corners.length;
      let [p, q] = [from, to];
      let angle = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
      // 尺身在刻度邊的 +y 方向（轉過後是 (-sin, cos)），要朝外
      const r = (angle * Math.PI) / 180;
      const out = [-Math.sin(r), Math.cos(r)];
      const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (out[0] * (cx - mid[0]) + out[1] * (cy - mid[1]) > 0) {
        [p, q] = [q, p];
        angle += 180;
      }
      this.ruler = { x: p[0], y: p[1], angle };
      this.snapped = k;
    },

    // ── 拖曳：移動或旋轉 ──
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    startDrag(event, mode) {
      if (event.button !== undefined && event.button !== 0) return;
      const p = this.toSvg(event);
      this.drag = {
        mode,
        startX: event.clientX,
        startY: event.clientY,
        offX: p.x - this.ruler.x,
        offY: p.y - this.ruler.y,
        // 旋轉：記下指標方向和尺原本角度的差
        offAngle:
          (Math.atan2(p.y - this.ruler.y, p.x - this.ruler.x) * 180) / Math.PI -
          this.ruler.angle,
        moved: false,
      };
      this.$refs.svg.setPointerCapture?.(event.pointerId);
    },
    onDrag(event) {
      if (!this.drag) return;
      if (
        !this.drag.moved &&
        Math.hypot(
          event.clientX - this.drag.startX,
          event.clientY - this.drag.startY
        ) < DRAG_THRESHOLD
      )
        return;
      this.drag.moved = true;
      this.snapped = null;
      const p = this.toSvg(event);
      if (this.drag.mode === "move") {
        this.ruler = {
          ...this.ruler,
          x: Math.max(0, Math.min(VIEW_W, p.x - this.drag.offX)),
          y: Math.max(0, Math.min(VIEW_H, p.y - this.drag.offY)),
        };
      } else {
        const a =
          (Math.atan2(p.y - this.ruler.y, p.x - this.ruler.x) * 180) / Math.PI;
        this.ruler = { ...this.ruler, angle: a - this.drag.offAngle };
      }
    },
    endDrag() {
      this.drag = null;
    },

    // ── 作答 ──
    pick(opt) {
      if (this.answered) return;
      this.picked = opt;
      this.wrongPick = null;
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      if (!this.picked) {
        this.feedback = "先量一量，再選「是」或「不是」喔！";
        return;
      }
      const { code, question, edges, answer } = this.gameData;
      const isCorrect = this.picked === answer;
      const NAMES = { red: "紅", purple: "紫", blue: "藍", yellow: "黃" };
      const sides = edges.map((e) => `${NAMES[e.color]}${e.cm}cm`).join("、");
      this.$emit("add-record", [
        `${code} ${question}（${sides}；正解：${answer}）`,
        this.picked,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = `答對了！${sides}。`;
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrongPick = this.picked;
        this.feedback = "再用尺量量看每一條邊有多長，比一比是不是一樣長。";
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
  // 尺轉到圖形外時可以超出 SVG，但不超出白色區域
  overflow: hidden;
}

.scene {
  height: 100%;
  max-width: 100%;
  overflow: visible;
  touch-action: none;
  user-select: none;
}

.edge {
  cursor: pointer;

  &--active {
    filter: drop-shadow(0 0 4px rgba(0, 0, 0, 0.35));
  }
}

.ruler {
  &__body {
    cursor: grab;
  }

  &__tick {
    pointer-events: none;
  }

  &__num {
    font-size: 16px;
    font-weight: 700;
    fill: #5d4037;
    text-anchor: middle;
    pointer-events: none;
  }

  &__unit {
    font-size: 13px;
    font-weight: 700;
    fill: #8d6e63;
    text-anchor: end;
    pointer-events: none;
  }

  &__knob {
    cursor: grab;
  }
}

.side {
  flex: 0 0 15rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.9rem;
}

.question {
  margin: 0;
  padding: 0.4rem 0.8rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  text-align: center;
  color: #0d47a1;
  background-color: #ffffff;
  border-radius: 14px;
}

.answers {
  display: flex;
  gap: 0.8rem;
  justify-content: center;
}

.answer {
  flex: 1;
  min-height: 3.6rem;
  font-size: 1.8rem;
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

.tools {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  padding: 0.6rem;
  background-color: #fff3e0;
  border-radius: 14px;

  &__label {
    grid-column: 1 / -1;
    margin: 0;
    font-size: 1.1rem;
    font-weight: $font-bold;
    color: #e65100;
  }

  &__tip {
    grid-column: 1 / -1;
    margin: 0;
    font-size: 0.95rem;
    color: #6d4c41;
  }
}

.tool {
  min-height: 2.8rem;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #ffffff;
  background-color: #ff7043;
  border: none;
  border-radius: 12px;
  touch-action: manipulation;

  &[data-ruler-reset] {
    grid-column: 1 / -1;
    background-color: #90a4ae;
  }
}

@media (max-width: 1100px) {
  .side {
    flex-basis: 12.5rem;
  }

  .question {
    font-size: 1.35rem;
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
