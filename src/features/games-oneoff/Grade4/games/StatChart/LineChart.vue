<template>
  <!-- 折線圖：類別在橫軸，數量往上；yMin 大於 0 時在縱軸底部畫波浪線表示省略 -->
  <svg class="line-chart" :viewBox="`0 0 ${W} ${H}`" :data-y-min="yMin">
    <g class="grid" pointer-events="none">
      <template v-for="k in cells + 1" :key="k">
        <line
          :x1="PL"
          :y1="ypos(yMin + (k - 1) * step)"
          :x2="PR"
          :y2="ypos(yMin + (k - 1) * step)"
          :stroke="(k - 1) % labelEvery === 0 ? '#90a4ae' : '#e6e6e6'"
          stroke-width="1.5"
        />
        <text
          v-if="(k - 1) % labelEvery === 0"
          :x="PL - 12"
          :y="ypos(yMin + (k - 1) * step) + 6"
          class="tick"
        >
          {{ yMin + (k - 1) * step }}
        </text>
      </template>
      <!-- 直的格線 -->
      <line
        v-for="(l, i) in labels"
        :key="`v${i}`"
        :x1="xpos(i)"
        :y1="PT"
        :x2="xpos(i)"
        :y2="PB"
        stroke="#eeeeee"
        stroke-width="1.5"
      />
    </g>

    <!-- 軸線；有省略時，縱軸底部改成波浪線 -->
    <g pointer-events="none">
      <line
        :x1="PL"
        :y1="PT"
        :x2="PL"
        :y2="broken ? PB - 34 : PB"
        stroke="#263238"
        stroke-width="3"
      />
      <path
        v-if="broken"
        :d="`M${PL} ${PB - 34} L${PL} ${PB - 28} l-9 5 l18 6 l-18 6 l9 5 L${PL} ${PB}`"
        fill="none"
        stroke="#263238"
        stroke-width="3"
        stroke-linejoin="round"
        data-axis-break
      />
      <text v-if="broken" :x="PL - 12" :y="PB + 6" class="tick">0</text>
      <line
        :x1="PL"
        :y1="PB"
        :x2="PR"
        :y2="PB"
        stroke="#263238"
        stroke-width="3"
      />
    </g>

    <!-- 折線與點 -->
    <polyline
      :points="values.map((v, i) => `${xpos(i)},${ypos(v)}`).join(' ')"
      fill="none"
      :stroke="color"
      stroke-width="4"
      stroke-linejoin="round"
      pointer-events="none"
    />
    <circle
      v-for="(v, i) in values"
      :key="`p${i}`"
      :cx="xpos(i)"
      :cy="ypos(v)"
      r="6"
      :fill="color"
      stroke="#ffffff"
      stroke-width="2"
      :data-point="i"
      :data-value="v"
    />
    <!-- 選填第二條線（例如最低溫） -->
    <template v-if="values2">
      <polyline
        :points="values2.map((v, i) => `${xpos(i)},${ypos(v)}`).join(' ')"
        fill="none"
        :stroke="color2"
        stroke-width="4"
        stroke-linejoin="round"
        pointer-events="none"
      />
      <circle
        v-for="(v, i) in values2"
        :key="`q${i}`"
        :cx="xpos(i)"
        :cy="ypos(v)"
        r="6"
        :fill="color2"
        stroke="#ffffff"
        stroke-width="2"
        :data-point2="i"
        :data-value="v"
      />
    </template>
    <!-- 選填：在點旁邊標數值 -->
    <template v-if="showValues">
      <text
        v-for="(v, i) in values"
        :key="`tv${i}`"
        :x="xpos(i)"
        :y="ypos(v) - 11"
        class="val"
        :fill="color"
      >
        {{ v }}
      </text>
      <template v-if="values2">
        <text
          v-for="(v, i) in values2"
          :key="`tw${i}`"
          :x="xpos(i)"
          :y="ypos(v) + 26"
          class="val"
          :fill="color2"
        >
          {{ v }}
        </text>
      </template>
    </template>
    <!-- 選填圖例 -->
    <g v-if="legend.length">
      <g v-for="(name, j) in legend" :key="`lg${j}`">
        <line
          :x1="PR - 170 + j * 90"
          y1="10"
          :x2="PR - 146 + j * 90"
          y2="10"
          :stroke="j ? color2 : color"
          stroke-width="4"
        />
        <text :x="PR - 140 + j * 90" y="16" class="legend">{{ name }}</text>
      </g>
    </g>
    <text
      v-for="(l, i) in labels"
      :key="`l${i}`"
      :x="xpos(i)"
      :y="PB + 26"
      class="cat"
      :class="{ 'cat--dense': labels.length > 8 }"
    >
      {{ l }}
    </text>
  </svg>
</template>

<script>
const W = 620;
const H = 380;
const PL = 70;
const PR = W - 30;
const PT = 18;
const PB = H - 46;

// 統計圖共用的折線圖（MA40A4、MA40A5）
// labels：橫軸各點的名稱；values：各點數量；yMin～yMax 是縱軸範圍，step 是每一小格的量，
// labelEvery 是每幾格標一次刻度；yMin 大於 0 時縱軸底部畫波浪線（省略 0～yMin）
export default {
  name: "LineChart",
  props: {
    labels: { type: Array, required: true },
    values: { type: Array, required: true },
    yMin: { type: Number, default: 0 },
    yMax: { type: Number, required: true },
    step: { type: Number, default: 1 },
    labelEvery: { type: Number, default: 5 },
    color: { type: String, default: "#e53935" },
    // 選填：第二條線的數值與顏色、點旁標數值、圖例名稱（不給時和原本一樣只有一條線）
    values2: { type: Array, default: null },
    color2: { type: String, default: "#1e88e5" },
    showValues: { type: Boolean, default: false },
    legend: { type: Array, default: () => [] },
  },
  data() {
    return { W, H, PL, PR, PT, PB };
  },
  computed: {
    broken() {
      return this.yMin > 0;
    },
    cells() {
      return Math.round((this.yMax - this.yMin) / this.step);
    },
    // 有省略時留一段給波浪線
    bottom() {
      return this.broken ? PB - 40 : PB;
    },
  },
  methods: {
    xpos(i) {
      const n = this.labels.length;
      return PL + ((PR - PL) * (i + 0.5)) / n;
    },
    ypos(v) {
      return (
        this.bottom -
        ((v - this.yMin) / (this.yMax - this.yMin)) * (this.bottom - PT)
      );
    },
  },
};
</script>

<style scoped>
.line-chart {
  width: 100%;
  height: 100%;
}

.tick {
  font-size: 18px;
  font-weight: 700;
  fill: #455a64;
  text-anchor: end;
}

.cat {
  font-size: 19px;
  font-weight: 700;
  fill: #263238;
  text-anchor: middle;
}

.val {
  font-size: 17px;
  font-weight: 700;
  text-anchor: middle;
}

.legend {
  font-size: 16px;
  font-weight: 700;
  fill: #263238;
}

.cat--dense {
  font-size: 15px;
}
</style>
