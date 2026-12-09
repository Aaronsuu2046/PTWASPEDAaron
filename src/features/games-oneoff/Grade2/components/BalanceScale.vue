<template>
  <!-- 雙盤天平（上皿式）：原點在樞軸；底座、立柱、橫桿、左右秤盤分層畫，秤盤永遠保持水平 -->
  <g
    :transform="`translate(${x} ${y})`"
    data-balance
    :data-tilt="tilt"
    :data-angle="angle.toFixed(2)"
  >
    <!-- 底座與立柱 -->
    <path
      :d="`M-120 ${POST_H + 22} L-96 ${POST_H} L96 ${POST_H} L120 ${POST_H + 22} Z`"
      fill="#8d6e63"
      stroke="#5d4037"
      stroke-width="3"
      stroke-linejoin="round"
    />
    <rect
      x="-12"
      y="0"
      width="24"
      :height="POST_H"
      rx="6"
      fill="#a1887f"
      stroke="#5d4037"
      stroke-width="3"
    />

    <!-- 指針與刻度：指針跟著橫桿轉，平衡時指在正中間 -->
    <path
      d="M-30 70 A 76 76 0 0 1 30 70"
      fill="none"
      stroke="#bdbdbd"
      stroke-width="6"
      stroke-linecap="round"
    />
    <line x1="0" y1="62" x2="0" y2="80" stroke="#43a047" stroke-width="4" />
    <line
      x1="0"
      y1="0"
      :x2="76 * Math.sin(-rad)"
      :y2="76 * Math.cos(rad)"
      stroke="#e53935"
      stroke-width="4"
      stroke-linecap="round"
      data-needle
    />

    <!-- 橫桿 -->
    <g :transform="`rotate(${angle})`">
      <rect
        :x="-ARM - 12"
        y="-8"
        :width="2 * ARM + 24"
        height="16"
        rx="8"
        fill="#ffb300"
        stroke="#e65100"
        stroke-width="3"
        data-beam
      />
    </g>
    <circle cx="0" cy="0" r="13" fill="#5d4037" />
    <circle cx="0" cy="0" r="5" fill="#ffecb3" />

    <!-- 左右秤盤：支柱立在橫桿兩端，盤面保持水平；物品放在盤面上 -->
    <g
      v-for="side in SIDES"
      :key="side"
      :transform="`translate(${ends[side].x} ${ends[side].y})`"
      :data-pan="side"
      :data-pan-y="(y + ends[side].y - PAN_LIFT).toFixed(1)"
    >
      <rect
        :x="-PAN_W / 2 - 8"
        :y="-PAN_LIFT - 170"
        :width="PAN_W + 16"
        height="186"
        rx="18"
        :fill="highlight === side ? 'rgba(255, 193, 7, 0.22)' : 'transparent'"
        :stroke="highlight === side ? '#ffa000' : 'none'"
        stroke-width="3"
        stroke-dasharray="10 7"
      />
      <rect
        x="-7"
        :y="-PAN_LIFT + 8"
        width="14"
        :height="PAN_LIFT - 8"
        fill="#90a4ae"
        stroke="#546e7a"
        stroke-width="2"
      />
      <path
        :d="`M${-PAN_W / 2} ${-PAN_LIFT} L${PAN_W / 2} ${-PAN_LIFT} L${PAN_W / 2 - 22} ${-PAN_LIFT + 14} L${-PAN_W / 2 + 22} ${-PAN_LIFT + 14} Z`"
        fill="#cfd8dc"
        stroke="#546e7a"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <circle cx="0" cy="0" r="7" fill="#546e7a" />
      <g :transform="`translate(0 ${-PAN_LIFT})`">
        <slot :name="side" />
      </g>
    </g>
  </g>
</template>

<script>
export const ARM = 180;
export const PAN_LIFT = 50;
export const PAN_W = 200;
export const POST_H = 190;
const MAX_ANGLE = 11;
const MOVE_MS = 650;
const ease = (t) => t * t * (3 - 2 * t);

// 雙盤天平：tilt = -1 左邊低、0 平衡、1 右邊低（角度變化有動畫）
// 左右秤盤的內容用 slot「L」「R」，slot 原點在盤面中央
export default {
  name: "BalanceScale",
  props: {
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    tilt: { type: Number, default: 0 },
    // 拖曳時要放上去的秤盤："L"｜"R"｜null
    highlight: { type: String, default: null },
  },
  data() {
    return {
      ARM,
      PAN_LIFT,
      PAN_W,
      POST_H,
      SIDES: ["L", "R"],
      angle: this.tilt * MAX_ANGLE,
      raf: null,
    };
  },
  computed: {
    rad() {
      return (this.angle * Math.PI) / 180;
    },
    ends() {
      const c = ARM * Math.cos(this.rad);
      const s = ARM * Math.sin(this.rad);
      return { L: { x: -c, y: -s }, R: { x: c, y: s } };
    },
  },
  watch: {
    tilt(next) {
      this.animateTo(next * MAX_ANGLE);
    },
  },
  beforeUnmount() {
    cancelAnimationFrame(this.raf);
  },
  methods: {
    animateTo(target) {
      cancelAnimationFrame(this.raf);
      const from = this.angle;
      if (from === target) return;
      const begin = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - begin) / MOVE_MS);
        this.angle = from + (target - from) * ease(t);
        this.raf = t < 1 ? requestAnimationFrame(step) : null;
      };
      this.raf = requestAnimationFrame(step);
    },
  },
};
</script>
