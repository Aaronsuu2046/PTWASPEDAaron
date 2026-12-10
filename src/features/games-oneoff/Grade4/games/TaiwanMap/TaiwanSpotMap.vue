<template>
  <!-- 臺灣地圖＋景點卡：卡片（圖示＋名稱＋數值）以線連到地圖上的位置；卡片可點選或拖曳 -->
  <svg class="spot-map" :viewBox="`0 0 ${W} ${H}`" data-spot-map>
    <!-- 地圖 -->
    <g :transform="`translate(${MAP_X}, ${MAP_Y})`">
      <path
        :d="outline"
        fill="#c5e1a5"
        stroke="#33691e"
        stroke-width="4"
        stroke-linejoin="round"
      />
      <!-- 中央山脈示意 -->
      <path
        :d="ridge"
        fill="none"
        stroke="#8bc34a"
        stroke-width="16"
        stroke-linecap="round"
        stroke-linejoin="round"
        opacity="0.6"
      />
    </g>

    <!-- 連線與地圖上的點 -->
    <g v-for="c in cards" :key="`l${c.name}`" pointer-events="none">
      <line
        :x1="c.ax"
        :y1="c.ay"
        :x2="c.px"
        :y2="c.py"
        :stroke="c.color"
        stroke-width="4"
      />
      <circle
        :cx="c.px"
        :cy="c.py"
        r="9"
        :fill="c.color"
        stroke="#ffffff"
        stroke-width="3"
      />
    </g>

    <!-- 景點卡 -->
    <g
      v-for="c in cards"
      :key="c.name"
      class="spot"
      :class="{ 'spot--selected': selected === c.name }"
      :data-card="c.name"
      @pointerdown="$emit('card-down', $event, c.name)"
      @click="$emit('card-tap', c.name)"
    >
      <rect
        :x="c.x"
        :y="c.y"
        :width="CARD_W"
        :height="CARD_H"
        rx="14"
        fill="#ffffff"
        :stroke="selected === c.name ? '#1e88e5' : c.color"
        :stroke-width="selected === c.name ? 7 : 5"
      />
      <svg
        :x="c.x + 8"
        :y="c.y + 8"
        :width="CARD_W - 16"
        :height="CARD_H - 74"
        viewBox="0 0 120 70"
        preserveAspectRatio="xMidYMid slice"
      >
        <SpotIcon :name="c.name" />
      </svg>
      <text :x="c.x + CARD_W / 2" :y="c.y + CARD_H - 38" class="name">
        {{ c.name }}
      </text>
      <text :x="c.x + CARD_W / 2" :y="c.y + CARD_H - 10" class="value">
        {{ c.value }}{{ unit }}
      </text>
    </g>
  </svg>
</template>

<script>
import SpotIcon from "./SpotIcon.vue";

const W = 760;
const H = 640;
const CARD_W = 190;
const CARD_H = 172;
// 地圖放在中間；經緯度換算成地圖座標
const MAP_X = 215;
const MAP_Y = 10;
const LON0 = 119.95;
const LAT0 = 25.35;
const KX = 160;
const KY = 176;
const project = ([lon, lat]) => [
  Math.round((lon - LON0) * KX),
  Math.round((LAT0 - lat) * KY),
];

// 臺灣本島輪廓（簡化，依主要海岬與海岸城市的經緯度描點）
const OUTLINE = [
  [121.51, 25.3],
  [121.62, 25.28],
  [121.74, 25.16],
  [121.87, 25.12],
  [122.0, 25.01],
  [121.9, 24.93],
  [121.83, 24.84],
  [121.82, 24.67],
  [121.86, 24.58],
  [121.83, 24.42],
  [121.72, 24.22],
  [121.62, 24.0],
  [121.55, 23.7],
  [121.48, 23.4],
  [121.35, 23.08],
  [121.16, 22.77],
  [121.0, 22.55],
  [120.9, 22.33],
  [120.86, 22.1],
  [120.85, 21.91],
  [120.78, 21.95],
  [120.72, 21.92],
  [120.7, 22.05],
  [120.62, 22.3],
  [120.45, 22.48],
  [120.28, 22.58],
  [120.2, 22.8],
  [120.1, 23.05],
  [120.1, 23.3],
  [120.15, 23.45],
  [120.18, 23.7],
  [120.3, 23.95],
  [120.4, 24.12],
  [120.52, 24.32],
  [120.65, 24.5],
  [120.8, 24.72],
  [120.92, 24.85],
  [121.02, 25.02],
  [121.2, 25.12],
  [121.38, 25.17],
  [121.45, 25.27],
];
const RIDGE = [
  [121.62, 24.75],
  [121.35, 24.3],
  [121.1, 23.75],
  [120.95, 23.2],
  [120.8, 22.6],
];

// 景點：經緯度、卡片位置（左欄或右欄）與顏色
const SPOTS = {
  武陵農場: { at: [121.31, 24.36], card: [10, 70], color: "#ec407a" },
  阿里山: { at: [120.8, 23.51], card: [10, 330], color: "#5e35b1" },
  故宮: { at: [121.55, 25.1], card: [560, 10], color: "#ef6c00" },
  太魯閣: { at: [121.55, 24.17], card: [560, 230], color: "#00897b" },
  墾丁: { at: [120.8, 21.96], card: [560, 450], color: "#1e88e5" },
};

export default {
  name: "TaiwanSpotMap",
  components: { SpotIcon },
  props: {
    // [{ name, value }]，name 為 SPOTS 的鍵
    spots: { type: Array, required: true },
    unit: { type: String, default: "" },
    selected: { type: String, default: null },
  },
  emits: ["card-down", "card-tap"],
  data() {
    return { W, H, CARD_W, CARD_H, MAP_X, MAP_Y };
  },
  computed: {
    outline() {
      return `M${OUTLINE.map(project)
        .map((p) => p.join(","))
        .join(" L")} Z`;
    },
    ridge() {
      return `M${RIDGE.map(project)
        .map((p) => p.join(","))
        .join(" L")}`;
    },
    cards() {
      return this.spots.map((s) => {
        const info = SPOTS[s.name];
        const [mx, my] = project(info.at);
        const [x, y] = info.card;
        const left = x < MAP_X;
        return {
          ...s,
          color: info.color,
          x,
          y,
          px: MAP_X + mx,
          py: MAP_Y + my,
          ax: left ? x + CARD_W : x,
          ay: y + CARD_H / 2,
        };
      });
    },
  },
};
</script>

<style scoped lang="scss">
.spot-map {
  width: 100%;
  height: 100%;
  user-select: none;
}

.spot {
  cursor: grab;
  touch-action: none;
}

.name {
  font-size: 30px;
  font-weight: 700;
  text-anchor: middle;
  fill: #263238;
}

.value {
  font-size: 27px;
  font-weight: 700;
  text-anchor: middle;
  fill: #c62828;
}
</style>
