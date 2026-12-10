<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div class="cards">
        <button
          v-for="side in SIDES"
          :key="side"
          type="button"
          class="card"
          :class="cardClass(side)"
          :data-card="side"
          :disabled="answered"
          @click="choose(side)"
        >
          <span class="card__pic">
            <img
              :src="imageOf(gameData[side].img)"
              :alt="gameData[side].name"
              draggable="false"
            />
          </span>
          <span class="card__name">{{ gameData[side].name }}</span>
          <span v-if="picked === side" class="card__badge">
            {{ answered ? "✔" : "★" }}
          </span>
        </button>
      </div>

      <div class="bottom">
        <div
          class="token"
          :class="{ 'token--hidden': answered, 'token--dragging': drag }"
          :style="tokenStyle"
          data-token
          @pointerdown="startDrag"
        >
          ★
        </div>
        <p class="hint">
          點一下體積比較大的圖，或把 ★ 拖到圖上，再按「送出答案」
        </p>
        <p
          class="feedback"
          :class="{ 'feedback--ok': answered, 'feedback--hidden': !feedback }"
        >
          {{ feedback || "-" }}
        </p>
      </div>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets } from "@/lib/get-assets.js";

const SIDES = ["A", "B"];

// 看圖比較體積（每關一題，二選一後送出）
// 題目 { code, A: { img, name }, B: { img, name }, answer: "A" | "B" }：
//   A、B 是教案原本的左、右圖（src/assets/games/MA41A1/），answer 是體積比較大的一邊
// 題庫 25 題平均分到 5 關，每關由執行環境隨機抽 1 題，所以一次遊戲抽到的 5 題不重複
export default {
  name: "MA41A1",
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
      picked: "",
      wrong: false,
      answered: false,
      feedback: "",
      drag: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "看圖比比看，哪個體積比較大？";
    },
    tokenStyle() {
      if (!this.drag) return {};
      return {
        transform: `translate(${this.drag.dx}px, ${this.drag.dy}px) scale(1.15)`,
      };
    },
  },
  watch: {
    gameData: {
      handler() {
        this.picked = "";
        this.wrong = false;
        this.answered = false;
        this.feedback = "";
        this.drag = null;
      },
      immediate: true,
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
      return getGameAssets("MA41A1", file);
    },
    cardClass(side) {
      const on = this.picked === side;
      return {
        "card--on": on,
        "card--wrong": on && this.wrong,
        "card--ok": on && this.answered,
      };
    },
    choose(side) {
      if (this.answered) return;
      this.picked = side;
      this.wrong = false;
      this.feedback = "";
    },
    // 拖曳 ★ 到圖卡上也算選擇（滑鼠與觸控都用 pointer 事件）
    startDrag(event) {
      if (this.answered) return;
      event.preventDefault();
      this.drag = { x: event.clientX, y: event.clientY, dx: 0, dy: 0 };
      window.addEventListener("pointermove", this.moveDrag);
      window.addEventListener("pointerup", this.endDrag);
      window.addEventListener("pointercancel", this.endDrag);
    },
    moveDrag(event) {
      if (!this.drag) return;
      this.drag.dx = event.clientX - this.drag.x;
      this.drag.dy = event.clientY - this.drag.y;
    },
    endDrag(event) {
      this.stopListen();
      if (!this.drag) return;
      this.drag = null;
      const hit = document
        .elementsFromPoint(event.clientX, event.clientY)
        .map((el) => el.closest && el.closest("[data-card]"))
        .find(Boolean);
      if (hit && this.$el.contains(hit)) this.choose(hit.dataset.card);
    },
    stopListen() {
      window.removeEventListener("pointermove", this.moveDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.endDrag);
    },
    checkAnswer() {
      if (this.answered) return;
      if (!this.picked) {
        this.feedback = "先選一張圖喔！";
        return;
      }
      const q = this.gameData;
      const isCorrect = this.picked === q.answer;
      this.$emit("add-record", [
        `${q.code}. ${q.A.name}、${q.B.name}，哪個體積比較大？（${q[q.answer].name}）`,
        q[this.picked].name,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = `答對了！${q[q.answer].name}的體積比較大。`;
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrong = true;
        this.feedback = "再比比看，哪一個占的空間比較大？";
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
  gap: 0.5rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.cards {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.2rem;
}

.card {
  position: relative;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.6rem;
  background-color: #ffffff;
  border: 5px solid #ffe082;
  border-radius: 22px;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 0.15s;

  &:hover:not(:disabled) {
    transform: translateY(-3px);
  }

  &:disabled {
    cursor: default;
    opacity: 1;
  }

  &__pic {
    flex: 1;
    min-height: 0;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;

    img {
      // 兩張圖用相同大小的框顯示，保留圖中物件的相對大小
      max-width: 100%;
      max-height: 100%;
      aspect-ratio: 3 / 2;
      object-fit: contain;
      pointer-events: none;
      user-select: none;
    }
  }

  &__name {
    font-size: 1.6rem;
    font-weight: $font-bold;
    color: #263238;
  }

  &__badge {
    position: absolute;
    top: 0.5rem;
    right: 0.7rem;
    width: 3rem;
    height: 3rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.8rem;
    color: #ffffff;
    background-color: #1e88e5;
    border-radius: 50%;
  }

  &--on {
    border-color: #1e88e5;
    box-shadow: 0 0 0 5px #90caf9;
  }

  &--wrong {
    border-color: #e53935;
    box-shadow: 0 0 0 5px #ef9a9a;
    background-color: #ffebee;

    .card__badge {
      background-color: #e53935;
    }
  }

  &--ok {
    border-color: #43a047;
    box-shadow: 0 0 0 5px #a5d6a7;
    background-color: #e8f5e9;

    .card__badge {
      background-color: #43a047;
    }
  }
}

.bottom {
  display: flex;
  align-items: center;
  gap: 0.8rem;
}

.token {
  flex: none;
  width: 3.6rem;
  height: 3.6rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2.2rem;
  color: #ffffff;
  background-color: #fb8c00;
  border: 4px solid #ffffff;
  border-radius: 50%;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.25);
  cursor: grab;
  touch-action: none;
  user-select: none;
  position: relative;
  z-index: 5;

  &--dragging {
    cursor: grabbing;
    z-index: 50;
  }

  &--hidden {
    visibility: hidden;
  }
}

.hint {
  margin: 0;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #37474f;
}

.feedback {
  margin: 0 0 0 auto;
  padding: 0.3rem 0.9rem;
  font-size: 1.2rem;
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

@media (max-width: 1100px) {
  .bottom {
    flex-wrap: wrap;
    gap: 0.4rem 0.8rem;
  }

  .hint {
    font-size: 1rem;
  }

  .feedback {
    font-size: 1.05rem;
  }
}
</style>
