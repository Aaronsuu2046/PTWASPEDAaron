<template>
  <!-- 二年級「幾時幾分」用的鐘面（SVG）：
       內圈 1～12 小時數字、60 個分鐘刻度（每 5 格一大格）、時針（短、紅）與分針（長、藍）。
       選填：trail 畫出分針順時針走過的軌跡；minuteRing 在外圈標出 0～59 分（可挖空成黑點）。 -->
  <svg class="clock-face" viewBox="0 0 200 200" role="img" :aria-label="label">
    <!-- 外圈分鐘數字（MA2072） -->
    <template v-if="minuteRing">
      <circle
        cx="100"
        cy="100"
        r="99"
        fill="#fff8e1"
        stroke="#ffb74d"
        stroke-width="2"
      />
      <g v-for="m in 60" :key="`ring-${m}`">
        <template v-if="blankSet.has(m - 1)">
          <!-- 挖空：黑點（已配對時顯示放上的數字） -->
          <circle
            :cx="ringPos(m - 1).x"
            :cy="ringPos(m - 1).y"
            r="10"
            fill="transparent"
            class="clock-face__dot-hit"
            :data-dot="m - 1"
          />
          <circle
            v-if="placed[m - 1] === undefined"
            :cx="ringPos(m - 1).x"
            :cy="ringPos(m - 1).y"
            :r="activeDot === m - 1 ? 5.5 : 4.2"
            :fill="activeDot === m - 1 ? '#e65100' : '#212121'"
            class="clock-face__dot"
            :data-dot="m - 1"
          />
          <template v-else>
            <circle
              :cx="ringPos(m - 1).x"
              :cy="ringPos(m - 1).y"
              r="6.4"
              :fill="dotFill(m - 1)"
              :stroke="dotStroke(m - 1)"
              stroke-width="1.5"
              :data-dot="m - 1"
            />
            <text
              :x="ringPos(m - 1).x"
              :y="ringPos(m - 1).y + 0.3"
              class="clock-face__ring-num clock-face__ring-num--placed"
              :data-dot="m - 1"
            >
              {{ placed[m - 1] }}
            </text>
          </template>
        </template>
        <text
          v-else
          :x="ringPos(m - 1).x"
          :y="ringPos(m - 1).y + 0.3"
          class="clock-face__ring-num"
          :class="{ 'clock-face__ring-num--major': (m - 1) % 5 === 0 }"
        >
          {{ m - 1 }}
        </text>
      </g>
    </template>

    <!-- 鐘面 -->
    <circle
      cx="100"
      cy="100"
      :r="R"
      fill="#ffffff"
      stroke="#5d4037"
      :stroke-width="R * 0.05"
    />

    <!-- 分鐘刻度：1 小格＝1 分鐘，5 小格＝1 大格；軌跡走過的刻度變成橘色 -->
    <line
      v-for="m in 60"
      :key="`tick-${m}`"
      :x1="polar(m - 1, R * ((m - 1) % 5 === 0 ? 0.8 : 0.87)).x"
      :y1="polar(m - 1, R * ((m - 1) % 5 === 0 ? 0.8 : 0.87)).y"
      :x2="polar(m - 1, R * 0.95).x"
      :y2="polar(m - 1, R * 0.95).y"
      :stroke="passed.has(m - 1) ? '#ef6c00' : '#424242'"
      :stroke-width="
        passed.has(m - 1) ? R * 0.05 : (m - 1) % 5 === 0 ? R * 0.035 : R * 0.016
      "
      stroke-linecap="round"
    />

    <!-- 小時數字 -->
    <text
      v-for="h in 12"
      :key="`hour-${h}`"
      :x="polar(h * 5, R * 0.64).x"
      :y="polar(h * 5, R * 0.64).y + R * 0.01"
      class="clock-face__hour"
      :font-size="R * 0.2"
    >
      {{ h }}
    </text>

    <!-- 分針走過的軌跡（順時針） -->
    <path
      v-if="trailPath"
      :d="trailPath"
      fill="none"
      stroke="#ff9800"
      :stroke-width="R * 0.055"
      stroke-linecap="round"
      opacity="0.85"
    />
    <polygon v-if="trailHead" :points="trailHead" fill="#ef6c00" />

    <!-- 指針 -->
    <template v-if="showHands">
      <line
        x1="100"
        y1="100"
        :x2="polar(hourAngleMinutes, R * 0.48).x"
        :y2="polar(hourAngleMinutes, R * 0.48).y"
        stroke="#d32f2f"
        :stroke-width="R * 0.08"
        stroke-linecap="round"
        data-hand="hour"
      />
      <line
        x1="100"
        y1="100"
        :x2="polar(minute, R * 0.78).x"
        :y2="polar(minute, R * 0.78).y"
        stroke="#1565c0"
        :stroke-width="R * 0.045"
        stroke-linecap="round"
        data-hand="minute"
      />
      <circle cx="100" cy="100" :r="R * 0.06" fill="#37474f" />
    </template>
  </svg>
</template>

