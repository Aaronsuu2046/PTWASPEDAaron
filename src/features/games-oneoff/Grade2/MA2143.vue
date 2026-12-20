<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 左：食品、標籤、日期貼紙 -->
      <div class="left">
        <div class="product">
          <img
            :src="foodSrc"
            :alt="foodName"
            class="product__img"
            draggable="false"
          />
          <div class="label" data-label>
            <p class="label__title">{{ foodName }}</p>
            <div v-for="row in labelRows" :key="row.key" class="label__row">
              <span class="label__name">{{ row.name }}</span>
              <span v-if="row.kind === 'text'" class="label__value">{{
                row.text
              }}</span>
              <span
                v-else
                class="slot"
                :class="{
                  'slot--filled': placed !== null,
                  'slot--over': overSlot,
                  'slot--wrong': wrong,
                  'slot--correct': answered,
                }"
                data-slot
              >
                <span v-if="placed !== null" class="sticker sticker--in">{{
                  dateText(gameData.stickers[placed])
                }}</span>
                <span v-else class="slot__empty">貼在這裡</span>
              </span>
            </div>
          </div>
        </div>

        <div class="tray">
          <span class="tray__tip">把日期貼紙拖到標籤上（也可以點一下）</span>
          <div class="tray__stickers">
            <button
              v-for="(s, i) in gameData.stickers"
              :key="i"
              type="button"
              class="sticker"
              :class="{
                'sticker--used': placed === i,
                'sticker--dragging': drag && drag.i === i,
              }"
              :style="drag && drag.i === i ? dragStyle : null"
              :data-sticker="i"
              :disabled="answered"
              @pointerdown="startDrag($event, i)"
            >
              {{ dateText(s) }}
            </button>
          </div>
        </div>
      </div>

      <!-- 右：月曆，可點日期圈記 -->
      <div class="right">
        <p class="hint" data-hint>
          💡 {{ hintText }}<small>點日期可以畫圈</small>
        </p>
        <div class="calendars" :class="{ 'calendars--two': months.length > 1 }">
          <MonthCalendar
            v-for="m in months"
            :key="m"
            :year="year"
            :month="m"
            large
            clickable
            :marks="marksFor(m)"
            @day="toggleDay(m, $event)"
          />
        </div>
        <p
          v-if="feedback"
          class="feedback"
          :class="{ 'feedback--ok': answered }"
          data-feedback
        >
          {{ feedback }}
        </p>
      </div>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets } from "@/lib/get-assets.js";
import MonthCalendar from "./components/MonthCalendar.vue";

const FOODS = { toast: "吐司", cake: "蛋糕" };
const MOVE_PX = 6;

