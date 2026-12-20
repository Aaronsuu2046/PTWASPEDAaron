<template>
  <div class="month" :class="{ 'month--large': large }" :data-month="month">
    <div class="month__title">{{ month }}月</div>
    <div class="month__grid">
      <span
        v-for="(w, i) in WEEK"
        :key="`w${i}`"
        class="month__week"
        :class="{ 'month__week--holiday': i === 0 || i === 6 }"
        >{{ w }}</span
      >
      <span v-for="n in blanks" :key="`b${n}`" class="month__blank" />
      <component
        :is="clickable ? 'button' : 'span'"
        v-for="d in days"
        :key="d"
        :type="clickable ? 'button' : undefined"
        class="month__day"
        :class="{
          'month__day--holiday': isWeekend(d),
          'month__day--circled': marks[d]?.circle,
          'month__day--btn': clickable,
        }"
        :data-day="d"
        @click="clickable && $emit('day', d)"
      >
        {{ d }}
        <small v-if="marks[d]?.label" class="month__tag">{{
          marks[d].label
        }}</small>
      </component>
    </div>
  </div>
</template>

<script>
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

// 單月月曆：星期日為首欄，依真實年份排星期；週六、週日用紅字
// marks：{ 日期: { circle: 是否畫橘色圈, label: 圈下的小字（例如「第 1 天」） } }
// clickable：日期可點（發出 day 事件），讓學生在月曆上圈記
export default {
  name: "MonthCalendar",
  props: {
    year: { type: Number, required: true },
    month: { type: Number, required: true },
    large: { type: Boolean, default: false },
    clickable: { type: Boolean, default: false },
    marks: { type: Object, default: () => ({}) },
  },
  emits: ["day"],
  data() {
    return { WEEK };
  },
  computed: {
    blanks() {
      return new Date(this.year, this.month - 1, 1).getDay();
    },
    days() {
      return new Date(this.year, this.month, 0).getDate();
    },
  },
  methods: {
    isWeekend(d) {
      const w = (this.blanks + d - 1) % 7;
      return w === 0 || w === 6;
    },
  },
};
</script>

<style scoped lang="scss">
.month {
  --cell: 1fr;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 2px solid #ffcc80;
  border-radius: 10px;
  overflow: hidden;
  font-size: var(--cal-font, 0.8rem);
  line-height: 1.15;

  &__title {
    background: #ff9800;
    color: #ffffff;
    font-weight: 700;
    text-align: center;
    font-size: 1.15em;
    padding: 0.1em 0;
  }

  &__grid {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    /* 星期列＋固定 6 週，每個月一樣高、最後一週不會被切掉 */
    grid-template-rows: auto repeat(6, minmax(0, 1fr));
    min-height: 0;
    align-items: center;
    justify-items: center;
    padding: 0.2em 0.25em 0.3em;
  }

  &__week {
    font-weight: 700;
    color: #5d4037;

    &--holiday {
      color: #e53935;
    }
  }

  &__day {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
    max-width: 2.3em;
    min-width: 0;
    height: 100%;
    max-height: 2.4em;
    color: #37474f;
    font-weight: 600;
    border-radius: 999px;
    border: none;
    background: none;
    padding: 0;
    font-size: 1em;

    &--holiday {
      color: #e53935;
    }

    &--btn {
      cursor: pointer;
      &:hover {
        background: #fff3e0;
      }
    }

    &--circled {
      background: #fff3e0;
      box-shadow: inset 0 0 0 3px #fb8c00;
    }
  }

  &__tag {
    position: absolute;
    top: 100%;
    left: 50%;
    transform: translate(-50%, -0.15em);
    white-space: nowrap;
    font-size: 0.74em;
    font-weight: 700;
    color: #e65100;
    background: #fff8e1;
    border-radius: 6px;
    padding: 0 0.25em;
    z-index: 1;
  }

  &--large {
    border-width: 3px;
    border-radius: 14px;
  }
}
</style>
