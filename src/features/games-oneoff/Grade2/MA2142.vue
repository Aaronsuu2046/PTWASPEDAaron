<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div class="top">
        <p class="question" data-question>{{ gameData.question }}</p>
        <span class="hint-chip" data-hint>💡 {{ hintText }}</span>
      </div>

      <div class="cards">
        <button
          v-for="side in SIDES"
          :key="side"
          ref="cards"
          type="button"
          class="card"
          :class="{
            'card--picked': picked === side,
            'card--wrong': wrong && picked === side,
            'card--correct': answered && picked === side,
            'card--drop': dropTarget === side,
          }"
          :data-side="side"
          :aria-label="gameData[side].label"
          @click="select(side)"
        >
          <img
            :src="imageOf(gameData[side].img)"
            :alt="gameData[side].label"
            class="card__img"
            draggable="false"
          />
          <span class="card__label" :data-label="side">{{
            gameData[side].label
          }}</span>
          <!-- 圈選：手繪紅圈 -->
          <svg
            v-if="picked === side"
            class="card__circle"
            viewBox="0 0 200 200"
            preserveAspectRatio="none"
            aria-hidden="true"
            data-circle
          >
            <path
              d="M104 8 C160 6 194 46 192 100 C190 158 150 194 98 192 C42 190 6 152 8 98 C10 46 50 10 112 14"
              fill="none"
              stroke="#e53935"
              stroke-width="7"
              stroke-linecap="round"
              vector-effect="non-scaling-stroke"
            />
          </svg>
        </button>
      </div>

      <div class="bottom">
        <!-- 拖曳圈圈：拖到圖卡上也能圈選 -->
        <div
          class="pen"
          :class="{ 'pen--dragging': dragging }"
          :style="penStyle"
          data-pen
          @pointerdown="startDrag"
        >
          ⭕
        </div>
        <span v-if="!feedback" class="bottom__tip"
          >點一下圖卡，或把紅圈拖到答案上</span
        >
        <p
          v-if="feedback"
          class="feedback"
          :class="{ 'feedback--ok': answered }"
          data-feedback
        >
          {{ feedback }}
        </p>
      </div>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets } from "@/lib/get-assets.js";

const SIDES = ["left", "right"];

// 標籤換算成總月數：「2年」「12個月」「1年3個月」「2歲6個月」，1 年＝1 歲＝12 個月
export function toMonths(label) {
  const y = /(\d+)\s*(年|歲)/.exec(label);
  const m = /(\d+)\s*個月/.exec(label);
  return (y ? Number(y[1]) * 12 : 0) + (m ? Number(m[1]) : 0);
}

