<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div class="rows" data-rows>
        <div v-for="(r, i) in gameData.rows" :key="i" class="match-row">
          <span class="match-row__num" :data-num="i">
            <span
              v-for="(d, k) in r.number"
              :key="k"
              class="digit"
              :class="{ 'digit--under': k === r.underline }"
              >{{ d }}</span
            >
          </span>
          <span class="match-row__word">畫底線的數表示</span>
          <div
            class="slot"
            :class="{
              'slot--filled': placed[i] !== undefined,
              'slot--target': dropHint === i,
              'slot--ready': selected !== null && placed[i] === undefined,
              'slot--wrong': wrong.includes(i),
              'slot--ok': answered,
            }"
            :data-slot="i"
            @click="tapSlot(i)"
          >
            <span
              v-if="placed[i] !== undefined"
              class="ans-card ans-card--in"
              :data-card="placed[i]"
              @pointerdown.stop="startDrag($event, placed[i])"
            >
              {{ cards[placed[i]] }}
            </span>
            <span v-else class="slot__q">放卡片</span>
          </div>
        </div>
      </div>

      <div class="tray" data-tray @click="selected = null">
        <template v-for="(c, k) in cards" :key="k">
          <span
            v-if="!isPlaced(k)"
            class="ans-card"
            :class="{ 'ans-card--selected': selected === k }"
            :data-card="k"
            @pointerdown="startDrag($event, k)"
            @click.stop="tapCard(k)"
          >
            {{ c }}
          </span>
        </template>
        <span v-if="placedCount === cards.length" class="tray__done">
          卡片都放好了，按「送出答案」
        </span>
      </div>

      <p class="tip">
        點一張答案卡，再點右邊的空格；也可以直接拖過去。想不出來可以打開「計算工具」的定位板。
      </p>
      <p
        class="feedback"
        :class="{ 'feedback--ok': answered, 'feedback--hidden': !feedback }"
      >
        {{ feedback || "-" }}
      </p>
    </div>

    <div
      v-if="drag && drag.moved"
      class="ans-card ans-card--ghost"
      :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
    >
      {{ cards[drag.card] }}
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";

