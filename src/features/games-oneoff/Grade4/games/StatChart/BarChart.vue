<template>
  <!-- 長條圖：直式（類別在橫軸）或橫式（類別在縱軸）；editable 時可拖曳或點格子設定柱高 -->
  <svg
    ref="svg"
    class="bar-chart"
    :viewBox="`0 0 ${W} ${H}`"
    :data-orientation="orientation"
    @pointermove="onMove"
    @pointerup="endDrag"
    @pointercancel="endDrag"
  >
    <!-- 格線與刻度 -->
    <g class="grid" pointer-events="none">
      <template v-for="k in cells + 1" :key="k">
        <line
          v-bind="gridLine(k - 1)"
          :stroke="(k - 1) % labelEvery === 0 ? '#90a4ae' : '#e0e0e0'"
          stroke-width="1.5"
        />
        <text
          v-if="(k - 1) % labelEvery === 0"
          v-bind="tickPos(k - 1)"
          class="tick"
          :class="`tick--${orientation}`"
        >
          {{ tickText(k - 1) }}
        </text>
      </template>
    </g>

    <!-- 類別區（editable 時點一下就把柱高設到那一格） -->
    <g v-for="(cat, i) in categories" :key="cat" :data-bar-slot="i">
      <rect
        v-if="editable"
        v-bind="slotRect(i)"
        fill="transparent"
        class="slot"
        @pointerdown="startDrag($event, i)"
      />
      <rect
        v-if="valueOf(i) > 0"
        v-bind="barRect(i)"
        :fill="barColor(i)"
        :stroke="wrongBars.includes(i) ? '#e53935' : '#1e3a5f'"
        :stroke-width="wrongBars.includes(i) ? 4 : 1.5"
        rx="3"
        class="bar"
        :data-bar="i"
        :data-value="valueOf(i)"
        @pointerdown="editable && startDrag($event, i)"
      />
      <!-- 可拖曳的柱子：頂端把手 -->
      <circle
        v-if="editable"
        v-bind="handlePos(i)"
        r="11"
        fill="#ff7043"
        stroke="#ffffff"
        stroke-width="3"
        class="handle"
        :data-handle="i"
        @pointerdown="startDrag($event, i)"
      />
      <text
        v-bind="catPos(i)"
        class="cat"
        :class="[
          `cat--${orientation}`,
          { 'cat--dense': categories.length > 8 },
        ]"
      >
        {{ cat }}
      </text>
    </g>

    <!-- 軸線 -->
    <line
      :x1="PL"
      :y1="PT"
      :x2="PL"
      :y2="PB"
      stroke="#263238"
      pointer-events="none"
      stroke-width="3"
    />
    <line
      :x1="PL"
      :y1="PB"
      :x2="PR"
      :y2="PB"
      stroke="#263238"
      pointer-events="none"
      stroke-width="3"
    />
  </svg>
</template>

<script>
const W = 620;
const H = 380;
const PL = 84;
const PR = W - 24;
const PT = 18;
const PB = H - 46;

