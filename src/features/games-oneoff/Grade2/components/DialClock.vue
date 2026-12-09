<template>
  <!-- 可以撥的時鐘：拖動鐘面轉分針（每分鐘吸附），時針跟著走；也可以用下面的按鈕一次撥幾分鐘 -->
  <div class="dial">
    <div
      ref="face"
      class="dial__face"
      :class="{ 'dial__face--grab': dragging, 'dial__face--off': disabled }"
      data-dial
      @pointerdown="startDrag"
      @pointermove="onDrag"
      @pointerup="endDrag"
      @pointercancel="endDrag"
    >
      <ClockFace :hour="hour" :minute="minute" :trail="trail" />
      <span v-if="lapText" class="dial__laps" data-laps>{{ lapText }}</span>
    </div>

    <div class="dial__buttons">
      <button
        v-for="step in steps"
        :key="step"
        type="button"
        class="dial__btn"
        :class="{ 'dial__btn--back': step < 0 }"
        :data-step="step"
        :disabled="disabled"
        @click="turn(step)"
      >
        {{ step > 0 ? "▶" : "◀" }} {{ step > 0 ? "+" : "−"
        }}{{ Math.abs(step) }} 分
      </button>
      <button
        type="button"
        class="dial__btn dial__btn--reset"
        data-reset
        :disabled="disabled"
        @click="reset"
      >
        ↺ 回到 {{ startText }}
      </button>
    </div>
  </div>
</template>

<script>
import ClockFace from "./ClockFace.vue";

const MAX_MINUTES = 12 * 60;

// 角度（12 點為 0°，順時針）
function angleOf(event, el) {
  const box = el.getBoundingClientRect();
  const x = event.clientX - (box.left + box.width / 2);
  const y = event.clientY - (box.top + box.height / 2);
  return (Math.atan2(x, -y) * 180) / Math.PI;
}

// 二年級「幾時幾分」可撥時鐘（MA2073、MA2074）
// 像轉旋鈕一樣：手指轉多少，分針就轉多少（不會一按就跳到別處），放開後吸附到整分鐘；
// allowBackward 為 false 時只能順時針；showTrail 畫出分針走過的軌跡（可超過一圈、可逆時針）
export default {
  name: "DialClock",
  components: { ClockFace },
  props: {
    startHour: { type: Number, default: 12 },
    startMinute: { type: Number, default: 0 },
    allowBackward: { type: Boolean, default: false },
    showTrail: { type: Boolean, default: false },
    // 按鈕一次撥幾分鐘（負數＝倒撥）
    steps: { type: Array, default: () => [1, 5] },
    disabled: { type: Boolean, default: false },
  },
  emits: ["change"],
  data() {
    return {
      // 從起點走了幾分鐘（逆時針為負）
      elapsed: 0,
      dragging: false,
      lastAngle: 0,
      carry: 0,
    };
  },
  computed: {
    total() {
      return (this.startHour % 12) * 60 + this.startMinute + this.elapsed;
    },
    minute() {
      return ((this.total % 60) + 60) % 60;
    },
    hour() {
      const h = ((Math.floor(this.total / 60) % 12) + 12) % 12;
      return h === 0 ? 12 : h;
    },
    trail() {
      if (!this.showTrail || !this.elapsed) return null;
      return { from: this.startMinute, to: this.minute, span: this.elapsed };
    },
    lapText() {
      if (!this.showTrail) return "";
      const abs = Math.abs(this.elapsed);
      if (abs < 60) return "";
      const laps = Math.floor(abs / 60);
      const rest = abs % 60;
      const dir = this.elapsed < 0 ? "倒退" : "走了";
      return `分針${dir} ${laps} 圈${rest ? ` 又 ${rest} 小格` : ""}`;
    },
    startText() {
      return `${this.startHour}:${String(this.startMinute).padStart(2, "0")}`;
    },
  },
  methods: {
    setElapsed(value) {
      const next = Math.max(-MAX_MINUTES, Math.min(MAX_MINUTES, value));
      if (next === this.elapsed) return;
      this.elapsed = next;
      this.$emit("change", {
        hour: this.hour,
        minute: this.minute,
        elapsed: this.elapsed,
      });
    },
    turn(step) {
      if (this.disabled) return;
      if (step < 0 && !this.allowBackward) return;
      this.setElapsed(this.elapsed + step);
    },
    reset() {
      this.carry = 0;
      this.setElapsed(0);
    },
    startDrag(event) {
      if (this.disabled) return;
      if (event.button !== undefined && event.button !== 0) return;
      this.dragging = true;
      this.carry = 0;
      this.lastAngle = angleOf(event, this.$refs.face);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onDrag(event) {
      if (!this.dragging) return;
      const angle = angleOf(event, this.$refs.face);
      let delta = angle - this.lastAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      this.lastAngle = angle;
      // 只能順時針時，往回轉不動作
      if (delta < 0 && !this.allowBackward) return;
      this.carry += delta / 6;
      const whole =
        this.carry > 0 ? Math.floor(this.carry) : Math.ceil(this.carry);
      if (whole) {
        this.carry -= whole;
        this.setElapsed(this.elapsed + whole);
      }
    },
    endDrag() {
      this.dragging = false;
      this.carry = 0;
    },
  },
};
</script>

<style scoped lang="scss">
.dial {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  container-type: size;
  width: 100%;

  &__face {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    width: min(100cqw, calc(100cqh - 3.6rem));
    max-height: min(100cqw, calc(100cqh - 3.6rem));
    aspect-ratio: 1;
    cursor: grab;
    touch-action: none;
    border-radius: 50%;
    box-shadow: 0 0 0 6px rgba(255, 193, 7, 0.35);

    &--grab {
      cursor: grabbing;
      box-shadow: 0 0 0 8px rgba(255, 152, 0, 0.55);
    }

    &--off {
      cursor: default;
      box-shadow: none;
    }
  }

  &__laps {
    position: absolute;
    left: 50%;
    bottom: 22%;
    transform: translateX(-50%);
    padding: 0.1rem 0.6rem;
    font-size: 1rem;
    font-weight: 700;
    color: #e65100;
    background-color: #fff3e0;
    border-radius: 10px;
    white-space: nowrap;
    pointer-events: none;
  }

  &__buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5rem;
  }

  &__btn {
    min-height: 2.8rem;
    padding: 0 0.9rem;
    font-size: 1.2rem;
    font-weight: 700;
    color: #ffffff;
    background-color: #1e88e5;
    border: none;
    border-radius: 12px;
    box-shadow: 0 4px 0 #1565c0;
    touch-action: manipulation;

    &--back {
      background-color: #8e24aa;
      box-shadow: 0 4px 0 #6a1b9a;
    }

    &--reset {
      background-color: #78909c;
      box-shadow: 0 4px 0 #546e7a;
    }

    &:active:not(:disabled) {
      transform: translateY(2px);
      box-shadow: none;
    }

    &:disabled {
      opacity: 0.6;
    }
  }
}
</style>
