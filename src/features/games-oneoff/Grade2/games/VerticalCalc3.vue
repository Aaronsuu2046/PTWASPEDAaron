<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>

      <!-- 橫式：每個數字和符號都是一張卡，拖到（或點一下再點格子）右邊的直式 -->
      <div class="equation" data-equation>
        <template v-for="(group, g) in eqGroups" :key="g">
          <button
            v-for="tile in group"
            :key="tile.id"
            type="button"
            class="tile"
            :class="{
              'tile--op': tile.id === 'op',
              'tile--used': isPlaced(tile.id),
              'tile--selected': selected === tile.id,
              'tile--lifted': drag && drag.id === tile.id && drag.moved,
            }"
            :data-tile="tile.id"
            :data-digit="tile.text"
            :aria-label="tile.id === 'op' ? '符號' : `數字 ${tile.text}`"
            @pointerdown="startDrag($event, tile.id)"
            @pointermove="onDrag"
            @pointerup="endDrag"
            @pointercancel="cancelDrag"
            @click="onTileClick(tile.id)"
          >
            {{ tile.text }}
          </button>
          <span v-if="g === 0" class="equation__gap" />
        </template>
        <span class="equation__eq">＝</span>
        <button
          type="button"
          class="cell cell--answer cell--hans"
          :class="inputClass('hans')"
          data-input="hans"
          data-pad-field
          aria-label="橫式的答案"
          @click="activate($event, 'hans')"
        >
          {{ values.hans ?? "" }}
        </button>
      </div>

      <div class="work">
        <div class="guide">
          <p class="step">① 把數字和符號拖到直式（或點一下再點格子）</p>
          <p class="step">② 由個位開始，用直式算出結果</p>
          <p class="step">③ 把答案填進橫式的 □</p>
          <p class="step step--hint">
            上方的{{ markName }}格可以幫忙記，不計分。
          </p>
          <p
            class="feedback"
            :class="{
              'feedback--ok': answered,
              'feedback--hidden': !feedback,
            }"
          >
            {{ feedback || "-" }}
          </p>
        </div>

        <!-- 直式：第 0 欄放符號，後面是百、十、個位 -->
        <div class="form" data-pad-avoid>
          <div class="form__row form__heads">
            <span />
            <span v-for="h in HEADS" :key="h">{{ h }}</span>
          </div>
          <div class="form__row form__row--mark">
            <span class="mark-label">{{ markName }}</span>
            <template v-for="col in 3" :key="`m${col}`">
              <button
                v-if="col < 3"
                type="button"
                class="cell cell--mark"
                :class="inputClass(`mark${col}`)"
                :data-input="`mark${col}`"
                data-pad-field
                :aria-label="`${HEADS[col - 1]}上方的${markName}輔助格`"
                @click="activate($event, `mark${col}`)"
              >
                {{ values[`mark${col}`] ?? "" }}
              </button>
              <span v-else />
            </template>
          </div>
          <div v-for="row in 2" :key="`r${row}`" class="form__row">
            <span
              class="cell cell--op"
              :class="{
                'cell--drop': row === 2,
                'cell--target': row === 2 && dropHint === 'op',
                'cell--wrong': row === 2 && wrongCells.includes('op'),
              }"
              :data-cell="row === 2 ? 'op' : null"
              @click="row === 2 && tapCell('op')"
            >
              <span
                v-if="row === 2 && grid.op"
                class="placed placed--op"
                :data-placed="grid.op"
                @pointerdown.stop="startDrag($event, grid.op)"
                @pointermove="onDrag"
                @pointerup="endDrag"
                @pointercancel="cancelDrag"
                @click.stop="tapPlaced('op')"
                >{{ OP_SHOW }}</span
              >
            </span>
            <span
              v-for="col in 3"
              :key="`r${row}c${col}`"
              class="cell cell--digit cell--drop"
              :class="{
                'cell--target': dropHint === `r${row}c${col}`,
                'cell--wrong': wrongCells.includes(`r${row}c${col}`),
                'cell--struck': isStruck(row, col),
              }"
              :data-cell="`r${row}c${col}`"
              @click="tapCell(`r${row}c${col}`)"
            >
              <span
                v-if="grid[`r${row}c${col}`]"
                class="placed"
                :data-placed="grid[`r${row}c${col}`]"
                @pointerdown.stop="startDrag($event, grid[`r${row}c${col}`])"
                @pointermove="onDrag"
                @pointerup="endDrag"
                @pointercancel="cancelDrag"
                @click.stop="tapPlaced(`r${row}c${col}`)"
                >{{ textOf(grid[`r${row}c${col}`]) }}</span
              >
            </span>
          </div>
          <div class="form__line" />
          <!-- 結果列：個位 → 十位 → 百位依序開放 -->
          <div class="form__row">
            <span />
            <button
              v-for="col in 3"
              :key="`a${col}`"
              type="button"
              class="cell cell--answer"
              :class="[
                inputClass(`ans${col}`),
                { 'cell--locked': !ansOpen(col) },
              ]"
              :data-input="`ans${col}`"
              :data-open="ansOpen(col)"
              data-pad-field
              :aria-label="`結果的${HEADS[col - 1]}`"
              @click="activate($event, `ans${col}`)"
            >
              {{ values[`ans${col}`] ?? "" }}
            </button>
          </div>
        </div>
      </div>

      <FieldPad
        :field="active && !answered ? activeEl : null"
        @press="press"
        @close="closePad"
      />
    </div>

    <div
      v-if="drag && drag.moved"
      class="tile drag-ghost"
      :class="{ 'tile--op': drag.id === 'op' }"
      :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
    >
      {{ textOf(drag.id) }}
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import FieldPad from "../../Grade4/games/Common/FieldPad.vue";