// 年和月的換算：左右兩張圖卡各有時間／年齡標籤，圈出時間較久（年紀較大）的一張後按送出判定
// 題目 { code, question, left: { img, label }, right: { img, label }, answer: "left"|"right" }
// 圖片放在 src/assets/games/MA2142/；標籤保留題目原本寫法，判定用總月數比較（也和 answer 對照）
// 點整張圖卡（含標籤）即可圈選、可改選；也可把下方紅圈拖到圖卡上
// 選填 GameConfig.Hint：提示文字（預設「1 年 = 12 個月」）
export default {
  name: "MA2142",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      SIDES,
      picked: null,
      wrong: false,
      answered: false,
      feedback: "",
      dragging: false,
      dragDx: 0,
      dragDy: 0,
      dropTarget: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "想一想，將正確的選項圈起來。";
    },
    hintText() {
      return this.gameConfig?.Hint || "1 年 = 12 個月";
    },
    penStyle() {
      return this.dragging
        ? { transform: `translate(${this.dragDx}px, ${this.dragDy}px)` }
        : {};
    },
    correctSide() {
      const l = toMonths(this.gameData.left.label);
      const r = toMonths(this.gameData.right.label);
      if (l === r) return this.gameData.answer;
      return l > r ? "left" : "right";
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    this.stopListen();
  },
  methods: {
    imageOf(file) {
      return getGameAssets("MA2142", file);
    },
    select(side) {
      if (this.answered) return;
      this.picked = side;
      this.wrong = false;
      this.feedback = "";
    },
    sideAt(x, y) {
      const el = document.elementFromPoint(x, y);
      return el?.closest?.(".card")?.dataset.side || null;
    },
    startDrag(e) {
      if (this.answered) return;
      e.preventDefault();
      this.dragging = true;
      this.startX = e.clientX;
      this.startY = e.clientY;
      this.dragDx = 0;
      this.dragDy = 0;
      try {
        e.target.setPointerCapture?.(e.pointerId);
      } catch {
        // 合成的觸控事件可能無法 capture，改用 window 監聽即可
      }
      window.addEventListener("pointermove", this.onDrag);
      window.addEventListener("pointerup", this.endDrag);
      window.addEventListener("pointercancel", this.endDrag);
    },
    onDrag(e) {
      if (!this.dragging) return;
      this.dragDx = e.clientX - this.startX;
      this.dragDy = e.clientY - this.startY;
      this.dropTarget = this.sideAt(e.clientX, e.clientY);
    },
    endDrag(e) {
      if (!this.dragging) return;
      const side = this.sideAt(e.clientX, e.clientY);
      this.dragging = false;
      this.dropTarget = null;
      this.stopListen();
      if (side) this.select(side);
    },
    stopListen() {
      window.removeEventListener("pointermove", this.onDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.endDrag);
    },
    checkAnswer() {
      if (this.answered) return;
      if (!this.picked) {
        this.feedback = "先圈一個答案喔！";
        return;
      }
      const { code, question, left, right } = this.gameData;
      const isCorrect = this.picked === this.correctSide;
      const name = { left: "左圖", right: "右圖" };
      this.$emit("add-record", [
        `${code} ${question}（左：${left.label}／右：${right.label}）正解：${name[this.correctSide]}`,
        `${name[this.picked]}（${this.gameData[this.picked].label}）`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.wrong = true;
      this.feedback = `再想一想：${this.hintText}，都換成幾個月再比比看。`;
      this.$emit("play-effect", "WrongSound");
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
  gap: 0.6rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.6rem 1rem;
  overflow: hidden;
}

.top {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.4rem 1.2rem;
}

.question {
  margin: 0;
  font-size: 1.75rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.hint-chip {
  background: #fff59d;
  color: #5d4037;
  font-size: 1.35rem;
  font-weight: $font-bold;
  border-radius: 999px;
  padding: 0.15rem 1rem;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.1);
}

.cards {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  justify-content: center;
  gap: 6%;
  padding: 10px 12px;
}

.card {
  position: relative;
  flex: 0 1 36%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.8rem 0.8rem 1rem;
  background: #ffffff;
  border: 4px solid #ffe0b2;
  border-radius: 24px;
  box-shadow: 0 5px 0 rgba(0, 0, 0, 0.1);
  cursor: pointer;
  transition: transform 0.15s;

  &:hover {
    transform: translateY(-3px);
  }

  &__img {
    flex: 1;
    min-height: 0;
    width: 100%;
    object-fit: contain;
    pointer-events: none;
  }

  &__label {
    font-size: 1.9rem;
    font-weight: $font-bold;
    color: #bf360c;
    background: #fff3e0;
    border: 3px solid #ffb74d;
    border-radius: 14px;
    padding: 0.1rem 1rem;
    white-space: nowrap;
  }

  &__circle {
    position: absolute;
    inset: -10px;
    width: calc(100% + 20px);
    height: calc(100% + 20px);
    pointer-events: none;
  }

  &--picked {
    border-color: #ffab91;
    background: #fffaf7;
  }

  &--drop {
    border-color: #4fc3f7;
    transform: scale(1.03);
  }

  &--wrong {
    border-color: #e53935;
    background: #ffebee;
  }

  &--correct {
    border-color: #43a047;
    background: #e8f5e9;
  }
}

.bottom {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  min-height: 3.2rem;

  &__tip {
    font-size: 1.15rem;
    font-weight: $font-bold;
    color: #6d4c41;
  }
}

.pen {
  width: 3.2rem;
  height: 3.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2.2rem;
  background: #ffffff;
  border: 3px dashed #e53935;
  border-radius: 50%;
  cursor: grab;
  touch-action: none;
  user-select: none;
  position: relative;
  z-index: 5;

  &--dragging {
    cursor: grabbing;
    opacity: 0.85;
    pointer-events: none;
  }
}

.feedback {
  margin: 0;
  padding: 0.25rem 1rem;
  font-size: 1.25rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 12px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }
}

@media (max-width: 1100px) {
  .question {
    font-size: 1.45rem;
  }

  .card__label {
    font-size: 1.55rem;
  }

  .card {
    flex-basis: 40%;
  }
}
</style>
