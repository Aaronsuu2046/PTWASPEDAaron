<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="hint">
        點左邊再點右邊就會連線，也可以從左邊拖到右邊；點已連線的左邊可以重連
      </p>
      <div class="board">
        <MatchPairs
          ref="match"
          :left="left"
          :right="right"
          @change="feedback = ''"
        />
      </div>
      <p v-if="feedback" class="feedback">{{ feedback }}</p>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import MatchPairs from "./games/Geometry/MatchPairs.vue";
import { getGameAssets } from "@/lib/get-assets.js";

const SHAPE_NAMES = {
  square: "正方形",
  rectangle: "長方形",
  rhombus: "菱形",
  parallelogram: "平行四邊形",
  trapezoid: "梯形",
};

// 分割四邊形：沿對角線剪開後兩個三角形的關係
// 依審查意見只有一關，每次從 5 組裡隨機抽 3 組（GameConfig.PickCount 可改），畫面不擠
const PICK_COUNT = 3;
export default {
  name: "MA4126",
  components: { MatchPairs },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const { left, answer } = this.gameData;
    const count = Math.min(
      this.gameConfig?.PickCount || PICK_COUNT,
      left.length
    );
    const ids = [...left.map((l) => l.id)];
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const picked = left.filter((l) => ids.slice(0, count).includes(l.id));
    return {
      picked,
      pickedAnswer: Object.fromEntries(picked.map((l) => [l.id, answer[l.id]])),
      feedback: "",
      answered: false,
    };
  },
  computed: {
    // 四邊形改用芳汶插圖（src/assets/games/MA4126/<shape>-diagonal.svg）
    left() {
      return this.picked.map((item) =>
        item.kind === "shape"
          ? {
              ...item,
              image: getGameAssets("MA4126", `${item.shape}-diagonal.svg`),
              alt: `${SHAPE_NAMES[item.shape]}和一條對角線`,
            }
          : item
      );
    },
    right() {
      const ids = Object.values(this.pickedAnswer);
      return this.gameData.right.filter((r) => ids.includes(r.id));
    },
    gameIntroText() {
      return (
        this.introText?.Content ||
        "沿著四邊形的一條對角線剪開，剪開的兩個三角形有什麼關係？"
      );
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
        ? SHAPE_NAMES[item.shape] || item.shape
        : item.text;
    },
    checkAnswer() {
      if (this.answered) return;
      const { left, right } = this;
      const answer = this.pickedAnswer;
      const result = this.$refs.match.check(answer);
      const isCorrect = result.complete && result.wrong.length === 0;
      if (!result.complete)
        this.feedback = "還有沒連到的，每一個都要連一條線喔！";
      else if (!isCorrect) this.feedback = "紅色虛線連錯了，點左邊重新連看看！";
      const text = (pairs) =>
        left
          .map((l) => {
            const r = right.find((x) => x.id === pairs[l.id]);
            return `${this.describe(l)}→${r ? this.describe(r) : "未連"}`;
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
