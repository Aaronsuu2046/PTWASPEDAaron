<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="hint">
        點右邊的答案卡，再點左邊的空格（也可以直接拖過去）；點已放好的空格可以拿回來
      </p>
      <div class="board">
        <SlotPairs
          ref="match"
          :left="gameData.left"
          :right="gameData.right"
          @change="feedback = ''"
        />
      </div>
      <p v-if="feedback" class="feedback">{{ feedback }}</p>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import SlotPairs from "./games/Geometry/SlotPairs.vue";

// 認識各類四邊形及其性質：圖形配名稱、圖形配性質、性質配名稱，每組 3 個配對
const SHAPE_NAMES = {
  square: "正方形",
  rectangle: "長方形",
  rhombus: "菱形",
  parallelogram: "平行四邊形",
  trapezoid: "梯形",
};

// 依審查意見改為配對題（比照 MA3181）：把答案卡放進題目旁的空格，不是連連看
export default {
  name: "MA4125",
  components: { SlotPairs },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return { feedback: "", answered: false };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "將正確的四邊形敘述或圖片配對";
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    describe(item) {
      return item.kind === "shape"
        ? `${SHAPE_NAMES[item.shape] || item.shape}圖`
        : item.text;
    },
    checkAnswer() {
      if (this.answered) return;
      const { left, right, answer } = this.gameData;
      const result = this.$refs.match.check(answer);
      const isCorrect = result.complete && result.wrong.length === 0;
      if (!result.complete)
        this.feedback = "還有空格沒放，每個空格都要放一張答案卡喔！";
      else if (!isCorrect)
        this.feedback = "紅色的空格放錯了，點一下拿回來再放放看！";
      const text = (pairs) =>
        left
          .map((l) => {
            const r = right.find((x) => x.id === pairs[l.id]);
            return `${this.describe(l)}→${r ? this.describe(r) : "未放"}`;
          })
          .join("；");
      this.$emit("add-record", [
        text(answer),
        text(result.pairs),
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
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
  gap: 0.6rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small;
}

.hint {
  margin: 0;
  font-size: 1.15rem;
  color: #6d4c41;
}

.board {
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 50rem;
}

.feedback {
  margin: 0;
  font-size: 1.3rem;
  font-weight: $font-bold;
  color: #c62828;
}
</style>
