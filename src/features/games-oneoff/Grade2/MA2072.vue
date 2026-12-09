<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div
      ref="board"
      class="game-area"
      @pointermove="onDrag"
      @pointerup="endDrag"
      @pointercancel="cancelDrag"
    >
      <!-- 上方三張數字卡：拖到外圈黑點，或先點卡片再點黑點 -->
      <div class="cards">
        <button
          v-for="(value, k) in cards"
          :key="value"
          :ref="(el) => (cardEls[value] = el)"
          type="button"
          class="num-card"
          :class="{
            'num-card--selected': selected === value,
            'num-card--paired': pairs[value] !== null,
            'num-card--wrong': wrongCards.includes(value),
            'num-card--right': answered,
            'num-card--dragging': drag && drag.value === value && drag.moved,
          }"
          :style="{ '--line': LINE_COLORS[k] }"
          :data-card="value"
          :disabled="answered"
          @pointerdown="startDrag($event, value)"
          @click="tapCard(value)"
        >
          {{ value }}
        </button>
      </div>

      <!-- 回饋文字放在卡片和鐘面之間（位置固定保留），不會蓋住外圈黑點 -->
      <p
        class="feedback"
        :class="{
          'feedback--ok': answered,
          'feedback--hidden': !feedback,
        }"
        data-feedback
      >
        {{ feedback || "-" }}
      </p>

      <div ref="stage" class="stage">
        <div class="clock" @click="tapClock">
          <ClockFace
            :show-hands="false"
            minute-ring
            :blanks="gameData.blanks"
            :placed="placedByMinute"
            :marks="marks"
            :active-dot="hoverDot"
          />
        </div>
      </div>

      <!-- 卡片和黑點之間的連線 -->
      <svg class="lines" aria-hidden="true">
        <line
          v-for="line in lines"
          :key="line.value"
          :x1="line.x1"
          :y1="line.y1"
          :x2="line.x2"
          :y2="line.y2"
          :stroke="line.color"
          stroke-width="4"
          stroke-linecap="round"
          stroke-dasharray="2 8"
        />
      </svg>

      <!-- 拖曳中的卡片 -->
      <div
        v-if="drag && drag.moved"
        class="num-card num-card--ghost"
        :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
      >
        {{ drag.value }}
      </div>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import ClockFace from "./components/ClockFace.vue";

