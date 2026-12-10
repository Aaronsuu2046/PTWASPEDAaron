<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 數列：八格同一列，箭頭表示順序 -->
      <div class="seq" data-seq>
        <template v-for="(v, i) in gameData.sequence" :key="i">
          <div
            v-if="isBlank(i)"
            class="cell cell--blank"
            :class="{
              'cell--filled': placed[i] !== undefined,
              'cell--target': dropHint === i,
              'cell--ready': selected !== null && placed[i] === undefined,
              'cell--wrong': wrong.includes(i),
              'cell--ok': answered,
            }"
            :data-slot="i"
            @click="tapSlot(i)"
          >
            <span
              v-if="placed[i] !== undefined"
              class="num-card num-card--in"
              :data-card="placed[i]"
              @pointerdown.stop="startDrag($event, placed[i])"
            >
              {{ cards[placed[i]] }}
            </span>
            <span v-else class="cell__q">?</span>
          </div>
          <div v-else class="cell cell--given" :data-given="i">{{ v }}</div>
          <svg
            v-if="i < gameData.sequence.length - 1"
            class="arrow"
            viewBox="0 0 30 20"
            aria-hidden="true"
          >
            <path d="M2 10 H24 M17 3 L26 10 L17 17" />
          </svg>
        </template>
      </div>

      <!-- 答案卡 -->
      <div class="tray" data-tray @click="returnSelected">
        <span class="tray__label">數字卡</span>
        <template v-for="(c, k) in cards" :key="k">
          <span
            v-if="!isPlaced(k)"
            class="num-card"
            :class="{ 'num-card--selected': selected === k }"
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
        點一張數字卡，再點空格；也可以直接拖過去。點空格裡的卡片可以拿回來。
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
      class="num-card num-card--ghost"
      :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
    >
      {{ cards[drag.card] }}
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";

const DRAG_THRESHOLD = 8;

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 累加、累減：同一列八格，題庫標出的四格挖空，用四張打散的數字卡（點選或拖曳）填入；四格都對才過關
// 題目 { code, step, sequence: [8 個數], blanks: [挖空的格位 0～7] }；step 用來核對題庫（遞增為正、遞減為負）
export default {
  name: "MA4013",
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
      placed: {}, // 格位 → 卡片編號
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
      return this.introText?.Content || "按照順序填填看";
    },
    placedCount() {
      return Object.keys(this.placed).length;
    },
  },
  watch: {
    gameData: {
      handler() {
        const q = this.gameData;
        this.cards = shuffle(q.blanks.map((i) => q.sequence[i]));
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
    isBlank(i) {
      return this.gameData.blanks.includes(i);
    },
    isPlaced(card) {
      return Object.values(this.placed).includes(card);
    },
    slotOf(card) {
      const hit = Object.entries(this.placed).find(([, c]) => c === card);
      return hit ? Number(hit[0]) : null;
    },
    // 卡片放進格位：原本在別格就搬過去，格位原本的卡片退回卡片區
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
    returnSelected() {
      this.selected = null;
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
        // 拖到空格以外：從格子拖出來的卡片退回卡片區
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
    checkAnswer() {
      if (this.answered) return;
      const q = this.gameData;
      const empty = q.blanks.filter((i) => this.placed[i] === undefined);
      if (empty.length) {
        this.wrong = empty;
        this.feedback = `還有 ${empty.length} 個空格沒有放卡片喔！`;
        return;
      }
      this.wrong = q.blanks.filter(
        (i) => this.cards[this.placed[i]] !== q.sequence[i]
      );
      const isCorrect = !this.wrong.length;
      const show = (fill) =>
        q.sequence
          .map((v, i) => (this.isBlank(i) ? `[${fill(i)}]` : String(v)))
          .join("→");
      this.$emit("add-record", [
        `${q.code} 每次${q.step > 0 ? "加" : "減"} ${Math.abs(q.step)}：${show(
          (i) => q.sequence[i]
        )}`,
        show((i) => this.cards[this.placed[i]]),
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.selected = null;
        this.feedback = "全部放對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.feedback = `紅色的 ${this.wrong.length} 格不對，看看前後的數，再換換看！`;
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
  gap: 1.2rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.seq {
  display: flex;
  align-items: center;
  padding: 1.2rem 0.8rem;
  background-color: #ffffff;
  border-radius: 18px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.08);
}

.cell {
  flex: 1;
  min-width: 0;
  height: 4.6rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.55rem;
  font-weight: $font-bold;
  border-radius: 14px;

  &--given {
    color: #263238;
    background-color: #e3f2fd;
    border: 3px solid #90caf9;
  }

  &--blank {
    background-color: #fffde7;
    border: 3px dashed #fb8c00;
    cursor: pointer;
  }

  &__q {
    font-size: 1.8rem;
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

.arrow {
  flex: none;
  width: 1.6rem;
  height: 1.1rem;
  fill: none;
  stroke: #fb8c00;
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.tray {
  min-height: 5.2rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 0.8rem 1rem;
  background-color: #fff8e1;
  border: 3px solid #ffe082;
  border-radius: 18px;

  &__label {
    font-size: 1.2rem;
    font-weight: $font-bold;
    color: #6d4c41;
  }

  &__done {
    font-size: 1.15rem;
    font-weight: $font-bold;
    color: #2e7d32;
  }
}

.num-card {
  min-width: 7rem;
  height: 3.6rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 0.6rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #ffffff;
  background-color: #43a047;
  border-radius: 12px;
  box-shadow: 0 4px 0 #2e7d32;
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
    height: 82%;
    padding: 0;
    font-size: 1.4rem;
    box-shadow: 0 3px 0 #2e7d32;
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
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #607d8b;
}

.feedback {
  align-self: center;
  margin: 0;
  padding: 0.3rem 1rem;
  font-size: 1.2rem;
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

@media (max-width: 1100px) {
  .seq {
    padding: 1rem 0.4rem;
  }

  .cell {
    height: 4rem;
    font-size: 1.15rem;
    border-width: 2px;
  }

  .arrow {
    width: 1.1rem;
  }

  .num-card {
    min-width: 6rem;
    font-size: 1.4rem;

    &--in {
      min-width: 0;
      font-size: 1.1rem;
    }
  }
}
</style>
