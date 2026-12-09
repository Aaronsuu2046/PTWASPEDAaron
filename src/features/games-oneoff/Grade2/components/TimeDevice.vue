<template>
  <!-- 顯示時間的電子裝置（原創 SVG）：電子數字鐘、電子手錶、手機畫面、電子萬年曆鐘 -->
  <svg
    class="time-device"
    viewBox="0 0 240 240"
    role="img"
    :aria-label="`${kindName}顯示 ${time}`"
    :data-device="kind"
  >
    <!-- 電子數字鐘：桌上型 -->
    <template v-if="kind === 'desk'">
      <rect x="20" y="58" width="200" height="124" rx="22" fill="#455a64" />
      <rect x="36" y="74" width="168" height="92" rx="10" fill="#c5e1a5" />
      <rect x="44" y="182" width="26" height="14" rx="4" fill="#37474f" />
      <rect x="170" y="182" width="26" height="14" rx="4" fill="#37474f" />
      <circle cx="200" cy="66" r="4" fill="#ffca28" />
      <text x="120" y="122" class="digits" fill="#1b2a1b" font-size="56">
        {{ time }}
      </text>
    </template>

    <!-- 電子手錶 -->
    <template v-else-if="kind === 'watch'">
      <rect x="82" y="4" width="76" height="60" rx="10" fill="#6d4c41" />
      <rect x="82" y="176" width="76" height="60" rx="10" fill="#6d4c41" />
      <rect x="40" y="52" width="160" height="136" rx="34" fill="#90a4ae" />
      <rect x="194" y="92" width="14" height="22" rx="4" fill="#78909c" />
      <rect x="194" y="128" width="14" height="22" rx="4" fill="#78909c" />
      <rect x="56" y="70" width="128" height="100" rx="18" fill="#212121" />
      <text x="120" y="122" class="digits" fill="#4dd0e1" font-size="44">
        {{ time }}
      </text>
    </template>

    <!-- 手機畫面（鎖定畫面的大時間） -->
    <template v-else-if="kind === 'phone'">
      <defs>
        <linearGradient id="phone-screen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#42a5f5" />
          <stop offset="1" stop-color="#7e57c2" />
        </linearGradient>
      </defs>
      <rect x="62" y="6" width="116" height="228" rx="20" fill="#263238" />
      <rect
        x="70"
        y="18"
        width="100"
        height="204"
        rx="12"
        fill="url(#phone-screen)"
      />
      <rect x="104" y="24" width="32" height="6" rx="3" fill="#263238" />
      <text x="120" y="62" class="label" fill="#ffffff" font-size="13">🔒</text>
      <text x="120" y="104" class="digits" fill="#ffffff" font-size="30">
        {{ time }}
      </text>
      <rect
        x="100"
        y="206"
        width="40"
        height="5"
        rx="2.5"
        fill="#ffffff"
        opacity="0.8"
      />
    </template>

    <!-- 電子萬年曆鐘：上面日期、中間時間 -->
    <template v-else>
      <rect x="14" y="36" width="212" height="168" rx="16" fill="#8d6e63" />
      <rect x="28" y="50" width="184" height="140" rx="8" fill="#1c1c1c" />
      <text x="120" y="74" class="label" fill="#ffd54f" font-size="16">
        12 月 9 日 星期三
      </text>
      <line
        x1="40"
        y1="88"
        x2="200"
        y2="88"
        stroke="#424242"
        stroke-width="2"
      />
      <text x="120" y="140" class="digits" fill="#ff5252" font-size="56">
        {{ time }}
      </text>
      <text x="120" y="178" class="label" fill="#80cbc4" font-size="13">
        室溫 24°C
      </text>
    </template>
  </svg>
</template>

<script>
const NAMES = {
  desk: "電子數字鐘",
  watch: "電子手錶",
  phone: "手機畫面",
  calendar: "電子萬年曆鐘",
};

export default {
  name: "TimeDevice",
  props: {
    // desk｜watch｜phone｜calendar
    kind: { type: String, default: "desk" },
    // 要顯示的文字（照題庫原樣，例如 9:00、03:30）
    time: { type: String, required: true },
  },
  computed: {
    kindName() {
      return NAMES[this.kind] || "電子鐘";
    },
  },
};
</script>

<style scoped>
.time-device {
  display: block;
  width: 100%;
  height: 100%;
}

.digits {
  font-family: "Courier New", ui-monospace, monospace;
  font-weight: 700;
  text-anchor: middle;
  dominant-baseline: central;
  letter-spacing: 1px;
}

.label {
  font-weight: 700;
  text-anchor: middle;
  dominant-baseline: central;
}
</style>
