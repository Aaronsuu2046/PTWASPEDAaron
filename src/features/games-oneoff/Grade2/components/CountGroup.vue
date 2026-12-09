<template>
  <!-- 乘法表的一組圖案：每組固定數量，畫得清楚、可以一個一個數 -->
  <svg class="count-group" viewBox="0 0 100 100" role="img" :aria-label="label">
    <!-- 2 顆櫻桃 -->
    <template v-if="kind === 'cherries'">
      <path
        d="M50 14 Q40 36 30 62 M50 14 Q60 36 70 62"
        stroke="#558b2f"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
      <path d="M50 14 q14 -8 24 2 q-12 6 -24 -2 z" fill="#7cb342" />
      <circle cx="30" cy="70" r="17" fill="#d32f2f" />
      <circle cx="70" cy="70" r="17" fill="#d32f2f" />
      <circle cx="24" cy="64" r="5" fill="#ff8a80" />
      <circle cx="64" cy="64" r="5" fill="#ff8a80" />
    </template>

    <!-- 1 朵花、5 片花瓣 -->
    <template v-else-if="kind === 'flower'">
      <ellipse
        v-for="i in 5"
        :key="i"
        cx="50"
        cy="27"
        rx="13"
        ry="21"
        fill="#f48fb1"
        stroke="#d81b60"
        stroke-width="2"
        :transform="`rotate(${(i - 1) * 72} 50 50)`"
      />
      <circle
        cx="50"
        cy="50"
        r="12"
        fill="#fdd835"
        stroke="#f9a825"
        stroke-width="2"
      />
    </template>

    <!-- 1 株、4 片葉子 -->
    <template v-else-if="kind === 'clover'">
      <path
        d="M50 52 Q52 76 44 96"
        stroke="#33691e"
        stroke-width="4"
        fill="none"
        stroke-linecap="round"
      />
      <path
        v-for="i in 4"
        :key="i"
        d="M50 48 C30 40 26 14 42 12 C48 11 50 18 50 22 C50 18 52 11 58 12 C74 14 70 40 50 48 Z"
        fill="#43a047"
        stroke="#1b5e20"
        stroke-width="2"
        :transform="`rotate(${(i - 1) * 90 + 45} 50 48) translate(0 2)`"
      />
      <circle cx="50" cy="48" r="4" fill="#1b5e20" />
    </template>

    <!-- 8 瓶牛奶：兩排各 4 瓶 -->
    <template v-else-if="kind === 'milk'">
      <!-- 8 盒牛奶：兩排各 4 盒，屋頂形紙盒 -->
      <rect x="2" y="4" width="96" height="92" rx="8" fill="#e3f2fd" />
      <g v-for="(p, i) in milkSpots" :key="i">
        <path
          :d="`M${p.x - 10} ${p.y - 9} L${p.x - 5} ${p.y - 18} L${p.x + 5} ${p.y - 18} L${p.x + 10} ${p.y - 9} Z`"
          fill="#bbdefb"
          stroke="#1e88e5"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <rect
          :x="p.x - 10"
          :y="p.y - 9"
          width="20"
          height="26"
          rx="1.5"
          fill="#ffffff"
          stroke="#1e88e5"
          stroke-width="1.5"
        />
        <rect :x="p.x - 10" :y="p.y + 3" width="20" height="7" fill="#42a5f5" />
      </g>
    </template>

    <!-- 1 串 3 顆丸子：竹籤直立，丸子上下排開 -->
    <template v-else-if="kind === 'meatballs'">
      <rect x="47" y="4" width="6" height="94" rx="3" fill="#d7a86e" />
      <g v-for="cy in [22, 50, 78]" :key="cy">
        <circle
          cx="50"
          :cy="cy"
          r="14"
          fill="#a1592a"
          stroke="#5d2f12"
          stroke-width="2"
        />
        <circle :cx="45" :cy="cy - 5" r="4" fill="#d9925b" />
      </g>
    </template>

    <!-- 1 盒 6 顆章魚燒：船形紙盒，兩排各 3 顆 -->
    <template v-else-if="kind === 'takoyaki'">
      <path
        d="M4 30 L96 30 L86 92 L14 92 Z"
        fill="#ffe0b2"
        stroke="#bf8040"
        stroke-width="2.5"
        stroke-linejoin="round"
      />
      <g v-for="(p, i) in takoyakiSpots" :key="i">
        <circle
          :cx="p.x"
          :cy="p.y"
          r="12.5"
          fill="#d9963f"
          stroke="#7a4a14"
          stroke-width="1.5"
        />
        <path
          :d="`M${p.x - 11} ${p.y - 2} Q${p.x} ${p.y - 16} ${p.x + 11} ${p.y - 2} Q${p.x} ${p.y - 7} ${p.x - 11} ${p.y - 2} Z`"
          fill="#5d3317"
        />
        <path
          :d="`M${p.x - 7} ${p.y - 7} l3 3 l3 -3 l3 3 l3 -3`"
          stroke="#ffffff"
          stroke-width="1.6"
          fill="none"
          stroke-linecap="round"
        />
      </g>
    </template>

    <!-- 1 片 9 塊巧克力：3 × 3 方格 -->
    <template v-else-if="kind === 'chocolates'">
      <rect x="3" y="3" width="94" height="94" rx="6" fill="#4e2a1e" />
      <g v-for="(p, i) in chocolateSpots" :key="i">
        <rect
          :x="p.x"
          :y="p.y"
          width="26"
          height="26"
          rx="3"
          fill="#7b4a35"
          stroke="#2e170f"
          stroke-width="1.5"
        />
        <rect
          :x="p.x + 4"
          :y="p.y + 4"
          width="18"
          height="18"
          rx="2"
          fill="#9c6449"
        />
      </g>
    </template>

    <!-- 1 盤 7 顆橘子：上排 4 顆、下排 3 顆 -->
    <template v-else-if="kind === 'tangerines'">
      <g v-for="(p, i) in tangerineSpots" :key="i">
        <circle
          :cx="p.x"
          :cy="p.y"
          r="11.5"
          fill="#fb8c00"
          stroke="#c25e00"
          stroke-width="1.5"
        />
        <ellipse
          :cx="p.x + 3"
          :cy="p.y - 12"
          rx="4.5"
          ry="2.2"
          fill="#43a047"
          :transform="`rotate(-25 ${p.x + 3} ${p.y - 12})`"
        />
        <circle :cx="p.x - 4" :cy="p.y - 3" r="3" fill="#ffcc80" />
      </g>
    </template>
  </svg>
