<template>
  <WordProblemQuestion
    :game-data="gameData"
    :intro-text="introText"
    question-as-title
    hide-reveal-text
    @play-effect="$emit('play-effect', $event)"
    @add-record="$emit('add-record', $event)"
    @next-question="$emit('next-question')"
  />
</template>

<script>
import WordProblemQuestion from "./games/WordProblemQuestion/WordProblemQuestion.vue";

// 複合圖形的面積：看圖填分解做法、答案與單位，答對後顯示分解做法
export default {
  name: "MA4144",
  components: { WordProblemQuestion },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
};
</script>
