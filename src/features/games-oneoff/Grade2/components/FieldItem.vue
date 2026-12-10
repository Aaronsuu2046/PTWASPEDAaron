<template>
  <!-- 原點在物品中心，原圖都在半徑 22 的圓內（判定用的輪廓 × scale） -->
  <g
    :transform="`translate(${x} ${y}) scale(${scale})`"
    :data-field-item="kind"
  >
    <template v-if="kind === 'duck'">
      <ellipse
        cx="2"
        cy="6"
        rx="18"
        ry="12"
        fill="#fdd835"
        stroke="#f57f17"
        stroke-width="2"
      />
      <circle
        cx="-9"
        cy="-9"
        r="9"
        fill="#fdd835"
        stroke="#f57f17"
        stroke-width="2"
      />
      <path d="M-18 -9 L-22 -6 L-17 -4 Z" fill="#fb8c00" />
      <circle cx="-10" cy="-11" r="1.8" fill="#212121" />
      <path
        d="M2 2 Q10 -2 14 6"
        fill="none"
        stroke="#f9a825"
        stroke-width="2"
      />
    </template>
    <template v-else-if="kind === 'turtle'">
      <circle
        cx="-17"
        cy="-2"
        r="5"
        fill="#8bc34a"
        stroke="#33691e"
        stroke-width="1.5"
      />
      <ellipse cx="-9" cy="12" rx="4" ry="3" fill="#8bc34a" />
      <ellipse cx="11" cy="12" rx="4" ry="3" fill="#8bc34a" />
      <ellipse
        cx="2"
        cy="0"
        rx="16"
        ry="13"
        fill="#558b2f"
        stroke="#33691e"
        stroke-width="2"
      />
      <path
        d="M-6 -6 L2 -10 L10 -6 L10 4 L2 8 L-6 4 Z"
        fill="#7cb342"
        stroke="#33691e"
        stroke-width="1.5"
      />
    </template>
    <template v-else-if="kind === 'stone'">
      <path
        d="M-18 6 Q-20 -8 -6 -14 Q8 -18 16 -8 Q21 2 14 12 Q2 18 -10 15 Q-17 12 -18 6 Z"
        fill="#9e9e9e"
        stroke="#616161"
        stroke-width="2"
      />
      <path
        d="M-8 -6 Q-2 -9 4 -7"
        fill="none"
        stroke="#e0e0e0"
        stroke-width="3"
        stroke-linecap="round"
      />
    </template>
    <template v-else-if="kind === 'marble'">
      <circle r="16" fill="#4fc3f7" stroke="#0277bd" stroke-width="2" />
      <path
        d="M-14 4 Q-2 -10 14 -4"
        fill="none"
        stroke="#e53935"
        stroke-width="4"
      />
      <circle cx="-6" cy="-7" r="4" fill="#ffffff" opacity="0.8" />
    </template>
    <template v-else-if="kind === 'candy'">
      <path
        d="M-11 0 L-21 -8 L-21 8 Z M11 0 L21 -8 L21 8 Z"
        fill="#f06292"
        stroke="#ad1457"
        stroke-width="1.5"
      />
      <circle r="11" fill="#f48fb1" stroke="#ad1457" stroke-width="2" />
      <path
        d="M-6 -8 L6 8 M-9 -2 L2 10 M-2 -10 L9 3"
        stroke="#ffffff"
        stroke-width="2.5"
      />
    </template>
    <template v-else-if="kind === 'cookie'">
      <rect
        x="-17"
        y="-14"
        width="34"
        height="28"
        rx="4"
        fill="#ffcc80"
        stroke="#8d6e63"
        stroke-width="2"
      />
      <circle cx="-8" cy="-5" r="2.5" fill="#6d4c41" />
      <circle cx="6" cy="-6" r="2.5" fill="#6d4c41" />
      <circle cx="0" cy="5" r="2.5" fill="#6d4c41" />
      <circle cx="9" cy="6" r="2.5" fill="#6d4c41" />
    </template>
    <template v-else-if="kind === 'hat'">
      <ellipse
        cx="0"
        cy="8"
        rx="20"
        ry="7"
        fill="#fbc02d"
        stroke="#f57f17"
        stroke-width="2"
      />
      <path
        d="M-11 8 L-9 -12 Q0 -17 9 -12 L11 8 Z"
        fill="#fdd835"
        stroke="#f57f17"
        stroke-width="2"
      />
      <rect x="-10" y="-2" width="20" height="5" fill="#e53935" />
    </template>
    <template v-else-if="kind === 'basket'">
      <path
        d="M-12 -4 Q0 -22 12 -4"
        fill="none"
        stroke="#8d6e63"
        stroke-width="3"
      />
      <path
        d="M-19 -4 L19 -4 L14 16 L-14 16 Z"
        fill="#bcaaa4"
        stroke="#6d4c41"
        stroke-width="2"
      />
      <path
        d="M-16 4 L16 4 M-8 -4 L-6 16 M8 -4 L6 16"
        stroke="#6d4c41"
        stroke-width="1.5"
      />
    </template>
    <template v-else-if="kind === 'juice'">
      <rect x="-4" y="-21" width="8" height="5" rx="1" fill="#43a047" />
      <path
        d="M-4 -16 L4 -16 L4 -12 Q11 -8 11 0 L11 16 Q11 20 7 20 L-7 20 Q-11 20 -11 16 L-11 0 Q-11 -8 -4 -12 Z"
        fill="#fff59d"
        stroke="#f9a825"
        stroke-width="2"
      />
      <circle cx="0" cy="6" r="6" fill="#e53935" />
    </template>
    <template v-else-if="kind === 'cactus'">
      <path
        d="M-4 20 L-4 -16 Q0 -21 4 -16 L4 20 Z"
        fill="#43a047"
        stroke="#1b5e20"
        stroke-width="2"
      />
      <path
        d="M-4 4 L-12 4 L-12 -8 Q-9 -11 -7 -8 L-7 0 L-4 0"
        fill="#43a047"
        stroke="#1b5e20"
        stroke-width="2"
      />
      <path
        d="M4 8 L12 8 L12 -4 Q9 -7 7 -4 L7 4 L4 4"
        fill="#43a047"
        stroke="#1b5e20"
        stroke-width="2"
      />
    </template>
    <template v-else-if="kind === 'camel'">
      <path
        d="M-16 4 Q-14 -6 -6 -6 Q-4 -14 2 -12 Q6 -6 10 -8 Q14 -10 15 -4 L18 -12 L21 -11 L19 2 Q14 8 10 6 L10 16 L7 16 L6 7 L-8 7 L-9 16 L-12 16 L-12 6 Q-16 6 -16 4 Z"
        fill="#d7a86e"
        stroke="#8d6e63"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <circle cx="18" cy="-9" r="1.2" fill="#3e2723" />
    </template>
    <template v-else-if="kind === 'flower'">
      <rect x="-1.5" y="4" width="3" height="16" fill="#43a047" />
      <circle cx="0" cy="-12" r="7" fill="#f06292" />
      <circle cx="9" cy="-4" r="7" fill="#f06292" />
      <circle cx="-9" cy="-4" r="7" fill="#f06292" />
      <circle cx="5" cy="6" r="7" fill="#f06292" />
      <circle cx="-5" cy="6" r="7" fill="#f06292" />
      <circle cx="0" cy="-1" r="5.5" fill="#fdd835" />
    </template>
  </g>
</template>

<script>
// MA2134 的物品圖：名稱與量詞在 ITEM_KINDS
export const ITEM_KINDS = {
  duck: { name: "鴨子", unit: "隻" },
  turtle: { name: "烏龜", unit: "隻" },
  stone: { name: "石頭", unit: "顆" },
  marble: { name: "彈珠", unit: "顆" },
  candy: { name: "糖果", unit: "顆" },
  cookie: { name: "餅乾", unit: "包" },
  hat: { name: "帽子", unit: "頂" },
  basket: { name: "野餐籃", unit: "個" },
  juice: { name: "蘋果汁", unit: "瓶" },
  cactus: { name: "仙人掌", unit: "個" },
  camel: { name: "駱駝", unit: "隻" },
  flower: { name: "花", unit: "朵" },
};

export default {
  name: "FieldItem",
  props: {
    kind: { type: String, required: true },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    // 原圖畫在半徑 22 的圓內；scale 放大後輪廓半徑＝22 × scale
    scale: { type: Number, default: 1 },
  },
};
</script>