// 標籤我來貼：看月曆找出指定天數前、後的日期，把日期貼紙拖到標籤空格後按送出
// 題目 { code, find: "valid"|"mfg", known: {m,d}, days, period, stickers: [{m,d},{m,d}], answer: {m,d}, months: [月], food }
// 含首尾計日：有效日期 = 製造日期往後 days−1 天；製造日期 = 有效日期往前 days−1 天
// 月曆用 GameConfig.Year（教案示意的 2025 年星期排列）；已知日期固定圈起來並標「第 1 天」（往後數）或「第 N 天」（往前數），
// 學生可再點日期圈記輔助推算；判定只看貼到標籤上的貼紙。貼紙可以拖曳或點一下貼上，貼另一張就換掉
export default {
  name: "MA2143",
  components: { MonthCalendar },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      placed: null,
      circled: {},
      drag: null,
      overSlot: false,
      wrong: false,
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "查看月曆，找出指定天數前、後的日期。";
    },
    hintText() {
      return this.gameConfig?.Hint || "從指定日期開始圈起來。";
    },
    year() {
      return this.gameConfig?.Year || 2025;
    },
    months() {
      return this.gameData.months;
    },
    foodName() {
      return FOODS[this.gameData.food] || "食品";
    },
    foodSrc() {
      return getGameAssets("MA2143", `${this.gameData.food || "toast"}.svg`);
    },
    labelRows() {
      const { find, known, period } = this.gameData;
      const knownRow = { kind: "text", text: this.dateText(known) };
      return [
        {
          key: "mfg",
          name: "製造日期",
          ...(find === "mfg" ? { kind: "slot" } : knownRow),
        },
        { key: "period", name: "保存期限", kind: "text", text: period },
        {
          key: "valid",
          name: "有效日期",
          ...(find === "valid" ? { kind: "slot" } : knownRow),
        },
      ];
    },
    knownTag() {
      return this.gameData.find === "valid"
        ? "第 1 天"
        : `第 ${this.gameData.days} 天`;
    },
    dragStyle() {
      if (!this.drag) return null;
      return {
        transform: `translate(${this.drag.dx}px, ${this.drag.dy}px) scale(1.06)`,
      };
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    this.stopListen();
  },
  methods: {
    dateText(o) {
      return `${o.m}月${o.d}日`;
    },
    marksFor(m) {
      const marks = {};
      Object.keys(this.circled).forEach((key) => {
        const [mm, dd] = key.split("-").map(Number);
        if (mm === m) marks[dd] = { circle: true };
      });
      const { known } = this.gameData;
      if (known.m === m)
        marks[known.d] = { circle: true, label: this.knownTag };
      return marks;
    },
    toggleDay(m, d) {
      if (this.answered) return;
      const { known } = this.gameData;
      if (known.m === m && known.d === d) return;
      const key = `${m}-${d}`;
      const circled = { ...this.circled };
      if (circled[key]) delete circled[key];
      else circled[key] = true;
      this.circled = circled;
    },
    place(i) {
      if (this.answered) return;
      this.placed = i;
      this.wrong = false;
      this.feedback = "";
    },
    slotAt(x, y) {
      const el = document.elementFromPoint(x, y);
      return !!el?.closest?.("[data-slot]");
    },
    startDrag(e, i) {
      if (this.answered) return;
      e.preventDefault();
      this.drag = { i, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
      window.addEventListener("pointermove", this.onDrag);
      window.addEventListener("pointerup", this.endDrag);
      window.addEventListener("pointercancel", this.cancelDrag);
    },
    onDrag(e) {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      const moved = this.drag.moved || Math.hypot(dx, dy) > MOVE_PX;
      this.drag = { ...this.drag, dx, dy, moved };
      this.overSlot = moved && this.slotAt(e.clientX, e.clientY);
    },
    endDrag(e) {
      if (!this.drag) return;
      const { i, moved } = this.drag;
      const onSlot = this.slotAt(e.clientX, e.clientY);
      this.cancelDrag();
      // 點一下（沒拖動）直接貼上；拖動要放在空格上才算
      if (!moved || onSlot) this.place(i);
    },
    cancelDrag() {
      this.drag = null;
      this.overSlot = false;
      this.stopListen();
    },
    stopListen() {
      window.removeEventListener("pointermove", this.onDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.cancelDrag);
    },
    checkAnswer() {
      if (this.answered) return;
      if (this.placed === null) {
        this.feedback = "先把日期貼紙貼到標籤上喔！";
        return;
      }
      const { code, find, known, period, answer, stickers } = this.gameData;
      const chosen = stickers[this.placed];
      const isCorrect = chosen.m === answer.m && chosen.d === answer.d;
      const knownName = find === "valid" ? "製造日期" : "有效日期";
      const findName = find === "valid" ? "有效日期" : "製造日期";
      this.$emit("add-record", [
        `${code} ${knownName}${this.dateText(known)}、保存期限${period}，${findName}＝${this.dateText(answer)}（貼紙 ${stickers.map(this.dateText).join("／")}）`,
        this.dateText(chosen),
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.wrong = true;
      this.feedback =
        find === "valid"
          ? `從${this.dateText(known)}（第 1 天）開始往後數 ${this.gameData.days} 天，最後一天就是有效日期。`
          : `從${this.dateText(known)}（第 ${this.gameData.days} 天）開始往前數到第 1 天，就是製造日期。`;
      this.$emit("play-effect", "WrongSound");
    },
  },
};
</script>

<style scoped lang="scss">
.outer-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: $gap--small;

  .title {
    @extend .container-basic;
    justify-content: center;
    background-color: $primary-color;
    padding: $padding--small $padding--medium;
    p {
      font-size: $text-large;
      font-weight: $font-bold;
      margin: 0;
    }
  }
}

.game-area {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 0.8rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.6rem 0.8rem;
}

.left {
  flex: 0 0 38%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.product {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  background: #ffffff;
  border-radius: 18px;
  padding: 0.5rem 0.7rem 0.7rem;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.08);

  &__img {
    flex: 1;
    min-height: 0;
    max-height: 7.5rem;
    width: 100%;
    object-fit: contain;
  }
}

.label {
  width: 100%;
  background: #fffdf2;
  border: 3px solid #8d6e63;
  border-radius: 12px;
  padding: 0.35rem 0.7rem 0.5rem;

  &__title {
    margin: 0 0 0.2rem;
    text-align: center;
    font-size: 1.25rem;
    font-weight: $font-bold;
    color: #5d4037;
    border-bottom: 2px dashed #bcaaa4;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.9rem;
    font-size: 1.35rem;
    font-weight: $font-bold;
  }

  &__name {
    flex: none;
    color: #6d4c41;

    &::after {
      content: "：";
    }
  }

  &__value {
    color: #0d47a1;
  }
}

.slot {
  flex: 1;
  min-width: 0;
  min-height: 2.6rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 3px dashed #fb8c00;
  border-radius: 10px;
  background: #fff3e0;

  &__empty {
    font-size: 1rem;
    color: #bf8040;
  }

  &--over {
    border-color: #0288d1;
    background: #e1f5fe;
  }

  &--filled {
    border-style: solid;
  }

  &--wrong {
    border-color: #e53935;
    background: #ffebee;

    .sticker--in {
      background: #ffcdd2;
      border-color: #e53935;
      color: #b71c1c;
    }
  }

  &--correct {
    border-color: #43a047;
    background: #e8f5e9;
  }
}

.tray {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;

  &__tip {
    font-size: 1.05rem;
    font-weight: $font-bold;
    color: #6d4c41;
  }

  &__stickers {
    display: flex;
    gap: 1rem;
  }
}

.sticker {
  position: relative;
  z-index: 1;
  padding: 0.35rem 1rem;
  font-size: 1.55rem;
  font-weight: $font-bold;
  color: #4e342e;
  background: #fff176;
  border: 3px solid #f9a825;
  border-radius: 12px;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.15);
  cursor: grab;
  touch-action: none;
  user-select: none;
  white-space: nowrap;

  &--in {
    padding: 0.1rem 0.8rem;
    font-size: 1.35rem;
    box-shadow: none;
    cursor: default;
  }

  &--used {
    opacity: 0.45;
  }

  &--dragging {
    z-index: 50;
    cursor: grabbing;
    pointer-events: none;
    opacity: 0.9;
  }

  &:disabled {
    cursor: default;
  }
}

.right {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.hint {
  margin: 0;
  align-self: center;
  background: #fff59d;
  color: #5d4037;
  font-size: 1.2rem;
  font-weight: $font-bold;
  border-radius: 999px;
  padding: 0.1rem 1rem;

  small {
    margin-left: 0.6rem;
    font-size: 0.85rem;
    color: #8d6e63;
  }
}

.calendars {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.6rem;
  --cal-font: clamp(1rem, min(1.6vw, 2.6vh), 1.45rem);

  &--two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    --cal-font: clamp(0.85rem, min(1.15vw, 2.3vh), 1.2rem);
  }
}

.feedback {
  margin: 0;
  padding: 0.25rem 1rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 12px;
  text-align: center;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }
}

@media (max-width: 1100px) {
  .label__row {
    font-size: 1.15rem;
  }

  .sticker {
    font-size: 1.3rem;
    padding: 0.3rem 0.7rem;
  }
}
</style>