const DRAG_THRESHOLD = 8;
// 外圈分鐘數字所在半徑（與 ClockFace 的 ringPos 相同）與放下時的感應距離（鐘面單位）
const RING_R = 88;
const DOT_REACH = 14;
const LINE_COLORS = ["#e65100", "#2e7d32", "#6a1b9a"];

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 鐘面數字填一填－拖拉配對分鐘刻度
// 題目 { code, blanks: [分鐘×3] }：外圈 0～59 分只挖空這三格（黑點），三張數字卡就是答案
// 卡片拖到黑點（或點卡片再點黑點）就配對並畫線；同一個黑點只放一張，可以重新配對；
// 送出時三組都對才過關，錯的卡片和黑點標紅
export default {
  name: "MA2072",
  components: { ClockFace },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const pairs = {};
    this.gameData.blanks.forEach((m) => (pairs[m] = null));
    return {
      LINE_COLORS,
      cards: shuffle(this.gameData.blanks),
      // 卡片數字 → 放到的分鐘（null 表示還沒配對）
      pairs,
      cardEls: {},
      selected: null,
      drag: null,
      hoverDot: null,
      suppressClick: false,
      wrongCards: [],
      answered: false,
      feedback: "",
      lines: [],
      observer: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "填入鐘面小刻度的數字。";
    },
    placedByMinute() {
      const map = {};
      Object.entries(this.pairs).forEach(([value, minute]) => {
        if (minute !== null) map[minute] = Number(value);
      });
      return map;
    },
    marks() {
      const map = {};
      Object.entries(this.pairs).forEach(([value, minute]) => {
        if (minute === null) return;
        if (this.answered) map[minute] = "right";
        else if (this.wrongCards.includes(Number(value))) map[minute] = "wrong";
      });
      return map;
    },
  },
  watch: {
    pairs: {
      deep: true,
      handler() {
        this.$nextTick(this.updateLines);
      },
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  mounted() {
    this.observer = new ResizeObserver(() => this.updateLines());
    this.observer.observe(this.$refs.board);
    window.addEventListener("resize", this.updateLines);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    this.observer?.disconnect();
    window.removeEventListener("resize", this.updateLines);
  },
  methods: {
    // ── 配對 ──
    pair(value, minute) {
      const next = { ...this.pairs };
      Object.keys(next).forEach((v) => {
        if (next[v] === minute) next[v] = null;
      });
      next[value] = minute;
      this.pairs = next;
      this.wrongCards = [];
      this.feedback = "";
    },
    unpair(value) {
      this.pairs = { ...this.pairs, [value]: null };
      this.wrongCards = [];
      this.feedback = "";
    },
    // 指到哪個黑點：換算成鐘面座標（viewBox 200×200），找最近的挖空格。
    // 相鄰兩分鐘只差約 9 單位，所以用「最近的」判斷，不靠點擊範圍互相重疊
    dotAt(clientX, clientY) {
      const svg = this.$refs.stage?.querySelector("svg.clock-face");
      if (!svg) return null;
      const box = svg.getBoundingClientRect();
      const x = ((clientX - box.left) / box.width) * 200;
      const y = ((clientY - box.top) / box.height) * 200;
      let best = null;
      let bestDist = DOT_REACH;
      this.gameData.blanks.forEach((m) => {
        const angle = ((m * 6 - 90) * Math.PI) / 180;
        const dist = Math.hypot(
          x - (100 + Math.cos(angle) * RING_R),
          y - (100 + Math.sin(angle) * RING_R)
        );
        if (dist < bestDist) {
          best = m;
          bestDist = dist;
        }
      });
      return best;
    },

    // ── 點選：先點卡片、再點黑點；點已放好的數字可以拿回來 ──
    tapCard(value) {
      if (this.answered) return;
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      this.selected = this.selected === value ? null : value;
    },
    tapClock(event) {
      if (this.answered) return;
      const minute = this.dotAt(event.clientX, event.clientY);
      if (minute === null) return;
      if (this.selected !== null) {
        this.pair(this.selected, minute);
        this.selected = null;
        return;
      }
      const owner = Object.keys(this.pairs).find(
        (v) => this.pairs[v] === minute
      );
      if (owner !== undefined) this.unpair(owner);
    },

    // ── 拖曳 ──
    startDrag(event, value) {
      if (this.answered) return;
      if (event.button !== undefined && event.button !== 0) return;
      this.suppressClick = false;
      this.drag = {
        value,
        startX: event.clientX,
        startY: event.clientY,
        x: 0,
        y: 0,
        moved: false,
      };
      this.moveGhost(event);
    },
    moveGhost(event) {
      const box = this.$refs.board.getBoundingClientRect();
      this.drag.x = event.clientX - box.left;
      this.drag.y = event.clientY - box.top;
    },
    onDrag(event) {
      if (!this.drag) return;
      this.moveGhost(event);
      if (
        !this.drag.moved &&
        Math.hypot(
          event.clientX - this.drag.startX,
          event.clientY - this.drag.startY
        ) > DRAG_THRESHOLD
      ) {
        this.drag.moved = true;
        this.selected = null;
      }
      if (this.drag.moved)
        this.hoverDot = this.dotAt(event.clientX, event.clientY);
    },
    endDrag(event) {
      if (!this.drag) return;
      const { value, moved } = this.drag;
      this.drag = null;
      this.hoverDot = null;
      if (!moved) return;
      this.suppressClick = true;
      const minute = this.dotAt(event.clientX, event.clientY);
      if (minute !== null) this.pair(value, minute);
      else if (this.pairs[value] !== null) this.unpair(value);
    },
    cancelDrag() {
      this.drag = null;
      this.hoverDot = null;
    },

    // ── 連線：卡片下緣中點 → 黑點中心 ──
    updateLines() {
      const board = this.$refs.board;
      if (!board) return;
      const box = board.getBoundingClientRect();
      const lines = [];
      this.cards.forEach((value, k) => {
        const minute = this.pairs[value];
        const card = this.cardEls[value];
        if (minute === null || !card) return;
        const dot = board.querySelector(`circle[data-dot="${minute}"]`);
        if (!dot) return;
        const c = card.getBoundingClientRect();
        const d = dot.getBoundingClientRect();
        lines.push({
          value,
          color: LINE_COLORS[k],
          x1: c.left + c.width / 2 - box.left,
          y1: c.bottom - box.top,
          x2: d.left + d.width / 2 - box.left,
          y2: d.top + d.height / 2 - box.top,
        });
      });
      this.lines = lines;
    },

    // ── 判定 ──
    checkAnswer() {
      if (this.answered) return;
      const { code, blanks } = this.gameData;
      if (Object.values(this.pairs).some((m) => m === null)) {
        this.feedback = "三張數字卡都要連到黑點喔！";
        return;
      }
      const wrong = this.cards.filter((v) => this.pairs[v] !== v);
      this.wrongCards = wrong;
      const isCorrect = wrong.length === 0;
      this.$emit("add-record", [
        `${code} 外圈挖空 ${blanks.join("、")} 分`,
        this.cards.map((v) => `${v}→${this.pairs[v]}分的位置`).join("、"),
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.selected = null;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.feedback = "紅色的數字放錯位置了，從 12 開始一格一格數數看！";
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
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
  touch-action: none;
}

.cards {
  display: flex;
  gap: 2.4rem;
  flex-shrink: 0;
}

.num-card {
  min-width: 5.2rem;
  padding: 0.3rem 0.9rem;
  font-size: 2.4rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #ffffff;
  border: 4px solid var(--line, #1565c0);
  border-radius: 16px;
  box-shadow: 0 5px 0 rgba(0, 0, 0, 0.15);
  cursor: grab;
  touch-action: none;
  user-select: none;

  &--selected {
    background-color: #fff3e0;
    transform: translateY(-4px);
    box-shadow: 0 0 0 5px rgba(255, 152, 0, 0.45);
  }

  &--paired {
    background-color: #e3f2fd;
  }

  &--wrong {
    background-color: #ffcdd2;
    border-color: #c62828;
    color: #b71c1c;
  }

  &--right {
    background-color: #c8e6c9;
    border-color: #2e7d32;
  }

  &--dragging {
    opacity: 0.35;
  }

  &--ghost {
    position: absolute;
    z-index: 30;
    transform: translate(-50%, -50%);
    pointer-events: none;
    border-color: #ef6c00;
  }

  &:disabled {
    cursor: default;
  }
}

.stage {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  container-type: size;
}

.clock {
  width: min(100cqh, 100cqw);
  height: min(100cqh, 100cqw);
}

.lines {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 5;
}

.feedback {
  margin: 0;
  padding: 0.2rem 1rem;
  font-size: 1.3rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 10px;
  white-space: nowrap;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }

  &--hidden {
    visibility: hidden;
  }
}
</style>
