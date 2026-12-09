<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>

      <div class="play">
        <div class="stage">
          <svg class="scene" viewBox="40 -12 620 446">
            <rect
              x="50"
              y="427"
              width="600"
              height="10"
              rx="5"
              fill="#d7ccc8"
            />
            <BalanceScale :x="350" :y="SCALE_Y" :tilt="tilt">
              <template #L>
                <WeighItem
                  :kind="gameData.item"
                  :scale="itemScale"
                  data-left-item
                />
              </template>
              <template #R>
                <rect
                  v-for="(b, i) in blockCells"
                  :key="i"
                  :x="b.x"
                  :y="b.y"
                  :width="BLOCK"
                  :height="BLOCK"
                  rx="3"
                  :fill="gameData.color"
                  stroke="#000000"
                  stroke-width="2"
                  data-block
                />
              </template>
            </BalanceScale>
          </svg>
        </div>

        <!-- 增減方塊 -->
        <div class="controls" data-pad-avoid>
          <p class="count">
            右盤
            <span class="count__num" data-count>{{ count }}</span>
            個
          </p>
          <button
            type="button"
            class="step step--add"
            data-step="1"
            :disabled="answered"
            @click="change(1)"
          >
            ＋1
          </button>
          <button
            type="button"
            class="step step--sub"
            data-step="-1"
            :disabled="answered"
            @click="change(-1)"
          >
            −1
          </button>
        </div>
      </div>

      <!-- 作答：{物品}跟 □ 個方塊一樣重 -->
      <div class="answer">
        <span>{{ itemName }}跟</span>
        <button
          type="button"
          class="box"
          :class="{
            'box--active': padOpen && !answered,
            'box--wrong': wrong,
            'box--correct': answered,
          }"
          data-pad-field
          aria-label="幾個方塊"
          @click="openPad"
        >
          {{ value }}
        </button>
        <span>個方塊一樣重</span>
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

      <FieldPad
        :field="padOpen && !answered ? padEl : null"
        @press="press"
        @close="closePad"
      />
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import FieldPad from "../Grade4/games/Common/FieldPad.vue";
import BalanceScale from "./components/BalanceScale.vue";
import WeighItem from "./components/WeighItem.vue";
import { weighItem, fitScale } from "./lib/weighItems.js";

const SCALE_Y = 215;
const BLOCK = 26;
const PER_ROW = 5;
const MAX_BLOCKS = 25;
const MAX_LENGTH = 2;

// 秤一秤，與多少方塊一樣重？
// 題目 { code, item, color, answer }
// 左盤固定放物品，右盤的方塊從 0 個開始，按 +1／−1 增減（0～25 個）；
// 方塊比答案少時左盤低、一樣多時兩盤一樣高、比較多時右盤低。
// 秤只是輔助，送出時只判「□」裡的數字
export default {
  name: "MA2086",
  components: { FieldPad, BalanceScale, WeighItem },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      SCALE_Y,
      BLOCK,
      count: 0,
      value: "",
      padOpen: false,
      padEl: null,
      wrong: false,
      answered: false,
      feedback: "",
      feedbackInfo: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "秤秤看，物品和幾個積木一樣重";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    itemName() {
      return weighItem(this.gameData.item).name;
    },
    itemScale() {
      return fitScale(this.gameData.item, 180, 135);
    },
    tilt() {
      return Math.sign(this.count - this.gameData.answer);
    },
    // 方塊由下往上、每排 5 個疊在盤面中央
    blockCells() {
      return Array.from({ length: this.count }, (_, i) => {
        const row = Math.floor(i / PER_ROW);
        const col = i % PER_ROW;
        return {
          x: (col - PER_ROW / 2) * BLOCK,
          y: -(row + 1) * BLOCK,
        };
      });
    },
  },
  watch: {
    gameData() {
      this.reset();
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
      this.count = 0;
      this.value = "";
      this.closePad();
      this.wrong = false;
      this.answered = false;
      this.feedback = "";
      this.feedbackInfo = false;
    },
    change(d) {
      if (this.answered) return;
      const next = this.count + d;
      if (next < 0) {
        this.feedbackInfo = true;
        this.feedback = "右盤已經沒有方塊了喔！";
        return;
      }
      if (next > MAX_BLOCKS) {
        this.feedbackInfo = true;
        this.feedback = `右盤最多放 ${MAX_BLOCKS} 個方塊喔！`;
        return;
      }
      this.count = next;
      if (this.feedbackInfo) this.feedback = "";
    },
    openPad(event) {
      if (this.answered) return;
      this.padOpen = true;
      this.padEl = event.currentTarget;
    },
    closePad() {
      this.padOpen = false;
      this.padEl = null;
    },
    press(key) {
      if (this.answered) return;
      let next = this.value;
      if (key === "clear") next = "";
      else if (key === "←") next = next.slice(0, -1);
      else if (/^\d$/.test(key) && next.length < MAX_LENGTH)
        next = next === "0" ? key : next + key;
      this.value = next;
      this.wrong = false;
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      const { code, answer } = this.gameData;
      if (this.value === "") {
        this.wrong = true;
        this.feedbackInfo = false;
        this.feedback = "先點□，填上幾個方塊喔！";
        return;
      }
      const isCorrect = Number(this.value) === answer;
      this.$emit("add-record", [
        `${code} ${this.itemName}跟□個方塊一樣重（正解 ${answer} 個）`,
        `${this.value} 個（秤上放了 ${this.count} 個）`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.wrong = false;
        this.feedback = `答對了！${this.itemName}跟 ${answer} 個方塊一樣重。`;
        this.closePad();
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrong = true;
        this.feedbackInfo = false;
        this.feedback =
          "不對喔，按 +1、−1 調整方塊，秤子兩端一樣高時再數數看。";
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
}

.scene {
  height: 100%;
  max-width: 100%;
  user-select: none;
}

.controls {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 0.8rem;
}

.count {
  margin: 0;
  font-size: 1.4rem;
  font-weight: $font-bold;
  color: #3e2723;

  &__num {
    display: inline-block;
    min-width: 2.2ch;
    font-size: 2rem;
    color: #0d47a1;
    text-align: center;
  }
}

.step {
  width: 8rem;
  height: 4.2rem;
  font-size: 2rem;
  font-weight: $font-bold;
  border-radius: 20px;
  border: 4px solid;
  touch-action: manipulation;

  &--add {
    color: #1b5e20;
    background-color: #e8f5e9;
    border-color: #66bb6a;
  }

  &--sub {
    color: #b71c1c;
    background-color: #ffebee;
    border-color: #ef9a9a;
  }

  &:active:not(:disabled) {
    transform: scale(0.95);
  }
}

.answer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.2rem 1.2rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #3e2723;
  background-color: #ffffff;
  border-radius: 14px;
}

.box {
  width: 4.2rem;
  height: 3rem;
  font-size: 1.8rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #fffde7;
  border: 4px solid #ffcc80;
  border-radius: 12px;
  touch-action: manipulation;

  &--active {
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px rgba(30, 136, 229, 0.25);
  }

  &--wrong {
    border-color: #e53935;
    background-color: #ffebee;
  }

  &--correct {
    border-color: #43a047;
    background-color: #e8f5e9;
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
