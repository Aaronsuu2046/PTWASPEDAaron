<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>
      <p class="question" data-question>
        找出 <b>{{ sides }}</b> 個角、<b>{{ sides }}</b> 條邊、<b>{{
          sides
        }}</b>
        個頂點的形狀
        <span v-if="stages.length > 1" class="question__stage">
          （第 {{ stageIdx + 1 }} / {{ stages.length }} 段）
        </span>
      </p>

      <div class="stage">
        <svg
          ref="svg"
          class="scene"
          :viewBox="`0 0 ${VIEW_W} ${viewH}`"
          @pointermove="onDrag"
          @pointerup="endDrag"
          @pointercancel="cancelDrag"
        >
          <!-- 左邊：拼片區 -->
          <rect
            x="4"
            y="4"
            :width="TRAY_W - 8"
            :height="viewH - 8"
            rx="16"
            fill="#fffde7"
            stroke="#ffe082"
            stroke-width="3"
          />
          <!-- 右邊：框框 -->
          <rect
            :x="FX - 6"
            :y="FY - 6"
            :width="FRAME + 12"
            :height="FRAME + 12"
            rx="18"
            :fill="overFrame ? '#e3f2fd' : '#ffffff'"
            :stroke="overFrame ? '#1e88e5' : '#90caf9'"
            stroke-width="4"
            stroke-dasharray="14 8"
            data-frame
          />
          <text
            :x="FX + FRAME / 2"
            :y="FY + FRAME + 34"
            class="frame-label"
            data-progress
          >
            找到 {{ foundInStage }} / {{ stage.pieces.length }} 個
          </text>

          <!-- 已經放進框框的拼片在下層，拖曳中的在最上層 -->
          <g
            v-for="piece in orderedPieces"
            :key="piece.id"
            class="piece"
            :class="{
              'piece--placed': placed.includes(piece.id),
              'piece--dragging': drag && drag.id === piece.id && drag.moved,
              'piece--wrong': wrongId === piece.id,
            }"
            :style="{ transform: transformOf(piece) }"
            :data-piece="piece.id"
            :data-sides="piece.sides"
            :data-placed="placed.includes(piece.id)"
            @pointerdown="startDrag($event, piece)"
            @click="tapPiece(piece)"
          >
            <polygon
              :points="pointsAttr(piece)"
              :fill="piece.color"
              stroke="#37474f"
              stroke-width="3"
              stroke-linejoin="round"
            />
            <!-- 答錯時把頂點點出來，方便數 -->
            <template v-if="wrongId === piece.id">
              <circle
                v-for="(pt, k) in piece.points"
                :key="k"
                :cx="pt[0]"
                :cy="pt[1]"
                r="7"
                fill="#e53935"
                stroke="#ffffff"
                stroke-width="2.5"
                data-vertex
              />
            </template>
          </g>
        </svg>
      </div>

      <p
        class="feedback"
        :class="{
          'feedback--ok': done,
          'feedback--info': feedbackInfo && !done,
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