</template>

<script>
const LABELS = {
  cherries: "2 顆櫻桃",
  flower: "1 朵花有 5 片花瓣",
  clover: "1 株有 4 片葉子",
  milk: "8 盒牛奶",
  meatballs: "1 串有 3 顆丸子",
  takoyaki: "1 盒有 6 顆章魚燒",
  chocolates: "1 片有 9 塊巧克力",
  tangerines: "1 盤有 7 顆橘子",
};

export default {
  name: "CountGroup",
  props: {
    kind: { type: String, required: true },
  },
  computed: {
    label() {
      return LABELS[this.kind] || "一組圖案";
    },
    milkSpots() {
      const xs = [14, 38, 62, 86];
      return [28, 72].flatMap((y) => xs.map((x) => ({ x, y })));
    },
    takoyakiSpots() {
      const xs = [24, 50, 76];
      return [48, 76].flatMap((y) => xs.map((x) => ({ x, y })));
    },
    chocolateSpots() {
      const xs = [9, 37, 65];
      return xs.flatMap((y) => xs.map((x) => ({ x, y })));
    },
    tangerineSpots() {
      const top = [14, 38, 62, 86].map((x) => ({ x, y: 36 }));
      const bottom = [26, 50, 74].map((x) => ({ x, y: 72 }));
      return [...top, ...bottom];
    },
  },
};
</script>

<style scoped>
.count-group {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