const HEADS = ["百位", "十位", "個位"];
const DRAG_THRESHOLD = 8;
const MAX = { hans: 3, mark1: 2, mark2: 2 };
const DIGIT_CELLS = ["r1c1", "r1c2", "r1c3", "r2c1", "r2c2", "r2c3"];

// 三位數加減法：橫式轉直式與計算（GameConfig.Op＝"+" 加法、"-" 減法）
// 題目 { code, a, b, answer }（a、b 為二或三位數）
// ① 橫式裡每個數字和符號都是一張卡：第一個數放第一列、第二個數放第二列、符號放第二列左邊，個位對個位；
//    兩位數的百位空著，原有的 0 也要放。放錯可以拖走或點一下拿回，相同的數字卡可以互換
// ② 結果列由個位、十位到百位依序開放；結果前面沒有的位要空著
// ③ 橫式的 □ 也要填答案；送出時直式位置、直式結果、橫式答案都要對
// 百位、十位上方的進位／退位格只是輔助，不計分（減法填了會把上面的數字畫線）
export default {
  name: "VerticalCalc3",
  components: { FieldPad },
  props: {
    gameData: { type: Object, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      HEADS,
      // 直式格子 → 卡片 id（a0、a1…、op、b0…）
      grid: {},
      selected: null,
      drag: null,
      dropHint: null,
      suppressClick: false,
      values: {},
      active: null,
      activeEl: null,
      wrongCells: [],
      wrongKeys: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    isSub() {
      return this.gameConfig?.Op === "-";
    },
    OP_SHOW() {
      return this.isSub ? "－" : "＋";
    },
    markName() {
      return this.isSub ? "退位" : "進位";
    },
    gameIntroText() {
      return this.introText?.Content || "拖移數字與符號，完成直式";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    aDigits() {
      return String(this.gameData.a).split("");
    },
    bDigits() {
      return String(this.gameData.b).split("");
    },
    // 橫式分兩組顯示：第一個數｜符號與第二個數
    eqGroups() {
      return [
        this.aDigits.map((d, i) => ({ id: `a${i}`, text: d })),
        [
          { id: "op", text: this.OP_SHOW },
          ...this.bDigits.map((d, i) => ({ id: `b${i}`, text: d })),
        ],
      ];
    },
    // 正確的直式：每格應該出現的數字（空字串＝空著）
    expectedGrid() {
      const row = (digits) => {
        const pad = Array(3 - digits.length).fill("");
        return [...pad, ...digits];
      };
      const r1 = row(this.aDigits);
      const r2 = row(this.bDigits);
      const out = { op: this.OP_SHOW };
      [1, 2, 3].forEach((c) => {
        out[`r1c${c}`] = r1[c - 1];
        out[`r2c${c}`] = r2[c - 1];
      });
      return out;
    },
    expectedAns() {
      const n = this.gameData.answer;
      return {
        ans1: n >= 100 ? String(Math.floor(n / 100)) : "",
        ans2: n >= 10 ? String(Math.floor(n / 10) % 10) : "",
        ans3: String(n % 10),
      };
    },
    allPlaced() {
      const total = this.aDigits.length + this.bDigits.length + 1;
      return Object.values(this.grid).filter(Boolean).length === total;
    },
  },
  watch: {
    gameData() {
      this.reset();
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    reset() {
      this.grid = {};
      this.selected = null;
      this.drag = null;
      this.dropHint = null;
      this.values = {};
      this.closePad();
      this.wrongCells = [];
      this.wrongKeys = [];
      this.answered = false;
      this.feedback = "";
    },
    textOf(id) {
      if (!id) return "";
      if (id === "op") return this.OP_SHOW;
      const digits = id[0] === "a" ? this.aDigits : this.bDigits;
      return digits[Number(id.slice(1))];
    },
    cellOf(id) {
      return Object.keys(this.grid).find((k) => this.grid[k] === id) || null;
    },
    isPlaced(id) {
      return this.cellOf(id) !== null;
    },
    // 減法：上方填了退位輔助，就把被減數那一位畫線
    isStruck(row, col) {
      return this.isSub && row === 1 && col < 3 && !!this.values[`mark${col}`];
    },

    // ── 放卡片 ──
    place(id, cell) {
      if (this.answered || !id || !cell) return false;
      if ((id === "op") !== (cell === "op")) {
        this.feedback =
          id === "op" ? "符號要放在第二列左邊的格子。" : "數字要放在數字格裡。";
        return false;
      }
      const grid = { ...this.grid };
      const from = this.cellOf(id);
      const other = grid[cell];
      if (from) delete grid[from];
      grid[cell] = id;
      // 目標格原本有卡：換到原來的位置，沒有原位置就退回橫式
      if (other && other !== id && from) grid[from] = other;
      this.grid = grid;
      this.wrongCells = [];
      this.feedback = "";
      return true;
    },
    removeFrom(cell) {
      if (this.answered) return;
      const grid = { ...this.grid };
      delete grid[cell];
      this.grid = grid;
      this.wrongCells = [];
    },
    onTileClick(id) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      if (this.answered) return;
      // 已經放進直式的卡：點橫式上那張就拿回來
      const from = this.cellOf(id);
      if (from) {
        this.removeFrom(from);
        if (this.selected === id) this.selected = null;
        return;
      }
      this.selected = this.selected === id ? null : id;
    },
    tapCell(cell) {
      if (this.answered || !this.selected) return;
      if (this.place(this.selected, cell)) this.selected = null;
    },
    // 點直式裡的卡：有選卡就放到這一格（互換），否則拿回橫式
    tapPlaced(cell) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      if (this.answered) return;
      if (this.selected && this.selected !== this.grid[cell]) {
        this.tapCell(cell);
        return;
      }
      this.selected = null;
      this.removeFrom(cell);
    },

    // ── 拖曳 ──
    startDrag(event, id) {
      if (this.answered) return;
      if (event.button !== undefined && event.button !== 0) return;
      this.suppressClick = false;
      this.drag = {
        id,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        moved: false,
      };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    cellAt(event) {
      const el = document.elementFromPoint(event.clientX, event.clientY);
      return el?.closest("[data-cell]")?.dataset.cell || null;
    },
    onDrag(event) {
      if (!this.drag) return;
      this.drag.x = event.clientX;
      this.drag.y = event.clientY;
      if (
        !this.drag.moved &&
        Math.hypot(
          event.clientX - this.drag.startX,
          event.clientY - this.drag.startY
        ) > DRAG_THRESHOLD
      )
        this.drag.moved = true;
      if (this.drag.moved) this.dropHint = this.cellAt(event);
    },
    endDrag(event) {
      if (!this.drag) return;
      const { id, moved } = this.drag;
      this.drag = null;
      this.dropHint = null;
      if (!moved) return;
      this.suppressClick = true;
      setTimeout(() => {
        this.suppressClick = false;
      }, 0);
      this.selected = null;
      const cell = this.cellAt(event);
      if (cell) this.place(id, cell);
      else {
        // 從直式拖到外面：拿回橫式
        const from = this.cellOf(id);
        if (from) this.removeFrom(from);
      }
    },
    cancelDrag() {
      this.drag = null;
      this.dropHint = null;
    },

    // ── 小鍵盤 ──
    ansOpen(col) {
      if (col === 3) return true;
      return !!this.values[`ans${col + 1}`] && this.ansOpen(col + 1);
    },
    inputClass(key) {
      return {
        "cell--active": this.active === key && !this.answered,
        "cell--wrong": this.wrongKeys.includes(key),
        "cell--correct": this.answered,
      };
    },
    activate(event, key) {
      if (this.answered) return;
      const m = /^ans(\d)$/.exec(key);
      if (m && !this.ansOpen(Number(m[1]))) {
        this.feedback = "結果要從個位開始填，依序填十位、百位喔！";
        return;
      }
      this.active = key;
      this.activeEl = event.currentTarget;
    },
    closePad() {
      this.active = null;
      this.activeEl = null;
    },
    press(key) {
      if (this.answered || !this.active) return;
      const k = this.active;
      const max = MAX[k] || 1;
      const values = { ...this.values };
      const cur = values[k] || "";
      if (key === "clear") delete values[k];
      else if (key === "←") {
        if (cur.length > 1) values[k] = cur.slice(0, -1);
        else delete values[k];
      } else if (/^\d$/.test(key)) {
        if (max === 1) values[k] = key;
        else if (cur.length < max) values[k] = cur === "0" ? key : cur + key;
      }
      this.values = values;
      this.wrongKeys = this.wrongKeys.filter((w) => w !== k);
      this.feedback = "";
    },

    // ── 送出 ──
    formText() {
      const row = (r) =>
        [1, 2, 3].map((c) => this.textOf(this.grid[`r${r}c${c}`]) || "_");
      return `${row(1).join("")}／${this.grid.op ? this.OP_SHOW : "_"}${row(2).join("")}`;
    },
    resultText(pick) {
      return [1, 2, 3].map((c) => pick(`ans${c}`) || "_").join("");
    },
    checkAnswer() {
      if (this.answered) return;
      const { code, a, b, answer } = this.gameData;
      if (!this.allPlaced) {
        this.feedback = "先把橫式的數字和符號都拖到直式喔！";
        return;
      }
      const exp = this.expectedAns;
      const needed = ["ans3", "ans2", "ans1"].filter((k) => exp[k] !== "");
      const empty = [...needed, "hans"].filter((k) => !this.values[k]);
      if (empty.length) {
        this.wrongKeys = empty;
        this.feedback = "直式的結果和橫式的 □ 都要填喔！";
        return;
      }
      this.wrongCells = ["op", ...DIGIT_CELLS].filter((cell) => {
        const id = this.grid[cell];
        const shown = id ? this.textOf(id) : "";
        return shown !== this.expectedGrid[cell];
      });
      this.wrongKeys = ["ans1", "ans2", "ans3"].filter(
        (k) => (this.values[k] || "") !== exp[k]
      );
      if (Number(this.values.hans) !== answer) this.wrongKeys.push("hans");
      const isCorrect = !this.wrongCells.length && !this.wrongKeys.length;
      const marks = [1, 2].map((c) => this.values[`mark${c}`] || "_");
      this.$emit("add-record", [
        `${code} ${a}${this.OP_SHOW}${b}＝${answer}`,
        `直式 ${this.formText()}，結果 ${this.resultText((k) => this.values[k])}；橫式 ${this.values.hans}；${this.markName}格 ${marks.join("、")}`,
        isCorrect ? "正確" : "錯誤",
      ]);
      this.closePad();
      if (isCorrect) {
        this.answered = true;
        this.selected = null;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      const tips = [];
      if (this.wrongCells.length)
        tips.push("第一個數放上面、第二個數放下面，個位對齊個位");
      if (this.wrongKeys.includes("ans1") && exp.ans1 === "")
        tips.push("結果前面沒有的位要空著");
      else if (this.wrongKeys.some((k) => k.startsWith("ans")))
        tips.push("再算一次紅色的格子");
      if (this.wrongKeys.includes("hans"))
        tips.push("橫式的答案要和直式的結果一樣");
      this.feedback = `紅色的地方不對喔！${tips.join("；")}。`;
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
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.tip {
  margin: 0;
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #6d4c41;
}

.equation {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.5rem 1.2rem;
  background-color: #ffffff;
  border-radius: 18px;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.08);

  &__gap {
    width: 0.4rem;
  }

  &__eq {
    margin: 0 0.3rem;
    font-size: 2.6rem;
    font-weight: $font-bold;
    color: #333333;
  }
}

.work {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2rem;
}

.guide {
  flex: 0 1 26rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.step {
  margin: 0;
  font-size: 1.25rem;
  font-weight: $font-bold;
  color: #5d4037;

  &--hint {
    font-size: 1.05rem;
    font-weight: normal;
    color: #8d6e63;
  }
}

.tile {
  min-width: 3.6rem;
  height: 4rem;
  padding: 0 0.4rem;
  font-size: 2.4rem;
  font-weight: $font-bold;
  color: #ffffff;
  background-color: #1e88e5;
  border: none;
  border-radius: 12px;
  box-shadow: 0 5px 0 #1565c0;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &--op {
    background-color: #fb8c00;
    box-shadow: 0 5px 0 #e65100;
  }

  &--used {
    color: #90a4ae;
    background-color: #eceff1;
    box-shadow: 0 5px 0 #cfd8dc;
    cursor: pointer;
  }

  &--selected {
    outline: 5px solid #ffeb3b;
  }

  &--lifted {
    opacity: 0.35;
  }
}

.drag-ghost {
  position: fixed;
  z-index: 2000;
  transform: translate(-50%, -50%);
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.6rem 1rem;
  background-color: #ffffff;
  border-radius: 18px;

  &__row {
    display: grid;
    grid-template-columns: 3.6rem repeat(3, 4.2rem);
    gap: 0.4rem;
    align-items: center;
    justify-items: center;
  }

  &__heads span {
    font-size: 1.2rem;
    font-weight: $font-bold;
    color: #5d4037;
  }

  &__line {
    height: 5px;
    margin: 0.1rem 0;
    background-color: #424242;
    border-radius: 3px;
  }
}

.mark-label {
  font-size: 1rem;
  font-weight: $font-bold;
  color: #8d6e63;
}

.cell {
  width: 4.2rem;
  height: 4.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  font-size: 2.4rem;
  font-weight: $font-bold;
  color: #263238;
  background-color: #fafafa;
  border: 3px dashed #b0bec5;
  border-radius: 12px;
  touch-action: manipulation;

  &--op {
    width: 3.6rem;
    border-color: transparent;
    background-color: transparent;
  }

  &--drop {
    cursor: pointer;
  }

  &--op.cell--drop {
    border-color: #ffcc80;
    background-color: #fff8e1;
  }

  &--mark {
    width: 3.4rem;
    height: 2.6rem;
    font-size: 1.5rem;
    color: #d84315;
    background-color: #fff3e0;
    border-color: #ffab91;
    cursor: pointer;
  }

  &--answer {
    color: #0d47a1;
    background-color: #fffde7;
    border: 4px dashed #fb8c00;
    cursor: pointer;
  }

  &--hans {
    width: 6rem;
    height: 4rem;
  }

  &--locked {
    background-color: #eeeeee;
    border-color: #bdbdbd;
    cursor: not-allowed;
  }

  &--struck .placed {
    text-decoration: line-through;
    text-decoration-color: #e53935;
    text-decoration-thickness: 4px;
  }

  &--target {
    border-style: solid;
    border-color: #1e88e5;
    background-color: #e3f2fd;
  }

  &--active {
    border-style: solid;
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px #90caf9;
  }

  &--wrong {
    border-style: solid;
    border-color: #e53935;
    background-color: #ffebee;
  }

  &--correct {
    border-style: solid;
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.placed {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &--op {
    color: #e65100;
  }
}

.feedback {
  margin: 0;
  padding: 0.3rem 1rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 12px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }

  &--hidden {
    visibility: hidden;
  }
}

@media (max-width: 1100px), (max-height: 760px) {
  .tile {
    min-width: 3rem;
    height: 3.4rem;
    font-size: 2rem;
  }

  .equation__eq {
    font-size: 2.1rem;
  }

  .step {
    font-size: 1.1rem;
  }

  .form__row {
    grid-template-columns: 3rem repeat(3, 3.6rem);
  }

  .cell {
    width: 3.6rem;
    height: 3.6rem;
    font-size: 2rem;

    &--op {
      width: 3rem;
    }

    &--mark {
      width: 3rem;
      height: 2.3rem;
      font-size: 1.3rem;
    }

    &--hans {
      width: 5.2rem;
      height: 3.4rem;
    }
  }
}
</style>
