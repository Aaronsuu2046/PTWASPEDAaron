<template>
  <ChainExpressionQuestion
    :game-data="gameData"
    :game-config="gameConfig"
    :intro-text="introText"
    question-as-title
    @play-effect="$emit('play-effect', $event)"
    @add-record="$emit('add-record', $event)"
    @next-question="$emit('next-question')"
  />
</template>

<script>
import ChainExpressionQuestion from "./games/Mixed/ChainExpressionQuestion.vue";

// 長方形、正方形的周長：依腳本列式（長方形 (□＋□)×2＝□×2＝□、正方形 □×4＝□），題目放最上面、圖在算式右邊
// 遞等式空格依腳本紅字挖空（運算符號與固定的倍數直接給），答錯只標出錯的格子；計算紙有九九表
export default {
  name: "MA4141",
  components: { ChainExpressionQuestion },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
};
</script>
