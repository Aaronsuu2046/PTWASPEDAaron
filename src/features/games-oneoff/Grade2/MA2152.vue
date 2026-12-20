<template>
  <MA2019
    :game-data="gameData"
    :game-id="gameId"
    :game-config="gameConfig"
    :intro-text="introText"
    @play-effect="$emit('play-effect', $event)"
    @next-question="$emit('next-question')"
    @add-record="$emit('add-record', $event)"
  />
</template>

<script>
import MA2019 from "./MA2019.vue";

// 0 與 1 乘法狂飆賽－雙車道選答：沿用 MA2019 的賽車（無障礙物、停在起點、按上／下才出發）
// 題目上方顯示乘法算式，上、下車道終點各一個數字（RacingCar 出題時會打散上下順序）；
// 答對進下一關，答錯回起點並換同一關的另一題
export default {
  name: "MA2152",
  components: { MA2019 },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
};
</script>