// 框框與拼片區的位置（拼片的座標以 300×300 的組圖為準）
const TRAY_W = 450;
const FX = 486;
const FY = 14;
const FRAME = 300;
const VIEW_W = FX + FRAME + 14;
const GAP = 16;
const DRAG_THRESHOLD = 8;
const WRONG_MS = 2600;

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function bbox(points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    x: Math.min(...xs),
    y: Math.min(...ys),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

// 邊、角、頂點觀察家
// 題目 { code, picture, stages: [{ sides, pieces: [合格拼片 id] }], pieces: [{ id, name, color, points, sides }] }
// 拼片用 SVG 多邊形畫，points 是它在右邊組圖（300×300）裡的位置；干擾片只放在左邊。
// 把拼片拖進右邊框框（或點一下）：邊數對了就吸附到組圖的位置（不限順序），
// 錯了顯示這片實際有幾條邊、幾個角、幾個頂點並退回原位。有兩段的題目，第一段的拼片留在框框裡，
// 第二段從剩下的拼片作答，兩段都完成才過關
export default {
  name: "MA2131",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      TRAY_W,
      FX,
      FY,
      FRAME,
      VIEW_W,
      order: [],
      placed: [],
      stageIdx: 0,
      drag: null,
      overFrame: false,
      suppressClick: false,
      wrongId: null,
      wrongTimer: null,
      done: false,
      feedback: "",
      feedbackInfo: false,
    };
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content || "把符合題目描述的圖形，拉進到右邊的框框中"
      );
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    stages() {
      return this.gameData.stages;
    },
    stage() {
      return this.stages[this.stageIdx];
    },
    sides() {
      return this.stage.sides;
    },
    pieceMap() {
      return Object.fromEntries(this.gameData.pieces.map((p) => [p.id, p]));
    },
    foundInStage() {
      return this.stage.pieces.filter((id) => this.placed.includes(id)).length;
    },
    // 左邊拼片區：依隨機順序由左到右排，排不下就換行（大小不縮放）
    layout() {
      const homes = {};
      let x = GAP;
      let y = GAP;
      let rowH = 0;
      this.order.forEach((id) => {
        const box = bbox(this.pieceMap[id].points);
        if (x + box.w > TRAY_W - GAP && x > GAP) {
          x = GAP;
          y += rowH + GAP;
          rowH = 0;
        }
        homes[id] = { dx: x - box.x, dy: y - box.y };
        x += box.w + GAP;
        rowH = Math.max(rowH, box.h);
      });
      return { homes, height: y + rowH + GAP };
    },
    viewH() {
      return Math.max(FY + FRAME + 50, this.layout.height);
    },
    // 拖曳中的拼片畫在最上面
    orderedPieces() {
      const list = this.gameData.pieces;
      const top = this.drag?.moved ? this.drag.id : null;
      return [
        ...list.filter((p) => this.placed.includes(p.id) && p.id !== top),
        ...list.filter((p) => !this.placed.includes(p.id) && p.id !== top),
        ...list.filter((p) => p.id === top),
      ];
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
    emitter.on("submitAnswer", this.onSubmit);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.onSubmit);
    clearTimeout(this.wrongTimer);
  },
  methods: {
    reset() {
      this.order = shuffle(this.gameData.pieces.map((p) => p.id));
      this.placed = [];
      this.stageIdx = 0;
      this.drag = null;
      this.overFrame = false;
      clearTimeout(this.wrongTimer);
      this.wrongId = null;
      this.done = false;
      this.feedback = "";
      this.feedbackInfo = false;
    },
    pointsAttr(piece) {
      return piece.points.map((p) => p.join(",")).join(" ");
    },
    transformOf(piece) {
      if (this.drag?.id === piece.id && this.drag.moved)
        return `translate(${this.drag.dx}px, ${this.drag.dy}px)`;
      if (this.placed.includes(piece.id)) return `translate(${FX}px, ${FY}px)`;
      const home = this.layout.homes[piece.id];
      return `translate(${home.dx}px, ${home.dy}px)`;
    },

    // ── 判定 ──
    choose(piece) {
      if (this.done || this.placed.includes(piece.id)) return;
      const n = this.sides;
      const isCorrect =
        piece.sides === n && this.stage.pieces.includes(piece.id);
      this.$emit("add-record", [
        `${this.gameData.code} 找出 ${n} 條邊的形狀${
          this.stages.length > 1 ? `（第 ${this.stageIdx + 1} 段）` : ""
        }`,
        `選「${piece.name}」（${piece.sides} 條邊）`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (!isCorrect) {
        this.showWrong(piece);
        return;
      }
      this.placed = [...this.placed, piece.id];
      this.feedbackInfo = false;
      this.feedback = "";
      if (this.foundInStage < this.stage.pieces.length) {
        this.feedbackInfo = true;
        this.feedback = `對了！${piece.name}有 ${n} 條邊。`;
        this.$emit("play-effect", "CorrectSound");
        return;
      }
      if (this.stageIdx < this.stages.length - 1) {
        this.stageIdx += 1;
        this.feedbackInfo = true;
        this.feedback = `${n} 條邊的形狀都找到了！接著找出 ${this.sides} 條邊的形狀。`;
        this.$emit("play-effect", "CorrectSound");
        return;
      }
      this.done = true;
      this.feedback = `完成了！拼出${this.gameData.picture}。`;
      this.$emit("play-effect", "CorrectSound");
      this.$emit("next-question");
    },
    showWrong(piece) {
      const s = piece.sides;
      this.feedbackInfo = false;
      this.feedback = `${piece.name}有 ${s} 條邊、${s} 個角、${s} 個頂點，不是 ${this.sides} 條邊喔！`;
      this.wrongId = piece.id;
      clearTimeout(this.wrongTimer);
      this.wrongTimer = setTimeout(() => {
        this.wrongId = null;
      }, WRONG_MS);
      this.$emit("play-effect", "WrongSound");
    },
    tapPiece(piece) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      this.choose(piece);
    },
    onSubmit() {
      if (this.done) return;
      const left = this.stage.pieces.length - this.foundInStage;
      this.feedbackInfo = true;
      this.feedback = `還有 ${left} 個 ${this.sides} 條邊的形狀沒有拉進框框喔！`;
    },

    // ── 拖曳 ──
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    inFrame(p) {
      return (
        p.x >= FX - 10 &&
        p.x <= FX + FRAME + 10 &&
        p.y >= FY - 10 &&
        p.y <= FY + FRAME + 10
      );
    },
    startDrag(event, piece) {
      if (this.done || this.placed.includes(piece.id)) return;
      if (event.button !== undefined && event.button !== 0) return;
      const p = this.toSvg(event);
      const home = this.layout.homes[piece.id];
      this.drag = {
        id: piece.id,
        startX: event.clientX,
        startY: event.clientY,
        // 拼片位移＝指標位置－抓住的那一點
        offX: p.x - home.dx,
        offY: p.y - home.dy,
        dx: home.dx,
        dy: home.dy,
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
      ) {
        this.drag.moved = true;
        // 開始拖了才鎖定指標（點一下的 click 要留給拼片）
        this.$refs.svg.setPointerCapture?.(event.pointerId);
      }
      if (!this.drag.moved) return;
      const p = this.toSvg(event);
      this.drag.dx = p.x - this.drag.offX;
      this.drag.dy = p.y - this.drag.offY;
      this.overFrame = this.inFrame(p);
    },
    endDrag(event) {
      if (!this.drag) return;
      const { id, moved } = this.drag;
      const p = this.toSvg(event);
      this.drag = null;
      this.overFrame = false;
      if (!moved) return;
      this.suppressClick = true;
      setTimeout(() => {
        this.suppressClick = false;
      }, 0);
      // 拖進框框才判定；拖到別處就回原位
      if (this.inFrame(p)) this.choose(this.pieceMap[id]);
    },
    cancelDrag() {
      this.drag = null;
      this.overFrame = false;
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

  b {
    color: #e65100;
    font-size: 1.8rem;
  }

  &__stage {
    font-size: 1.1rem;
    color: #6d4c41;
  }
}

.stage {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  justify-content: center;
}

.scene {
  height: 100%;
  max-width: 100%;
  touch-action: none;
  user-select: none;
}

.frame-label {
  font-size: 22px;
  font-weight: 700;
  fill: #1565c0;
  text-anchor: middle;
}

.piece {
  cursor: grab;
  transition: transform 0.35s ease;

  &--placed {
    cursor: default;
  }

  &--dragging {
    transition: none;
    filter: drop-shadow(0 6px 6px rgba(0, 0, 0, 0.3));
  }

  &--wrong polygon {
    stroke: #e53935;
    stroke-width: 5;
  }
}

.feedback {
  margin: 0;
  padding: 0.1rem 1rem;
  font-size: 1.2rem;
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
