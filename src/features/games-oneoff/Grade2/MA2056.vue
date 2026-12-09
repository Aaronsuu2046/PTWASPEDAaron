<template>
  <MultiplyMaze
    :game-data="gameData"
    :game-config="gameConfig"
    :intro-text="introText"
    @play-effect="$emit('play-effect', $event)"
    @next-question="$emit('next-question')"
    @add-record="$emit('add-record', $event)"
  />
</template>

<script>
import MultiplyMaze from "./games/MultiplyMaze.vue";

// 2、4、5、8 乘法大挑戰－迷宮選答（共用 MultiplyMaze 迷宮選答版型；題庫在 MA2056.json）
export default {
  name: "MA2056",
  components: { MultiplyMaze },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
};
</script>
