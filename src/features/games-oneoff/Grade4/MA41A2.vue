<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div class="pic">
        <img
          :src="imageOf(gameData.img)"
          :alt="gameData.text"
          draggable="false"
        />
        <span class="pic__tag">操作前 → 操作後</span>
      </div>

      <div class="side">
        <p class="question">{{ gameData.text }}</p>
        <div class="opts">
          <button
            v-for="o in OPTIONS"
            :key="o"
            type="button"
            class="opt"
            :class="optClass(o)"
            :data-opt="o"
            :disabled="answered"
            @click="choose(o)"
          >
            <span class="opt__icon">{{ o === "有改變" ? "↕" : "＝" }}</span>
            {{ o }}
            <span v-if="picked === o" class="opt__badge">
              {{ answered ? "✔" : "★" }}
            </span>
          </button>
        </div>
        <div class="drag-row">
          <div
            class="token"
            :class="{ 'token--hidden': answered, 'token--dragging': drag }"
            :style="tokenStyle"
            data-token
            @pointerdown="startDrag"
          >
            ★
          </div>
          <p class="hint">點一下答案，或把 ★ 拖到答案上，再按「送出答案」</p>
        </div>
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

const OPTIONS = ["有改變", "沒有改變"];

// 體積保留概念（每關一題，看操作前後的圖，選「有改變／沒有改變」後送出）
// 題目 { code, img, text, answer }：img 是 src/assets/games/MA41A2/ 的配對圖（含箭頭與動作提示）
// 題庫 20 題平均分到 4 關，每關由執行環境隨機抽 1 題，所以一次遊戲抽到的 4 題不重複
export default {
  name: "MA41A2",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      OPTIONS,
      picked: "",
      wrong: false,
      answered: false,
      feedback: "",
      drag: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "想一想，再選選看";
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
      return getGameAssets("MA41A2", file);
    },
    optClass(o) {
      const on = this.picked === o;
      return {
        "opt--on": on,
        "opt--wrong": on && this.wrong,
        "opt--ok": on && this.answered,
      };
    },
    choose(o) {
      if (this.answered) return;
      this.picked = o;
      this.wrong = false;
      this.feedback = "";
    },
    // 拖曳 ★ 到答案上也算選擇（滑鼠與觸控都用 pointer 事件）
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
        .map((el) => el.closest && el.closest("[data-opt]"))
        .find(Boolean);
      if (hit && this.$el.contains(hit)) this.choose(hit.dataset.opt);
    },
    stopListen() {
      window.removeEventListener("pointermove", this.moveDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.endDrag);
    },
    checkAnswer() {
      if (this.answered) return;
      if (!this.picked) {
        this.feedback = "先選一個答案喔！";
        return;
      }
      const q = this.gameData;
      const isCorrect = this.picked === q.answer;
      this.$emit("add-record", [
        `${q.code}. ${q.text}（${q.answer}）`,
        this.picked,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback =
          q.answer === "有改變"
            ? "答對了！占的空間變小了，體積有改變。"
            : "答對了！所有部分都還在，總體積沒有改變。";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrong = true;
        this.feedback = "再想一想：操作後占的空間有沒有變？";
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
  gap: 1rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.pic {
  flex: 1.35;
  min-width: 0;
  min-height: 0;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.6rem;
  background-color: #ffffff;
  border: 5px solid #ffe082;
  border-radius: 22px;

  img {
    max-width: 100%;
    max-height: 100%;
    aspect-ratio: 3 / 2;
    object-fit: contain;
    user-select: none;
    pointer-events: none;
  }

  &__tag {
    position: absolute;
    top: 0.5rem;
    left: 0.8rem;
    padding: 0.1rem 0.7rem;
    font-size: 1rem;
    font-weight: $font-bold;
    color: #5d4037;
    background-color: #fff3e0;
    border-radius: 999px;
  }
}

.side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 0.8rem 1rem;
  background-color: #ffffff;
  border-radius: 22px;
}

.question {
  margin: 0;
  font-size: 1.6rem;
  font-weight: $font-bold;
  line-height: 1.45;
  color: #0d47a1;
}

.opts {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.opt {
  position: relative;
  min-height: 4.4rem;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0 1.2rem;
  font-size: 1.7rem;
  font-weight: $font-bold;
  color: #263238;
  background-color: #fffde7;
  border: 5px solid #ffcc80;
  border-radius: 18px;
  cursor: pointer;
  touch-action: manipulation;

  &:disabled {
    cursor: default;
  }

  &__icon {
    width: 2.6rem;
    height: 2.6rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    color: #ffffff;
    background-color: #ffa726;
    border-radius: 50%;
  }

  &__badge {
    margin-left: auto;
    width: 2.6rem;
    height: 2.6rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    color: #ffffff;
    background-color: #1e88e5;
    border-radius: 50%;
  }

  &--on {
    border-color: #1e88e5;
    background-color: #e3f2fd;
    box-shadow: 0 0 0 4px #90caf9;
  }

  &--wrong {
    border-color: #e53935;
    background-color: #ffebee;
    box-shadow: 0 0 0 4px #ef9a9a;

    .opt__badge {
      background-color: #e53935;
    }
  }

  &--ok {
    border-color: #43a047;
    background-color: #e8f5e9;
    box-shadow: 0 0 0 4px #a5d6a7;

    .opt__badge {
      background-color: #43a047;
    }
  }
}

.drag-row {
  display: flex;
  align-items: center;
  gap: 0.7rem;
}

.token {
  flex: none;
  position: relative;
  z-index: 5;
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

  &--dragging {
    z-index: 50;
    cursor: grabbing;
  }

  &--hidden {
    visibility: hidden;
  }
}

.hint {
  margin: 0;
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #37474f;
}

.feedback {
  margin: auto 0 0;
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
  .game-area {
    gap: 0.6rem;
  }

  .pic {
    flex: 1.15;
  }

  .question {
    font-size: 1.35rem;
  }

  .opt {
    min-height: 3.8rem;
    font-size: 1.45rem;
  }

  .hint {
    font-size: 0.95rem;
  }

  .feedback {
    font-size: 1.05rem;
  }
}
</style>
