<template>
  <!-- 景點示意圖（原創簡筆畫，畫在 120×70 的範圍裡） -->
  <g v-if="name === '武陵農場'">
    <rect width="120" height="70" fill="#81d4fa" />
    <path d="M0 48 Q30 26 60 42 T120 36 V70 H0 Z" fill="#66bb6a" />
    <rect x="0" y="58" width="120" height="12" fill="#4fc3f7" />
    <g v-for="t in [18, 52, 88]" :key="t">
      <rect :x="t - 2" y="40" width="4" height="16" fill="#6d4c41" />
      <circle :cx="t" cy="34" r="11" fill="#f48fb1" />
      <circle :cx="t - 7" cy="38" r="7" fill="#f06292" />
      <circle :cx="t + 7" cy="38" r="7" fill="#f8bbd0" />
    </g>
  </g>
  <g v-else-if="name === '阿里山'">
    <rect width="120" height="70" fill="#9fa8da" />
    <circle cx="94" cy="20" r="10" fill="#ffb74d" />
    <path d="M0 50 L28 18 L52 44 L76 22 L120 52 V70 H0 Z" fill="#2e7d32" />
    <path
      d="M0 56 Q15 48 30 56 T60 56 T90 56 T120 56 V70 H0 Z"
      fill="#eceff1"
    />
    <path d="M22 24 L28 18 L34 25 Z" fill="#ffffff" />
  </g>
  <g v-else-if="name === '故宮'">
    <rect width="120" height="70" fill="#b3e5fc" />
    <path d="M0 40 Q60 18 120 40 V70 H0 Z" fill="#558b2f" />
    <rect x="22" y="34" width="76" height="22" fill="#fff3e0" />
    <path d="M16 36 L60 20 L104 36 Z" fill="#00897b" />
    <path d="M40 26 L60 14 L80 26 Z" fill="#26a69a" />
    <rect x="54" y="42" width="12" height="14" fill="#8d6e63" />
    <rect x="30" y="56" width="60" height="5" fill="#eeeeee" />
    <rect x="24" y="61" width="72" height="5" fill="#e0e0e0" />
  </g>
  <g v-else-if="name === '太魯閣'">
    <rect width="120" height="70" fill="#a5d6a7" />
    <path d="M0 0 H44 L50 70 H0 Z" fill="#78909c" />
    <path d="M120 0 H74 L68 70 H120 Z" fill="#90a4ae" />
    <path d="M0 0 H44 L40 12 H0 Z" fill="#43a047" />
    <path d="M120 0 H74 L80 12 H120 Z" fill="#43a047" />
    <path d="M52 70 Q58 40 54 18 H64 Q62 40 66 70 Z" fill="#4fc3f7" />
    <path
      d="M57 60 Q60 45 58 30"
      stroke="#e1f5fe"
      stroke-width="2"
      fill="none"
    />
  </g>
  <g v-else-if="name === '墾丁'">
    <rect width="120" height="70" fill="#81d4fa" />
    <circle cx="96" cy="16" r="9" fill="#fff176" />
    <rect x="0" y="34" width="120" height="16" fill="#1e88e5" />
    <path d="M0 50 Q40 42 120 52 V70 H0 Z" fill="#ffe082" />
    <rect x="22" y="26" width="4" height="30" fill="#8d6e63" />
    <path
      d="M24 26 Q10 20 6 30 M24 26 Q38 18 44 28 M24 26 Q22 14 14 12"
      stroke="#2e7d32"
      stroke-width="5"
      fill="none"
      stroke-linecap="round"
    />
  </g>
</template>

<script>
// 臺灣景點示意圖（武陵農場、阿里山、故宮、太魯閣、墾丁），放在 viewBox 0 0 120 70 的 <svg> 裡使用
export default {
  name: "SpotIcon",
  props: {
    name: { type: String, required: true },
  },
};
</script>
