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

// 長方形、正方形的面積：依腳本列式（□×□＝□，長寬可互換；關卡 3「先算邊長／再算面積」放在算式前面）
// 遞等式空格依腳本紅字挖空（運算符號與固定的倍數直接給），答錯只標出錯的格子；計算紙有九九表
export default {
  name: "MA4142",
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
