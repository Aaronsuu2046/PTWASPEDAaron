<template>
  <!-- 一個杯子（SVG <g>）：原點在底座中央；液面高度依杯型和液量計算 -->
  <g :transform="`translate(${x} ${y})`" :data-vessel="shape">
    <!-- 杯腳 -->
    <template v-if="base > 0">
      <ellipse
        cx="0"
        cy="-3"
        :rx="rim * 0.85"
        ry="6"
        class="glass glass--foot"
      />
      <rect
        x="-3.5"
        :y="-base"
        width="7"
        :height="base - 4"
        class="glass glass--stem"
      />
    </template>

    <!-- 液體 -->
    <polygon v-if="liquid" :points="liquid" :fill="color" data-liquid />
    <line
      v-if="liquid"
      :x1="surface.x1 + 2"
      :x2="surface.x2 - 2"
      :y1="surface.y"
      :y2="surface.y"
      stroke="#ffffff"
      stroke-width="2.5"
      opacity="0.7"
      :data-level="level.toFixed(1)"
    />

    <!-- 原來水位的比較線 -->
    <g v-if="guide !== null">
      <line
        :x1="guideLine.x1 - 10"
        :x2="guideLine.x2 + 10"
        :y1="guideLine.y"
        :y2="guideLine.y"
        stroke="#d32f2f"
        stroke-width="2.5"
        stroke-dasharray="7 5"
        data-guide
      />
    </g>

    <!-- 杯身（有 tint 時杯身上色，例如彩色杯子） -->
    <path
      :d="bowl + ' Z'"
      class="glass glass--body"
      :style="tint ? { fill: tint, opacity: 0.28 } : null"
    />
    <path
      :d="edge"
      class="glass glass--edge"
      :style="tint ? { stroke: tint } : null"
    />
    <!-- 把手（馬克杯） -->
    <path
      v-if="handle"
      :d="handlePath"
      fill="none"
      :stroke="tint || '#64b5f6'"
      stroke-width="7"
      stroke-linecap="round"
      data-handle
    />
  </g>
</template>

<script>
import {
  vesselOf,
  bowlPath,
  edgePath,
  levelOf,
  liquidPoints,
  surfaceAt,
  rimHalfWidth,
} from "../lib/vessels.js";

// 杯子：shape 見 lib/vessels.js；volume 為液量（圖上的面積）；
// guide：在這個液面高度（杯身內部算起）畫一條紅色虛線，比較倒入前後的水位
// tint、handle 為選填（MA2083 的彩色杯、馬克杯），不給時畫法和原本一樣
export default {
  name: "DrinkVessel",
  props: {
    shape: { type: String, required: true },
    volume: { type: Number, default: 0 },
    color: { type: String, default: "#4fc3f7" },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    guide: { type: Number, default: null },
    // 選填：杯身顏色（不給就是透明玻璃杯）
    tint: { type: String, default: null },
    // 選填：右側畫把手
    handle: { type: Boolean, default: false },
  },
  computed: {
    base() {
      return vesselOf(this.shape).base;
    },
    rim() {
      return rimHalfWidth(this.shape);
    },
    bowl() {
      return bowlPath(this.shape);
    },
    edge() {
      return edgePath(this.shape);
    },
    level() {
      return levelOf(this.shape, this.volume);
    },
    liquid() {
      return liquidPoints(this.shape, this.level);
    },
    surface() {
      return surfaceAt(this.shape, this.level);
    },
    guideLine() {
      return surfaceAt(this.shape, this.guide);
    },
    handlePath() {
      const h = vesselOf(this.shape).profile.at(-1)[0];
      const r = this.rim + 2;
      return `M${r} ${-h * 0.78} C${r + 34} ${-h * 0.8} ${r + 34} ${-h * 0.25} ${r} ${-h * 0.28}`;
    },
  },
};
</script>

<style scoped>
.glass {
  stroke: #64b5f6;
  stroke-width: 5;
  stroke-linejoin: round;
}

.glass--body {
  fill: rgba(227, 242, 253, 0.35);
  stroke: none;
}

.glass--edge {
  fill: none;
}

.glass--stem,
.glass--foot {
  fill: #bbdefb;
  stroke-width: 2.5;
}
</style>
