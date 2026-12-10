<template>
  <!-- 橫式堆疊長條圖：類別由上到下，每根長條依序疊上各組（例如男、女） -->
  <svg class="stack-chart" :viewBox="`0 0 ${W} ${H}`">
    <g class="grid" pointer-events="none">
      <template v-for="k in cells + 1" :key="k">
        <line
          :x1="xpos((k - 1) * step)"
          :y1="PT"
          :x2="xpos((k - 1) * step)"
          :y2="PB"
          :stroke="(k - 1) % labelEvery === 0 ? '#90a4ae' : '#cfd8dc'"
          stroke-width="1.5"
        />
        <text
          v-if="(k - 1) % labelEvery === 0"
          :x="xpos((k - 1) * step)"
          :y="PB + 22"
          class="tick"
        >
          {{ (k - 1) * step }}
        </text>
      </template>
    </g>
    <g v-for="(cat, i) in categories" :key="cat">
      <template v-for="(s, j) in series" :key="s.name">
        <rect
          :x="xpos(start(i, j))"
          :y="PT + slot * i + slot * 0.2"
          :width="xpos(start(i, j) + s.values[i]) - xpos(start(i, j))"
          :height="slot * 0.6"
          :fill="s.color"
          stroke="#37474f"
          stroke-width="1.5"
          :data-stack="`${i}-${j}`"
          :data-value="s.values[i]"
        />
        <!-- 每一段中間標人數，方便讀奇數格 -->
        <text
          v-if="s.values[i] > 0"
          :x="(xpos(start(i, j)) + xpos(start(i, j) + s.values[i])) / 2"
          :y="PT + slot * (i + 0.5) + 6"
          class="seg-val"
          pointer-events="none"
        >
          {{ s.values[i] }}
        </text>
      </template>
      <rect
        :x="12"
        :y="PT + slot * (i + 0.5) - 10"
        width="20"
        height="20"
        rx="4"
        :fill="swatches[i] || '#ffffff'"
        stroke="#37474f"
      />
      <text :x="PL - 10" :y="PT + slot * (i + 0.5) + 7" class="cat">
        {{ cat }}
      </text>
    </g>
    <line
      :x1="PL"
      :y1="PT"
      :x2="PL"
      :y2="PB"
      stroke="#263238"
      stroke-width="3"
    />
    <line
      :x1="PL"
      :y1="PB"
      :x2="PR"
      :y2="PB"
      stroke="#263238"
      stroke-width="3"
    />
    <g v-for="(s, j) in series" :key="`lg${j}`">
      <rect
        :x="PR - 150 + j * 76"
        y="2"
        width="18"
        height="18"
        :fill="s.color"
        stroke="#37474f"
      />
      <text :x="PR - 126 + j * 76" y="17" class="legend">{{ s.name }}</text>
    </g>
  </svg>
</template>

<script>
const W = 620;
const H = 380;
const PL = 86;
const PR = W - 24;
const PT = 30;
const PB = H - 40;

// 統計圖共用的橫式堆疊長條圖（MA40A5）
// categories 由上到下；series：[{ name, color, values }] 依序從左往右疊；swatches 是類別旁的色塊
export default {
  name: "StackBarChart",
  props: {
    categories: { type: Array, required: true },
    series: { type: Array, required: true },
    max: { type: Number, required: true },
    step: { type: Number, default: 1 },
    labelEvery: { type: Number, default: 2 },
    swatches: { type: Array, default: () => [] },
  },
  data() {
    return { W, H, PL, PR, PT, PB };
  },
  computed: {
    cells() {
      return Math.round(this.max / this.step);
    },
    slot() {
      return (PB - PT) / this.categories.length;
    },
  },
  methods: {
    xpos(v) {
      return PL + (v / this.max) * (PR - PL);
    },
    // 第 j 組在第 i 根長條的起點
    start(i, j) {
      return this.series.slice(0, j).reduce((s, x) => s + x.values[i], 0);
    },
  },
};
</script>

<style scoped>
.stack-chart {
  width: 100%;
  height: 100%;
}

.tick {
  font-size: 17px;
  font-weight: 700;
  fill: #455a64;
  text-anchor: middle;
}

.cat {
  font-size: 19px;
  font-weight: 700;
  fill: #263238;
  text-anchor: end;
}

.seg-val {
  font-size: 18px;
  font-weight: 700;
  text-anchor: middle;
  fill: #ffffff;
  paint-order: stroke;
  stroke: #263238;
  stroke-width: 3px;
}

.legend {
  font-size: 16px;
  font-weight: 700;
  fill: #263238;
}
</style>