// 統計圖共用的長條圖（MA40A2、MA40A3）
// orientation："v" 直式（類別在橫軸、數量往上）；"h" 橫式（類別在縱軸、數量往右）
// max 是數量軸的最大值，step 是每一小格代表的數量，labelEvery 是每幾格標一次刻度
// values：每個類別的數量（null 表示還沒畫）；editable 時拖曳柱頂把手或點類別區，柱高吸附到 step 的倍數
export default {
  name: "BarChart",
  props: {
    categories: { type: Array, required: true },
    values: { type: Array, default: () => [] },
    max: { type: Number, required: true },
    step: { type: Number, default: 1 },
    labelEvery: { type: Number, default: 1 },
    orientation: { type: String, default: "v" },
    editable: { type: Boolean, default: false },
    // 標成紅框的柱子（答錯時）
    wrongBars: { type: Array, default: () => [] },
    // 刻度是否顯示數字（繪圖題的刻度可以先空著）
    showTicks: { type: Boolean, default: true },
    colors: {
      type: Array,
      default: () => [
        "#4fc3f7",
        "#81c784",
        "#ffb74d",
        "#f06292",
        "#9575cd",
        "#4db6ac",
      ],
    },
  },
  emits: ["update:values"],
  data() {
    return { W, H, PL, PR, PT, PB, drag: null };
  },
  computed: {
    cells() {
      return Math.round(this.max / this.step);
    },
    horizontal() {
      return this.orientation === "h";
    },
    // 每個類別佔的長度
    slotSize() {
      const len = this.horizontal ? PB - PT : PR - PL;
      return len / this.categories.length;
    },
  },
  methods: {
    valueOf(i) {
      return this.values[i] ?? 0;
    },
    // 數量 → 沿數量軸的座標
    pos(v) {
      return this.horizontal
        ? PL + (v / this.max) * (PR - PL)
        : PB - (v / this.max) * (PB - PT);
    },
    gridLine(k) {
      const p = this.pos(k * this.step);
      return this.horizontal
        ? { x1: p, y1: PT, x2: p, y2: PB }
        : { x1: PL, y1: p, x2: PR, y2: p };
    },
    tickPos(k) {
      const p = this.pos(k * this.step);
      return this.horizontal ? { x: p, y: PB + 22 } : { x: PL - 10, y: p + 6 };
    },
    tickText(k) {
      return this.showTicks ? k * this.step : "";
    },
    slotStart(i) {
      return (this.horizontal ? PT : PL) + i * this.slotSize;
    },
    slotRect(i) {
      const s = this.slotStart(i);
      return this.horizontal
        ? { x: PL, y: s, width: PR - PL, height: this.slotSize }
        : { x: s, y: PT, width: this.slotSize, height: PB - PT };
    },
    barRect(i) {
      const thick = this.slotSize * 0.56;
      const s = this.slotStart(i) + (this.slotSize - thick) / 2;
      const p = this.pos(this.valueOf(i));
      return this.horizontal
        ? { x: PL, y: s, width: p - PL, height: thick }
        : { x: s, y: p, width: thick, height: PB - p };
    },
    handlePos(i) {
      const c = this.slotStart(i) + this.slotSize / 2;
      const p = this.pos(this.valueOf(i));
      return this.horizontal ? { cx: p, cy: c } : { cx: c, cy: p };
    },
    catPos(i) {
      const c = this.slotStart(i) + this.slotSize / 2;
      return this.horizontal ? { x: PL - 10, y: c + 6 } : { x: c, y: PB + 26 };
    },
    barColor(i) {
      return this.colors[i % this.colors.length];
    },

    // ── 拖曳／點選設定柱高 ──
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    valueAt(event) {
      const p = this.toSvg(event);
      const frac = this.horizontal
        ? (p.x - PL) / (PR - PL)
        : (PB - p.y) / (PB - PT);
      const v = Math.round((frac * this.max) / this.step) * this.step;
      return Math.max(0, Math.min(this.max, v));
    },
    setValue(i, v) {
      if (this.valueOf(i) === v && this.values[i] != null) return;
      const next = this.categories.map((_, k) => this.values[k] ?? null);
      next[i] = v;
      this.$emit("update:values", next);
    },
    startDrag(event, i) {
      if (!this.editable) return;
      if (event.button !== undefined && event.button !== 0) return;
      this.drag = { i };
      this.$refs.svg.setPointerCapture?.(event.pointerId);
      this.setValue(i, this.valueAt(event));
    },
    onMove(event) {
      if (!this.drag) return;
      this.setValue(this.drag.i, this.valueAt(event));
    },
    endDrag() {
      this.drag = null;
    },
  },
};
</script>

<style scoped>
.bar-chart {
  width: 100%;
  height: 100%;
  touch-action: none;
  user-select: none;
}

.tick {
  font-size: 18px;
  font-weight: 700;
  fill: #455a64;
}

.tick--v {
  text-anchor: end;
}

.tick--h {
  text-anchor: middle;
}

.cat {
  font-size: 20px;
  font-weight: 700;
  fill: #263238;
}

.cat--v {
  text-anchor: middle;
}

.cat--dense {
  font-size: 15px;
}

.cat--h {
  text-anchor: end;
}

.slot,
.bar,
.handle {
  cursor: ns-resize;
}

.bar-chart[data-orientation="h"] .slot,
.bar-chart[data-orientation="h"] .bar,
.bar-chart[data-orientation="h"] .handle {
  cursor: ew-resize;
}
</style>
