<template>
  <VerticalCalc3
    :game-data="gameData"
    :game-config="gameConfig"
    :intro-text="introText"
    @play-effect="$emit('play-effect', $event)"
    @add-record="$emit('add-record', $event)"
    @next-question="$emit('next-question')"
  />
</template>

<script>
import VerticalCalc3 from "./games/VerticalCalc3.vue";

// 三位數加法－算式轉向大挑戰：把橫式的每個數字與「＋」拖到直式並對齊，再由個位算起
export default {
  name: "MA2121",
  components: { VerticalCalc3 },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
};
</script>
