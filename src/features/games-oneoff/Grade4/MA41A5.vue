<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div class="pic" :class="{ 'pic--hint': showHint }">
        <svg
          class="pic__svg"
          :viewBox="gameData.shape.join(' ')"
          preserveAspectRatio="xMidYMid meet"
          data-shape
        >
          <defs>
            <!-- 形體外圍的多邊形（積木凸包稍微外擴），不會畫到旁邊的箭頭 -->
            <clipPath :id="clipId('shape')">
              <polygon :points="gameData.shapeClip" />
            </clipPath>
          </defs>
          <image
            :href="imageOf(gameData.img)"
            x="0"
            y="0"
            :clip-path="`url(#${clipId('shape')})`"
          />
        </svg>
        <template v-if="showHint">
          <span class="pic__arrow">➜</span>
          <svg
            class="pic__svg"
            :viewBox="gameData.layers.join(' ')"
            preserveAspectRatio="xMidYMid meet"
            data-layers
          >
            <defs>
              <clipPath :id="clipId('layers')">
                <rect
                  :x="gameData.layers[0]"
                  :y="gameData.layers[1]"
                  :width="gameData.layers[2]"
                  :height="gameData.layers[3]"
                />
              </clipPath>
            </defs>
            <image
              :href="imageOf(gameData.img)"
              x="0"
              y="0"
              :clip-path="`url(#${clipId('layers')})`"
            />
          </svg>
        </template>
        <button
          type="button"
          class="hint-btn"
          :class="{ 'hint-btn--on': showHint }"
          data-hint
          @click="showHint = !showHint"
        >
          {{ showHint ? "收起分層圖" : "💡 看分層提示" }}
        </button>
      </div>

      <div class="side">
        <div class="unit">
          <span class="unit__cube"></span>
          <span>＝ 1 立方公分</span>
        </div>
        <p class="ask">體積是多少立方公分？</p>
        <div class="opts">
          <button
            v-for="o in order"
            :key="o"
            type="button"
            class="opt"
            :class="optClass(o)"
            :data-opt="o"
            :disabled="answered"
            @click="choose(o)"
          >
            {{ o }} 立方公分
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
          <p class="hint">點一下答案，或把 ★ 拖到答案上</p>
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

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 認識立方公分：立方體體積三選一（三關，每關由執行環境隨機抽 1 題，20 題分成 7、7、6）
// 題目 { code, img, size, shape, shapeClip, layers, options, answer }：
//   原圖 3-2(N).png 左邊是形體、右邊是拆開的各層；shape / layers 是兩塊的範圍 [x, y, 寬, 高]，
//   平時只顯示形體，按「看分層提示」才展開分層圖（原檔不改）
//   三個選項每次洗牌，依數值判分
export default {
  name: "MA41A5",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      order: [],
      picked: null,
      wrong: false,
      answered: false,
      feedback: "",
      showHint: false,
      drag: null,
    };
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content ||
        "一個小正方體是 1 立方公分，下面形體的體積是多少立方公分？"
      );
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
        this.order = shuffle(this.gameData.options);
        this.picked = null;
        this.wrong = false;
        this.answered = false;
        this.feedback = "";
        this.showHint = false;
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
      return getGameAssets("MA41A5", file);
    },
    // 只畫出裁切範圍內的部分（preserveAspectRatio 留下的空白不會露出旁邊的箭頭）
    clipId(part) {
      return `ma41a5-${part}-${this.gameData.code}`;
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
      if (hit && this.$el.contains(hit)) this.choose(Number(hit.dataset.opt));
    },
    stopListen() {
      window.removeEventListener("pointermove", this.moveDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.endDrag);
    },
    checkAnswer() {
      if (this.answered) return;
      if (this.picked === null) {
        this.feedback = "先選一個答案喔！";
        return;
      }
      const q = this.gameData;
      const isCorrect = this.picked === q.answer;
      this.$emit("add-record", [
        `${q.code}. 體積是多少立方公分？選項 ${this.order.join("、")}（${q.answer}）`,
        `${this.picked} 立方公分${this.showHint ? "（有看分層提示）" : ""}`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = `答對了！共有 ${q.answer} 個小正方體，體積是 ${q.answer} 立方公分。`;
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrong = true;
        this.feedback = "再數一次，可以按「看分層提示」一層一層數喔！";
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
  flex: 1.6;
  min-width: 0;
  min-height: 0;
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.8rem 0.8rem 3.6rem;
  background-color: #ffffff;
  border: 5px solid #ffe082;
  border-radius: 22px;

  &__svg {
    flex: 1;
    min-width: 0;
    height: 100%;
  }

  &__arrow {
    flex: none;
    font-size: 2rem;
    color: #fb8c00;
  }
}

.hint-btn {
  position: absolute;
  left: 50%;
  bottom: 0.6rem;
  transform: translateX(-50%);
  min-height: 2.6rem;
  padding: 0 1.2rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #5d4037;
  background-color: #fff3e0;
  border: 3px solid #ffb74d;
  border-radius: 999px;
  touch-action: manipulation;

  &--on {
    color: #ffffff;
    background-color: #fb8c00;
    border-color: #ef6c00;
  }
}

.side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.8rem 1rem;
  background-color: #ffffff;
  border-radius: 22px;
}

.unit {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.3rem 0.6rem;
  font-size: 1.25rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #fff8e1;
  border-radius: 14px;

  // 小正方體示意（與題圖同色）
  &__cube {
    width: 2rem;
    height: 2rem;
    background: linear-gradient(135deg, #f3ecd0 0 30%, #e6d99c 30% 100%);
    border: 2px solid #8d7b3a;
    box-shadow: 5px -5px 0 -2px #c9b664;
  }
}

.ask {
  margin: 0;
  font-size: 1.5rem;
  font-weight: $font-bold;
  color: #e65100;
}

.opts {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.opt {
  position: relative;
  min-height: 3.6rem;
  display: flex;
  align-items: center;
  padding: 0 1.2rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #263238;
  background-color: #fffde7;
  border: 4px solid #ffcc80;
  border-radius: 16px;
  touch-action: manipulation;

  &__badge {
    margin-left: auto;
    width: 2.4rem;
    height: 2.4rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.4rem;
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
  width: 3.4rem;
  height: 3.4rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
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
  font-size: 1.1rem;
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
  .outer-container .title p {
    font-size: 1.35rem;
  }

  .game-area {
    gap: 0.6rem;
  }

  .pic {
    flex: 1.3;
    padding: 0.5rem 0.5rem 3.4rem;
  }

  .side {
    padding: 0.6rem 0.7rem;
  }

  .ask {
    font-size: 1.25rem;
  }

  .opt {
    min-height: 3.2rem;
    font-size: 1.4rem;
  }

  .hint,
  .feedback {
    font-size: 0.95rem;
  }
}
</style>
