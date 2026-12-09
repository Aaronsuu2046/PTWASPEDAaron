<template>
  <!-- 原點在物品底部中央 -->
  <g
    :transform="`translate(${x} ${y}) scale(${scale})`"
    :data-weigh-item="kind"
  >
    <!-- 一袋西瓜：紅色網袋裝著西瓜 -->
    <template v-if="kind === 'fruit_watermelon_bag'">
      <circle cx="0" cy="-62" r="60" fill="#43a047" />
      <path
        d="M-30 -116 Q-42 -62 -30 -8 M0 -122 Q-6 -62 0 -2 M30 -116 Q42 -62 30 -8"
        fill="none"
        stroke="#1b5e20"
        stroke-width="9"
        stroke-linecap="round"
      />
      <path
        d="M-60 -62 Q0 -40 60 -62 M-52 -92 Q0 -74 52 -92 M-50 -30 Q0 -14 50 -30"
        fill="none"
        stroke="#e53935"
        stroke-width="3"
      />
      <path
        d="M-44 -104 L-20 -20 M-16 -120 L10 -4 M16 -120 L-10 -4 M44 -104 L20 -20"
        fill="none"
        stroke="#e53935"
        stroke-width="3"
      />
      <path
        d="M-34 -110 Q0 -150 34 -110"
        fill="none"
        stroke="#c62828"
        stroke-width="6"
        stroke-linecap="round"
      />
    </template>

    <!-- 一顆青棗 -->
    <template v-else-if="kind === 'fruit_jujube_green'">
      <ellipse
        cx="0"
        cy="-24"
        rx="22"
        ry="24"
        fill="#9ccc65"
        stroke="#558b2f"
        stroke-width="2.5"
      />
      <ellipse cx="-8" cy="-34" rx="6" ry="8" fill="#ffffff" opacity="0.45" />
      <path
        d="M0 -47 L3 -54 M3 -52 Q12 -58 16 -50 Q8 -46 3 -52"
        fill="#7cb342"
        stroke="#33691e"
        stroke-width="2"
      />
    </template>

    <!-- 黃色拉桿包 -->
    <template v-else-if="kind === 'bag_yellow_trolley'">
      <path
        d="M-22 -110 L-22 -164 L22 -164 L22 -110"
        fill="none"
        stroke="#616161"
        stroke-width="6"
        stroke-linejoin="round"
      />
      <rect
        x="-46"
        y="-118"
        width="92"
        height="106"
        rx="14"
        fill="#fdd835"
        stroke="#f9a825"
        stroke-width="3"
      />
      <rect x="-34" y="-96" width="68" height="34" rx="8" fill="#fbc02d" />
      <line
        x1="-28"
        y1="-79"
        x2="28"
        y2="-79"
        stroke="#f57f17"
        stroke-width="3"
      />
      <circle cx="-30" cy="-8" r="8" fill="#424242" />
      <circle cx="30" cy="-8" r="8" fill="#424242" />
    </template>

    <!-- 粉紅色包包 -->
    <template v-else-if="kind === 'bag_pink'">
      <path
        d="M-30 -70 Q-30 -104 0 -104 Q30 -104 30 -70"
        fill="none"
        stroke="#d81b60"
        stroke-width="7"
        stroke-linecap="round"
      />
      <path
        d="M-50 -72 L50 -72 L58 -4 Q58 0 54 0 L-54 0 Q-58 0 -58 -4 Z"
        fill="#f48fb1"
        stroke="#d81b60"
        stroke-width="3"
      />
      <path d="M-50 -72 L50 -72 L46 -48 L-46 -48 Z" fill="#f06292" />
      <rect x="-9" y="-54" width="18" height="14" rx="3" fill="#ffd54f" />
    </template>

    <!-- 綠色／藍色水瓶（同一個瓶型） -->
    <template v-else-if="kind === 'bottle_green' || kind === 'bottle_blue'">
      <rect
        x="-12"
        y="-150"
        width="24"
        height="16"
        rx="3"
        :fill="kind === 'bottle_green' ? '#2e7d32' : '#1565c0'"
      />
      <path
        d="M-12 -134 L12 -134 L12 -122 Q29 -112 29 -92 L29 -8 Q29 0 21 0 L-21 0 Q-29 0 -29 -8 L-29 -92 Q-29 -112 -12 -122 Z"
        :fill="kind === 'bottle_green' ? '#81c784' : '#64b5f6'"
        :stroke="kind === 'bottle_green' ? '#2e7d32' : '#1565c0'"
        stroke-width="3"
      />
      <rect
        x="-29"
        y="-70"
        width="58"
        height="30"
        fill="#ffffff"
        opacity="0.75"
      />
      <rect
        x="-20"
        y="-110"
        width="8"
        height="34"
        rx="4"
        fill="#ffffff"
        opacity="0.5"
      />
    </template>

    <!-- 一瓶果汁 -->
    <template v-else-if="kind === 'bottle_juice'">
      <rect x="-12" y="-140" width="24" height="14" rx="3" fill="#43a047" />
      <path
        d="M-12 -126 L12 -126 L12 -112 Q31 -102 31 -80 L31 -8 Q31 0 23 0 L-23 0 Q-31 0 -31 -8 L-31 -80 Q-31 -102 -12 -112 Z"
        fill="#ffb74d"
        stroke="#ef6c00"
        stroke-width="3"
      />
      <circle cx="0" cy="-48" r="18" fill="#fb8c00" />
      <circle
        cx="0"
        cy="-48"
        r="18"
        fill="none"
        stroke="#ffffff"
        stroke-width="3"
      />
      <path
        d="M0 -66 Q8 -76 14 -70"
        fill="none"
        stroke="#2e7d32"
        stroke-width="4"
      />
    </template>

    <!-- 一盒豆漿（屋頂型紙盒） -->
    <template v-else-if="kind === 'carton_soymilk'">
      <path
        d="M-40 -100 L0 -132 L40 -100 Z"
        fill="#fff8e1"
        stroke="#8d6e63"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <rect
        x="-6"
        y="-134"
        width="12"
        height="10"
        fill="#fff8e1"
        stroke="#8d6e63"
        stroke-width="2"
      />
      <rect
        x="-40"
        y="-100"
        width="80"
        height="100"
        fill="#fff8e1"
        stroke="#8d6e63"
        stroke-width="3"
      />
      <rect x="-40" y="-72" width="80" height="40" fill="#d7ccc8" />
      <text x="0" y="-45" class="item-label">豆漿</text>
    </template>

    <!-- 高高的瓶子 -->
    <template v-else-if="kind === 'bottle_tall'">
      <rect x="-9" y="-168" width="18" height="14" rx="3" fill="#6a1b9a" />
      <path
        d="M-9 -154 L9 -154 L9 -140 Q23 -132 23 -116 L23 -6 Q23 0 17 0 L-17 0 Q-23 0 -23 -6 L-23 -116 Q-23 -132 -9 -140 Z"
        fill="#ce93d8"
        stroke="#6a1b9a"
        stroke-width="3"
      />
      <rect
        x="-23"
        y="-80"
        width="46"
        height="26"
        fill="#ffffff"
        opacity="0.75"
      />
    </template>

    <!-- 胖胖的瓶子 -->
    <template v-else-if="kind === 'bottle_fat'">
      <rect x="-14" y="-110" width="28" height="14" rx="3" fill="#00838f" />
      <path
        d="M-14 -96 L14 -96 L14 -88 Q52 -82 52 -54 L52 -8 Q52 0 44 0 L-44 0 Q-52 0 -52 -8 L-52 -54 Q-52 -82 -14 -88 Z"
        fill="#80deea"
        stroke="#00838f"
        stroke-width="3"
      />
      <rect
        x="-52"
        y="-48"
        width="104"
        height="24"
        fill="#ffffff"
        opacity="0.75"
      />
    </template>

    <!-- 一顆紅豆 -->
    <template v-else-if="kind === 'red_bean'">
      <ellipse
        cx="0"
        cy="-13"
        rx="16"
        ry="12"
        fill="#b71c1c"
        stroke="#7f0000"
        stroke-width="2"
      />
      <ellipse cx="-2" cy="-14" rx="5" ry="2" fill="#ffffff" opacity="0.85" />
    </template>

    <!-- 一個釘書機 -->
    <template v-else-if="kind === 'stapler'">
      <rect x="-70" y="-14" width="140" height="14" rx="6" fill="#455a64" />
      <path
        d="M-66 -18 L52 -18 Q70 -18 70 -32 Q70 -46 52 -50 L-58 -60 Q-66 -60 -66 -52 Z"
        fill="#e53935"
        stroke="#b71c1c"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <circle cx="-56" cy="-18" r="6" fill="#263238" />
    </template>

    <!-- 一支螢光筆 -->
    <template v-else-if="kind === 'rainbow_pen'">
      <rect
        x="-75"
        y="-28"
        width="44"
        height="26"
        rx="6"
        fill="#ffee58"
        stroke="#f9a825"
        stroke-width="2.5"
      />
      <rect x="-31" y="-28" width="96" height="26" rx="4" fill="#ffeb3b" />
      <rect x="-31" y="-28" width="24" height="26" fill="#ff7043" />
      <rect x="-7" y="-28" width="24" height="26" fill="#66bb6a" />
      <rect x="17" y="-28" width="24" height="26" fill="#42a5f5" />
      <rect x="41" y="-28" width="24" height="26" fill="#ab47bc" />
      <path
        d="M65 -26 L75 -19 L75 -11 L65 -4 Z"
        fill="#fdd835"
        stroke="#f9a825"
        stroke-width="2"
      />
      <rect
        x="-31"
        y="-28"
        width="96"
        height="26"
        fill="none"
        stroke="#5d4037"
        stroke-width="2.5"
      />
    </template>

    <!-- 一個魔術方塊 -->
    <template v-else-if="kind === 'rubik'">
      <path
        d="M-46 -72 L0 -96 L46 -72 L0 -48 Z"
        fill="#fdd835"
        stroke="#212121"
        stroke-width="3"
      />
      <path
        d="M-46 -72 L0 -48 L0 0 L-46 -24 Z"
        fill="#e53935"
        stroke="#212121"
        stroke-width="3"
      />
      <path
        d="M46 -72 L0 -48 L0 0 L46 -24 Z"
        fill="#1e88e5"
        stroke="#212121"
        stroke-width="3"
      />
      <path
        d="M-31 -80 L15 -56 M-15 -88 L31 -64 M-31 -64 L15 -88 M-15 -56 L31 -80 M-46 -56 L0 -32 M-46 -40 L0 -16 M-31 -64 L-31 -16 M-15 -56 L-15 -8 M46 -56 L0 -32 M46 -40 L0 -16 M31 -64 L31 -16 M15 -56 L15 -8"
        fill="none"
        stroke="#212121"
        stroke-width="2.5"
      />
    </template>

    <!-- 一罐泡泡水 -->
    <template v-else-if="kind === 'Bubble_mixture'">
      <rect x="-14" y="-128" width="28" height="22" rx="4" fill="#ff7043" />
      <rect
        x="-30"
        y="-108"
        width="60"
        height="108"
        rx="14"
        fill="#b3e5fc"
        stroke="#0288d1"
        stroke-width="3"
      />
      <circle
        cx="-10"
        cy="-70"
        r="12"
        fill="none"
        stroke="#ec407a"
        stroke-width="3"
      />
      <circle
        cx="12"
        cy="-50"
        r="8"
        fill="none"
        stroke="#7e57c2"
        stroke-width="3"
      />
      <circle
        cx="-4"
        cy="-30"
        r="6"
        fill="none"
        stroke="#26a69a"
        stroke-width="3"
      />
    </template>
  </g>
</template>

<script>
// 秤重物品的圖（MA2085、MA2086），名稱與尺寸在 lib/weighItems.js
export default {
  name: "WeighItem",
  props: {
    kind: { type: String, required: true },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    scale: { type: Number, default: 1 },
  },
};
</script>

<style scoped>
.item-label {
  font-size: 22px;
  font-weight: 700;
  fill: #5d4037;
  text-anchor: middle;
}
</style>
