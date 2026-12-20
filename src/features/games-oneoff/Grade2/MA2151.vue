<template>
  <TimesTable
    :game-data="gameData"
    :game-config="gameConfig"
    :intro-text="introText"
    :icon-src="coinSrc"
    @play-effect="$emit('play-effect', $event)"
    @next-question="$emit('next-question')"
    @add-record="$emit('add-record', $event)"
  />
</template>

<script>
import { getGameAssets } from "@/lib/get-assets.js";
import TimesTable from "./games/TimesTable.vue";

// 10 的乘法－硬幣密碼鎖與乘法表（共用 TimesTable；每組是一枚 10 元硬幣，圖在 src/assets/games/MA2151/）
export default {
  name: "MA2151",
  components: { TimesTable },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  computed: {
    coinSrc() {
      return getGameAssets("MA2151", "coin10.svg");
    },
  },
};
</script>
