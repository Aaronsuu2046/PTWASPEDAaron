<template>
  <div
    class="wheel"
    :class="{
      'wheel--unset': cur === null,
      'wheel--wrong': wrong,
      'wheel--correct': correct,
      'wheel--disabled': disabled,
      'wheel--dragging': dragging,
    }"
    role="spinbutton"
    :aria-label="label"
    :aria-valuenow="cur ?? undefined"
    aria-valuemin="0"
    aria-valuemax="9"
    :data-wheel="name"
    :data-value="cur ?? ''"
    tabindex="0"
    @pointerdown="onDown"
    @wheel.prevent="onWheel"
    @keydown.up.prevent="step(1)"
    @keydown.down.prevent="step(-1)"
    @keydown.enter.prevent="step(1)"
    @keydown.space.prevent="step(1)"
  >
    <span class="wheel__ghost" aria-hidden="true">{{ around(-1) }}</span>
    <span class="wheel__digit" data-wheel-digit>{{ shown }}</span>
    <span class="wheel__ghost" aria-hidden="true">{{ around(1) }}</span>
  </div>
</template>

<script>
// 每拖動這麼多 px 轉一格；超過 MOVE_PX 才算拖動（放開不算點擊）
const STEP_PX = 26;
const MOVE_PX = 8;

// 0～9 單位數字輪（密碼鎖）：
// - 點一下數字加 1（9 → 0）
// - 按住上下拖動：往上加 1、往下減 1（0 往下回到 9），每 26px 一格；拖動放開不會再算一次點擊
// - 滑鼠滾輪：往上加 1、往下減 1；鍵盤 ↑／↓／Enter／空白鍵也可以
// modelValue 為 null 表示還沒轉過（灰色虛線框、以 0 起算），轉過一次就算已填，轉回 0 也算已填
export default {
  name: "DigitWheel",
  props: {
    modelValue: { type: Number, default: null },
    label: { type: String, default: "數字" },
    name: { type: String, default: "" },
    wrong: { type: Boolean, default: false },
    correct: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
  },
  emits: ["update:modelValue"],
  data() {
    // cur：本元件目前的值。連續快速操作（拖動、滾輪）時，父元件的 modelValue 還沒更新，
    // 所以每一格都以 cur 為準再往上加，不會因為讀到舊值而少轉
    return { dragging: false, cur: this.modelValue };
  },
  computed: {
    base() {
      return this.cur ?? 0;
    },
    shown() {
      return this.base;
    },
  },
  watch: {
    modelValue(v) {
      this.cur = v;
    },
  },
  beforeUnmount() {
    this.stopListen();
  },
  methods: {
    around(d) {
      return (this.base + d + 10) % 10;
    },
    step(d) {
      if (this.disabled) return;
      const next = (((this.base + d) % 10) + 10) % 10;
      this.cur = next;
      this.$emit("update:modelValue", next);
    },
    onWheel(e) {
      if (this.disabled || !e.deltaY) return;
      this.step(e.deltaY < 0 ? 1 : -1);
    },
    onDown(e) {
      if (this.disabled || (e.button !== undefined && e.button > 0)) return;
      e.preventDefault();
      this.startY = e.clientY;
      this.applied = 0;
      this.moved = false;
      this.dragging = true;
      window.addEventListener("pointermove", this.onMove);
      window.addEventListener("pointerup", this.onUp);
      window.addEventListener("pointercancel", this.onCancel);
    },
    onMove(e) {
      if (!this.dragging) return;
      const dy = this.startY - e.clientY; // 往上為正
      if (Math.abs(dy) >= MOVE_PX) this.moved = true;
      const steps = Math.trunc(dy / STEP_PX);
      if (steps !== this.applied) {
        this.step(steps - this.applied);
        this.applied = steps;
      }
    },
    onUp() {
      if (!this.dragging) return;
      const isTap = !this.moved;
      this.onCancel();
      if (isTap) this.step(1);
    },
    onCancel() {
      this.dragging = false;
      this.stopListen();
    },
    stopListen() {
      window.removeEventListener("pointermove", this.onMove);
      window.removeEventListener("pointerup", this.onUp);
      window.removeEventListener("pointercancel", this.onCancel);
    },
  },
};
</script>

<style scoped lang="scss">
.wheel {
  --size: var(--wheel-size, 4.2rem);
  width: var(--size);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.15rem 0;
  background: linear-gradient(#cfd8dc, #ffffff 30%, #ffffff 70%, #cfd8dc);
  border: 4px solid #37474f;
  border-radius: 16px;
  cursor: ns-resize;
  touch-action: none;
  user-select: none;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.18);
  outline: none;

  &:focus-visible {
    box-shadow:
      0 0 0 4px #4fc3f7,
      0 4px 0 rgba(0, 0, 0, 0.18);
  }

  &__ghost {
    font-size: calc(var(--size) * 0.3);
    line-height: 1.1;
    font-weight: 700;
    color: #90a4ae;
  }

  &__digit {
    width: 86%;
    font-size: calc(var(--size) * 0.62);
    line-height: 1.15;
    font-weight: 800;
    text-align: center;
    color: #263238;
    background: #fffde7;
    border-top: 2px solid #b0bec5;
    border-bottom: 2px solid #b0bec5;
  }

  &--unset {
    border-style: dashed;
    border-color: #90a4ae;

    .wheel__digit {
      color: #b0bec5;
      background: #f5f5f5;
    }
  }

  &--dragging {
    cursor: grabbing;
    border-color: #0288d1;
  }

  &--wrong {
    border-color: #e53935;
    .wheel__digit {
      background: #ffebee;
      color: #c62828;
    }
  }

  &--correct {
    border-color: #43a047;
    .wheel__digit {
      background: #e8f5e9;
    }
  }

  &--disabled {
    cursor: default;
    opacity: 0.9;
  }
}
</style>
