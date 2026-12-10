<template>
  <!-- 分組長條圖：每個類別並排多根長條（例如男、女），柱頂標數字；縱軸刻度不必整除柱高 -->
  <svg class="group-chart" :viewBox="`0 0 ${W} ${H}`">
    <g class="grid" pointer-events="none">
      <template v-for="k in cells + 1" :key="k">
        <line
          :x1="PL"
          :y1="ypos((k - 1) * step)"
          :x2="PR"
          :y2="ypos((k - 1) * step)"
          :stroke="(k - 1) % labelEvery === 0 ? '#90a4ae' : '#e6e6e6'"
          stroke-width="1.5"
        />
        <text
          v-if="(k - 1) % labelEvery === 0"
          :x="PL - 10"
          :y="ypos((k - 1) * step) + 6"
          class="tick"
        >
          {{ (k - 1) * step }}
        </text>
      </template>
    </g>
    <g v-for="(cat, i) in categories" :key="cat">
      <template v-for="(s, j) in series" :key="s.name">
        <rect
          :x="barX(i, j)"
          :y="ypos(s.values[i])"
          :width="barW"
          :height="PB - ypos(s.values[i])"
          :fill="s.color"
          stroke="#37474f"
          stroke-width="1"
          :data-bar="`${i}-${j}`"
          :data-value="s.values[i]"
        />
        <text :x="barX(i, j) + barW / 2" :y="ypos(s.values[i]) - 5" class="val">
          {{ s.values[i] }}
        </text>
      </template>
      <text :x="PL + slot * (i + 0.5)" :y="PB + 24" class="cat">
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
    <!-- 圖例 -->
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
const PL = 66;
const PR = W - 20;
const PT = 30;
const PB = H - 44;

// 統計圖共用的分組長條圖（MA40A5）
// series：[{ name, color, values }]；max 是縱軸最大值、step 是每小格的量、labelEvery 是每幾格標刻度
export default {
  name: "GroupBarChart",
  props: {
    categories: { type: Array, required: true },
    series: { type: Array, required: true },
    max: { type: Number, required: true },
    step: { type: Number, default: 5 },
    labelEvery: { type: Number, default: 4 },
  },
  data() {
    return { W, H, PL, PR, PT, PB };
  },
  computed: {
    cells() {
      return Math.round(this.max / this.step);
    },
    slot() {
      return (PR - PL) / this.categories.length;
    },
    barW() {
      return (this.slot * 0.76) / this.series.length;
    },
  },
  methods: {
    ypos(v) {
      return PB - (v / this.max) * (PB - PT);
    },
    barX(i, j) {
      return PL + this.slot * i + this.slot * 0.12 + j * this.barW;
    },
  },
};
</script>

<style scoped>
.group-chart {
  width: 100%;
  height: 100%;
}

.tick {
  font-size: 17px;
  font-weight: 700;
  fill: #455a64;
  text-anchor: end;
}

.val {
  font-size: 13px;
  font-weight: 700;
  fill: #263238;
  text-anchor: middle;
}

.cat {
  font-size: 18px;
  font-weight: 700;
  fill: #263238;
  text-anchor: middle;
}

.legend {
  font-size: 16px;
  font-weight: 700;
  fill: #263238;
}
</style>