<script>
// 角度用「分鐘」表示：0 在 12 點方向，順時針每分鐘 6°
export default {
  name: "ClockFace",
  props: {
    hour: { type: Number, default: 12 },
    minute: { type: Number, default: 0 },
    showHands: { type: Boolean, default: true },
    // 分針軌跡：{ from, to }（分鐘，順時針從 from 走到 to）；
    // 選填 span：實際走的分鐘數（負數＝逆時針，60 以上＝整圈）
    trail: { type: Object, default: null },
    // 外圈 0～59 分鐘數字
    minuteRing: { type: Boolean, default: false },
    // 外圈挖空的分鐘（顯示黑點）
    blanks: { type: Array, default: () => [] },
    // 挖空處已放上的數字 { 分鐘: 數字 }
    placed: { type: Object, default: () => ({}) },
    // 挖空處的對錯標示 { 分鐘: "right" | "wrong" }
    marks: { type: Object, default: () => ({}) },
    // 拖曳經過、要放下的黑點
    activeDot: { type: Number, default: null },
  },
  computed: {
    // 有外圈數字時鐘面縮小，讓出外圈
    R() {
      return this.minuteRing ? 72 : 94;
    },
    blankSet() {
      return new Set(this.blanks);
    },
    hourAngleMinutes() {
      return ((this.hour % 12) + this.minute / 60) * 5;
    },
    // 走過的分鐘數（正＝順時針、負＝逆時針，可以超過一圈）；
    // 沒給 trail.span 時，照舊用 from→to 順時針計算
    trailSigned() {
      if (!this.trail) return 0;
      if (typeof this.trail.span === "number") return this.trail.span;
      return (((this.trail.to - this.trail.from) % 60) + 60) % 60;
    },
    trailSpan() {
      return Math.abs(this.trailSigned);
    },
    trailDir() {
      return this.trailSigned < 0 ? -1 : 1;
    },
    passed() {
      const set = new Set();
      const steps = Math.min(this.trailSpan, 60);
      for (let k = 1; k <= steps; k += 1)
        set.add((((this.trail.from + this.trailDir * k) % 60) + 60) % 60);
      return set;
    },
    trailPath() {
      if (!this.trailSpan) return "";
      const r = this.R * 0.74;
      // 走滿一圈以上：畫整圈
      if (this.trailSpan >= 60) {
        const top = this.polar(0, r);
        const bottom = this.polar(30, r);
        return `M${top.x} ${top.y} A${r} ${r} 0 1 1 ${bottom.x} ${bottom.y} A${r} ${r} 0 1 1 ${top.x} ${top.y}`;
      }
      const a = this.polar(this.trail.from, r);
      const b = this.polar(this.trail.to, r);
      const large = this.trailSpan > 30 ? 1 : 0;
      const sweep = this.trailDir > 0 ? 1 : 0;
      return `M${a.x} ${a.y} A${r} ${r} 0 ${large} ${sweep} ${b.x} ${b.y}`;
    },
    // 軌跡終點的箭頭（沿走的方向）
    trailHead() {
      if (!this.trailSpan) return "";
      const r = this.R * 0.74;
      const dir = this.trailDir;
      const tip = this.polar(this.trail.to + dir * 0.9, r);
      const angle = ((this.trail.to * 6 - 90) * Math.PI) / 180;
      const size = this.R * 0.09;
      const back = {
        x: tip.x + dir * Math.sin(angle) * size,
        y: tip.y - dir * Math.cos(angle) * size,
      };
      const nx = Math.cos(angle) * size * 0.7;
      const ny = Math.sin(angle) * size * 0.7;
      return [
        `${tip.x},${tip.y}`,
        `${back.x + nx},${back.y + ny}`,
        `${back.x - nx},${back.y - ny}`,
      ].join(" ");
    },
    label() {
      if (!this.showHands) return "鐘面";
      const m = this.minute ? `${this.minute}分` : "整";
      return `鐘面：${this.hour}點${m}`;
    },
  },
  methods: {
    polar(minutes, r) {
      const angle = ((minutes * 6 - 90) * Math.PI) / 180;
      return {
        x: +(100 + Math.cos(angle) * r).toFixed(2),
        y: +(100 + Math.sin(angle) * r).toFixed(2),
      };
    },
    ringPos(minutes) {
      return this.polar(minutes, 88);
    },
    dotFill(m) {
      if (this.marks[m] === "wrong") return "#ffcdd2";
      if (this.marks[m] === "right") return "#c8e6c9";
      return "#bbdefb";
    },
    dotStroke(m) {
      if (this.marks[m] === "wrong") return "#c62828";
      if (this.marks[m] === "right") return "#2e7d32";
      return "#1565c0";
    },
  },
};
</script>

<style scoped lang="scss">
.clock-face {
  display: block;
  width: 100%;
  height: 100%;
  user-select: none;

  &__hour {
    font-weight: 700;
    fill: #3e2723;
    text-anchor: middle;
    dominant-baseline: central;
  }

  &__ring-num {
    font-size: 7px;
    fill: #6d4c41;
    text-anchor: middle;
    dominant-baseline: central;

    &--major {
      font-size: 9.6px;
      font-weight: 700;
      fill: #bf360c;
    }

    &--placed {
      font-size: 7.6px;
      font-weight: 700;
      fill: #0d47a1;
      pointer-events: none;
    }
  }

  &__dot-hit,
  &__dot {
    cursor: pointer;
  }
}
</style>
