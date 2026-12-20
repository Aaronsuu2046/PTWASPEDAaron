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

// 複合圖形的面積：依腳本分三列「正方形面積／長方形面積／鋪色部分面積」
// 遞等式空格依腳本紅字挖空（運算符號與固定的倍數直接給），答錯只標出錯的格子；計算紙有九九表
export default {
  name: "MA4144",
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
