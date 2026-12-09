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

// 估算小精靈－迷宮選答（共用 MultiplyMaze 迷宮選答版型的文字題模式；題庫在 MA2123.json）
export default {
  name: "MA2123",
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