const DRAG_THRESHOLD = 8;
const PLACE = ["萬位", "千位", "百位", "十位", "個位"];

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 位值判別：四個五位數各有一個畫底線的數字，把四張打散的答案卡（點選或拖曳）配到對應列；四列都對才過關
// 題目 { code, rows: [{ number, underline, answer, form }] }：underline 是底線數字的索引（0＝萬位），
//   answer 是「1 個萬」這類位值語句（form: word）或「10000」這類數值（form: value）
// 「計算工具」的空白定位板由 GameConfig.placeValueBoard 提供，和作答進度無關
export default {
  name: "MA4014",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      cards: [],
      placed: {}, // 列 → 卡片編號
      selected: null,
      wrong: [],
      answered: false,
      feedback: "",
      drag: null,
      dropHint: null,
      suppressClick: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "想一想，畫底線的數分別表示多少？";
    },
    placedCount() {
      return Object.keys(this.placed).length;
    },
  },
  watch: {
    gameData: {
      handler() {
        this.cards = shuffle(this.gameData.rows.map((r) => r.answer));
        this.placed = {};
        this.selected = null;
        this.wrong = [];
        this.answered = false;
        this.feedback = "";
        this.cancelDrag();
      },
      immediate: true,
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    this.removeDragListeners();
  },
  methods: {
    isPlaced(card) {
      return Object.values(this.placed).includes(card);
    },
    slotOf(card) {
      const hit = Object.entries(this.placed).find(([, c]) => c === card);
      return hit ? Number(hit[0]) : null;
    },
    place(card, slot) {
      if (this.answered) return;
      const placed = { ...this.placed };
      const from = this.slotOf(card);
      if (from !== null) delete placed[from];
      placed[slot] = card;
      this.placed = placed;
      this.wrong = this.wrong.filter((i) => i !== slot && i !== from);
      this.feedback = "";
    },
    unplace(slot) {
      if (this.answered || this.placed[slot] === undefined) return;
      const placed = { ...this.placed };
      delete placed[slot];
      this.placed = placed;
      this.wrong = this.wrong.filter((i) => i !== slot);
      this.feedback = "";
    },
    tapCard(card) {
      if (this.answered) return;
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      this.selected = this.selected === card ? null : card;
    },
    tapSlot(slot) {
      if (this.answered) return;
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      if (this.selected !== null) {
        this.place(this.selected, slot);
        this.selected = null;
      } else {
        this.unplace(slot);
      }
    },
    slotAt(x, y) {
      const el = document
        .elementsFromPoint(x, y)
        .find((e) => e.closest?.("[data-slot]"));
      return el ? Number(el.closest("[data-slot]").dataset.slot) : null;
    },
    startDrag(event, card) {
      if (this.answered) return;
      if (event.button !== undefined && event.button !== 0) return;
      this.drag = {
        card,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        moved: false,
      };
      this.suppressClick = false;
      window.addEventListener("pointermove", this.onDrag);
      window.addEventListener("pointerup", this.endDrag);
      window.addEventListener("pointercancel", this.cancelDrag);
    },
    onDrag(event) {
      if (!this.drag) return;
      if (
        !this.drag.moved &&
        Math.hypot(
          event.clientX - this.drag.startX,
          event.clientY - this.drag.startY
        ) > DRAG_THRESHOLD
      ) {
        this.drag.moved = true;
        this.selected = null;
      }
      if (!this.drag.moved) return;
      event.preventDefault();
      this.drag.x = event.clientX;
      this.drag.y = event.clientY;
      this.dropHint = this.slotAt(event.clientX, event.clientY);
    },
    endDrag(event) {
      if (!this.drag) return;
      const { card, moved } = this.drag;
      this.cancelDrag();
      if (!moved) return;
      this.suppressClick = true;
      setTimeout(() => {
        this.suppressClick = false;
      }, 0);
      const slot = this.slotAt(event.clientX, event.clientY);
      if (slot !== null) {
        this.place(card, slot);
      } else {
        const from = this.slotOf(card);
        if (from !== null) this.unplace(from);
      }
    },
    cancelDrag() {
      this.drag = null;
      this.dropHint = null;
      this.removeDragListeners();
    },
    removeDragListeners() {
      window.removeEventListener("pointermove", this.onDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.cancelDrag);
    },
    rowText(r) {
      const n = r.number;
      return `${n.slice(0, r.underline)}[${n[r.underline]}]${n.slice(r.underline + 1)}（${PLACE[r.underline]}）`;
    },
    checkAnswer() {
      if (this.answered) return;
      const rows = this.gameData.rows;
      const empty = rows
        .map((r, i) => i)
        .filter((i) => this.placed[i] === undefined);
      if (empty.length) {
        this.wrong = empty;
        this.feedback = `還有 ${empty.length} 列沒有放卡片喔！`;
        return;
      }
      this.wrong = rows
        .map((r, i) => i)
        .filter((i) => this.cards[this.placed[i]] !== rows[i].answer);
      const isCorrect = !this.wrong.length;
      this.$emit("add-record", [
        `${this.gameData.code} ${rows
          .map((r) => `${this.rowText(r)}→${r.answer}`)
          .join("；")}`,
        rows.map((r, i) => this.cards[this.placed[i]]).join("、"),
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.selected = null;
        this.feedback = "全部配對正確！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.feedback = `紅色的 ${this.wrong.length} 列不對，看看底線的數在哪一位！`;
        this.$emit("play-effect", "WrongSound");
      }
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
  flex-direction: column;
  justify-content: center;
  gap: 0.8rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.rows {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.7rem 1.2rem;
  background-color: #ffffff;
  border-radius: 18px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.08);
}

.match-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.2rem;

  &__num {
    min-width: 9rem;
    display: inline-flex;
    justify-content: flex-end;
    font-size: 2.4rem;
    font-weight: $font-bold;
    letter-spacing: 0.1em;
    color: #263238;
  }

  &__word {
    font-size: 1.25rem;
    font-weight: $font-bold;
    color: #607d8b;
  }
}

.digit {
  padding: 0 0.04em;

  // 底線只畫在目標數字下方
  &--under {
    color: #d84315;
    text-decoration: underline;
    text-decoration-thickness: 0.12em;
    text-underline-offset: 0.18em;
  }
}

.slot {
  width: 11rem;
  height: 3.6rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #fffde7;
  border: 3px dashed #fb8c00;
  border-radius: 14px;
  cursor: pointer;

  &__q {
    font-size: 1.05rem;
    font-weight: $font-bold;
    color: #ffb74d;
  }

  &--ready {
    background-color: #fff3e0;
    border-color: #1e88e5;
  }

  &--target {
    background-color: #bbdefb;
    border-style: solid;
  }

  &--filled {
    border-style: solid;
  }

  &--wrong {
    border-color: #e53935;
    background-color: #ffebee;
    box-shadow: 0 0 0 3px #ef9a9a;
  }

  &--ok {
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.tray {
  min-height: 4.6rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 0.6rem 1rem;
  background-color: #fff8e1;
  border: 3px solid #ffe082;
  border-radius: 18px;

  &__done {
    font-size: 1.15rem;
    font-weight: $font-bold;
    color: #2e7d32;
  }
}

.ans-card {
  min-width: 8rem;
  height: 3.2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 0.8rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #ffffff;
  background-color: #7e57c2;
  border-radius: 12px;
  box-shadow: 0 4px 0 #5e35b1;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &--selected {
    background-color: #1e88e5;
    box-shadow:
      0 4px 0 #1565c0,
      0 0 0 4px #90caf9;
  }

  &--in {
    min-width: 0;
    width: 92%;
    height: 80%;
    font-size: 1.45rem;
    box-shadow: 0 3px 0 #5e35b1;
  }

  &--ghost {
    position: fixed;
    z-index: 2000;
    transform: translate(-50%, -50%);
    pointer-events: none;
    opacity: 0.92;
  }
}

.tip {
  margin: 0;
  text-align: center;
  font-size: 1rem;
  font-weight: $font-bold;
  color: #607d8b;
}

.feedback {
  align-self: center;
  margin: 0;
  padding: 0.25rem 1rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 10px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }

  &--hidden {
    visibility: hidden;
  }
}

@media (max-width: 1100px), (max-height: 760px) {
  .game-area {
    gap: 0.5rem;
  }

  .rows {
    gap: 0.35rem;
    padding: 0.5rem 0.8rem;
  }

  .match-row__num {
    font-size: 2rem;
  }

  .slot {
    height: 3.2rem;
  }

  .ans-card {
    min-width: 7rem;
    height: 2.9rem;
    font-size: 1.4rem;
  }
}
</style>
