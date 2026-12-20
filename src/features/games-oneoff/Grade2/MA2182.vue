<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="question" data-question>{{ gameData.text }}</p>
      <p class="tip" data-hint>💡 {{ hintText }}</p>

      <div class="main">
        <!-- 左：還沒分的物品（第 1～3 關一個一個排開；第 4、5 關是一堆，顯示餘量） -->
        <div class="supply">
          <div
            class="pool"
            :class="{ 'pool--hover': hover === 'pool' }"
            data-drop="pool"
          >
            <template v-if="isPile">
              <button
                v-if="pool.length"
                type="button"
                class="pile"
                :class="[
                  dragClass(pool[0]),
                  { 'pile--selected': selected && selected.kind === 'pool' },
                ]"
                :style="dragStyle(pool[0])"
                data-pile
                @pointerdown="startDrag($event, 'pool', pool[0])"
              >
                <img
                  v-for="k in Math.min(pool.length, 3)"
                  :key="k"
                  :src="img(gameData.item)"
                  alt=""
                  draggable="false"
                  :style="{
                    transform: `translate(${(k - 2) * 14}px, ${(2 - k) * 6}px)`,
                  }"
                />
              </button>
              <span v-else class="pool__empty">都分完了！</span>
            </template>
            <template v-else>
              <button
                v-for="id in pool"
                :key="id"
                type="button"
                class="item"
                :class="[
                  `item--${gameData.item}`,
                  dragClass(id),
                  { 'item--selected': selected && selected.id === id },
                ]"
                :style="dragStyle(id)"
                :data-item="id"
                @pointerdown="startDrag($event, 'pool', id)"
              >
                <img :src="img(gameData.item)" alt="" draggable="false" />
              </button>
              <span v-if="!pool.length" class="pool__empty">都分完了！</span>
            </template>
          </div>
          <span class="pool__count" data-remaining
            >還有 {{ pool.length }} {{ gameData.unit }}</span
          >
          <span class="pool__tip">拖過去，或點一下再點要給的地方</span>
          <button type="button" class="reset" data-reset @click="reset">
            ↺ 全部重來
          </button>
        </div>

        <!-- 右：每個人／容器 -->
        <div
          ref="work"
          class="work"
          :class="`work--${gameData.receiver}`"
          :style="workStyle"
        >
          <div
            v-for="(share, r) in shares"
            :key="r"
            class="recv"
            :class="[
              `recv--${gameData.receiver}`,
              {
                'recv--hover': hover === `r${r}`,
                'recv--target': !!selected,
              },
            ]"
            :data-drop="`r${r}`"
            :data-recv="r"
            :data-count="share.length"
            @click="placeSelected(r)"
          >
            <div class="recv__head">
              <img
                v-if="gameData.receiver === 'kid'"
                :src="img(`kid${(r % 4) + 1}`)"
                alt=""
                class="recv__kid"
                draggable="false"
              />
              <img
                v-if="gameData.receiver === 'flag'"
                :src="img('flag')"
                alt=""
                class="recv__flag"
                draggable="false"
              />
              <span class="recv__no">{{ recvLabel(r) }}</span>
            </div>
            <div class="recv__box" :style="boxStyle">
              <img
                v-if="boxBg"
                :src="img(boxBg)"
                alt=""
                class="recv__bg"
                draggable="false"
              />
              <div class="recv__items" :style="gridStyle">
                <button
                  v-for="id in share"
                  :key="id"
                  type="button"
                  class="item item--in"
                  :class="dragClass(id)"
                  :style="dragStyle(id)"
                  :data-placed="id"
                  @pointerdown.stop="startDrag($event, 'placed', id, r)"
                  @click.stop
                >
                  <img :src="img(gameData.item)" alt="" draggable="false" />
                </button>
              </div>
            </div>
            <span class="recv__count">{{ share.length }}</span>
          </div>
        </div>
      </div>

      <div class="bottom">
        <p class="status" data-status>{{ statusText }}</p>
        <p class="answer-line">
          {{ gameData.prefix }}
          <button
            type="button"
            class="ans"
            :class="{
              'ans--active': active && !answered,
              'ans--wrong': wrongAnswer,
              'ans--correct': answered,
            }"
            data-key="ans"
            data-pad-field
            @click="activate"
          >
            {{ value }}
          </button>
          {{ gameData.unit }}
        </p>
        <p
          v-if="feedback"
          class="feedback"
          :class="{ 'feedback--ok': answered }"
          data-feedback
        >
          {{ feedback }}
        </p>
      </div>

      <FieldPad
        :field="active && !answered ? activeEl : null"
        @press="press"
        @close="closePad"
      />
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets } from "@/lib/get-assets.js";
import FieldPad from "../Grade4/games/Common/FieldPad.vue";

const MOVE_PX = 6;
const MAX_LENGTH = 2;
const BOX_BG = { kid: "tray", basket: "basket", plate: "plate", flag: "" };

// 分一分一樣多－平均分配
// 題目 { code, text, mode: pool|pile, item, receiver: kid|basket|plate|flag, receiverName, count, total, answer, unit, prefix }
// 第 1、2 關：count 個人（kid1～kid4 輪用，加編號），每人前面一個托盤；第 3 關籃子；第 4 關盤子；第 5 關各隊旗子（加隊號）
// pool：物品一個一個排開；pile：一堆物品顯示餘量，每次拿一個。物品可拖到人／容器，也可點一下再點目的地；
// 已分的點一下就移回，拖到別人那裡就改放；可全部重來。第 4、5 關每份都一樣多時才顯示「每份數量 × 份數 ＝ 已分總數」
// 全部分完且每份一樣多，再填每份數量
export default {
  name: "MA2182",
  components: { FieldPad },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      pool: Array.from({ length: this.gameData.total }, (_, i) => i),
      shares: Array.from({ length: this.gameData.count }, () => []),
      selected: null,
      drag: null,
      hover: null,
      value: "",
      active: false,
      activeEl: null,
      wrongAnswer: false,
      answered: false,
      feedback: "",
      workW: 600,
      workH: 320,
    };
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content ||
        "把物品分給每一個人（或容器），讓大家拿到的一樣多。"
      );
    },
    hintText() {
      return this.gameConfig?.Hint || "一個一個分，看看有沒有一樣多。";
    },
    isPile() {
      return this.gameData.mode === "pile";
    },
    boxBg() {
      return BOX_BG[this.gameData.receiver];
    },
    // 每份最多能放的格子（答案再多兩格，放錯時也排得下）
    cols() {
      const n = this.gameData.answer + 2;
      if (n <= 4) return 2;
      return 3;
    },
    gridStyle() {
      return { gridTemplateColumns: `repeat(${this.cols}, var(--item))` };
    },
    boxStyle() {
      const rows = Math.ceil((this.gameData.answer + 2) / this.cols);
      return { "--rows": rows, "--cols": this.cols };
    },
    // 人／容器的排法：5 隊排一列，6 個排 3×2
    perRow() {
      const n = this.gameData.count;
      if (n <= 5) return n;
      return 3;
    },
    recvRows() {
      return Math.ceil(this.gameData.count / this.perRow);
    },
    itemRows() {
      return Math.ceil((this.gameData.answer + 2) / this.cols);
    },
    // 依工作區實際大小算物品大小，最多 9 個（＋2 格）也不會重疊或超出
    sizes() {
      const pad = 14;
      const gap = 10;
      const cellW =
        (this.workW - pad * 2 - gap * (this.perRow - 1)) / this.perRow;
      const cellH =
        (this.workH - pad * 2 - gap * (this.recvRows - 1)) / this.recvRows;
      const kid = this.gameData.receiver === "kid";
      const head = kid ? Math.max(30, Math.min(66, cellH * 0.32)) : 40;
      const extra = this.gameData.receiver === "plate" ? 42 : 24;
      const item = Math.floor(
        Math.max(
          14,
          Math.min(
            40,
            (cellW - extra - 12) / this.cols,
            (cellH - head - extra - 16) / this.itemRows
          )
        )
      );
      return { item, head };
    },
    workStyle() {
      return {
        "--item": `${this.sizes.item}px`,
        "--head": `${this.sizes.head}px`,
        gridTemplateColumns: `repeat(${this.perRow}, minmax(0, 1fr))`,
      };
    },
    placed() {
      return this.shares.reduce((t, s) => t + s.length, 0);
    },
    equal() {
      const k = this.shares[0].length;
      return k > 0 && this.shares.every((s) => s.length === k);
    },
    statusText() {
      const { count, unit } = this.gameData;
      if (this.isPile) {
        if (this.equal) {
          const k = this.shares[0].length;
          return `${k} × ${count} ＝ ${k * count}（已經分了 ${this.placed} ${unit}）`;
        }
        return `已經分了 ${this.placed} ${unit}${this.placed ? "，還沒分得一樣多" : ""}`;
      }
      return `已經分了 ${this.placed} ${unit}，還有 ${this.pool.length} ${unit}`;
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  mounted() {
    this.measure();
    this.observer = new ResizeObserver(() => this.measure());
    this.observer.observe(this.$refs.work);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    this.stopListen();
    this.observer?.disconnect();
  },
  methods: {
    img(name) {
      return getGameAssets("MA2182", `${name}.png`);
    },
    measure() {
      const el = this.$refs.work;
      if (!el) return;
      this.workW = el.clientWidth;
      this.workH = el.clientHeight;
    },
    recvLabel(r) {
      const n = r + 1;
      if (this.gameData.receiver === "kid") return `${n} 號`;
      if (this.gameData.receiver === "flag") return `第 ${n} 隊`;
      return `${n}`;
    },
    changed() {
      this.feedback = "";
      this.wrongAnswer = false;
    },
    // ---- 操作 ----
    place(id, to, from = null) {
      if (this.answered) return;
      if (from === to) return;
      if (from === null) this.pool = this.pool.filter((x) => x !== id);
      this.shares = this.shares.map((s, r) => {
        if (r === from) return s.filter((x) => x !== id);
        if (r === to) return [...s, id];
        return s;
      });
      this.changed();
    },
    backToPool(id, from) {
      if (this.answered) return;
      this.shares = this.shares.map((s, r) =>
        r === from ? s.filter((x) => x !== id) : s
      );
      this.pool = [...this.pool, id].sort((a, b) => a - b);
      this.changed();
    },
    placeSelected(r) {
      if (!this.selected) return;
      const { id } = this.selected;
      // 一堆的時候拿最上面那一個
      const take = this.isPile ? this.pool[0] : id;
      if (take !== undefined && this.pool.includes(take)) this.place(take, r);
      this.selected = null;
    },
    reset() {
      if (this.answered) return;
      this.pool = Array.from({ length: this.gameData.total }, (_, i) => i);
      this.shares = this.shares.map(() => []);
      this.selected = null;
      this.changed();
    },
    // ---- 拖曳 ----
    dragClass(id) {
      const d = this.drag;
      return { dragging: d && d.moved && d.id === id };
    },
    dragStyle(id) {
      const d = this.drag;
      if (!d || !d.moved || d.id !== id) return null;
      return { transform: `translate(${d.dx}px, ${d.dy}px)` };
    },
    dropAt(x, y) {
      const el = document.elementFromPoint(x, y);
      return el?.closest?.("[data-drop]")?.dataset.drop || null;
    },
    startDrag(e, kind, id, from = null) {
      if (this.answered || id === undefined) return;
      e.preventDefault();
      this.drag = {
        kind,
        id,
        from,
        sx: e.clientX,
        sy: e.clientY,
        dx: 0,
        dy: 0,
        moved: false,
      };
      window.addEventListener("pointermove", this.onDrag);
      window.addEventListener("pointerup", this.endDrag);
      window.addEventListener("pointercancel", this.cancelDrag);
    },
    onDrag(e) {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.sx;
      const dy = e.clientY - this.drag.sy;
      const moved = this.drag.moved || Math.hypot(dx, dy) > MOVE_PX;
      this.drag = { ...this.drag, dx, dy, moved };
      this.hover = moved ? this.dropAt(e.clientX, e.clientY) : null;
    },
    endDrag(e) {
      if (!this.drag) return;
      const { kind, id, from, moved } = this.drag;
      const drop = moved ? this.dropAt(e.clientX, e.clientY) : null;
      this.cancelDrag();
      const to = drop && drop.startsWith("r") ? Number(drop.slice(1)) : null;
      if (kind === "pool") {
        if (!moved) {
          // 點一下：選取（再點一次取消），之後點人／容器放進去
          this.selected =
            this.selected && this.selected.id === id ? null : { kind, id };
          return;
        }
        this.selected = null;
        if (to !== null) this.place(id, to);
        return;
      }
      // 已分的物品：點一下移回；拖到別人那裡改放；拖回左邊移回
      this.selected = null;
      if (!moved || drop === "pool") this.backToPool(id, from);
      else if (to !== null) this.place(id, to, from);
    },
    cancelDrag() {
      this.drag = null;
      this.hover = null;
      this.stopListen();
    },
    stopListen() {
      window.removeEventListener("pointermove", this.onDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.cancelDrag);
    },
    // ---- 作答 ----
    activate(event) {
      if (this.answered) return;
      this.active = true;
      this.activeEl = event.currentTarget;
    },
    closePad() {
      this.active = false;
      this.activeEl = null;
    },
    press(key) {
      if (this.answered || !this.active) return;
      let next = this.value;
      if (key === "clear") next = "";
      else if (key === "←") next = next.slice(0, -1);
      else if (/^\d$/.test(key) && next.length < MAX_LENGTH)
        next = next === "0" ? key : next + key;
      this.value = next;
      this.wrongAnswer = false;
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      const { code, text, answer, unit } = this.gameData;
      if (this.pool.length) {
        this.feedback = `還有 ${this.pool.length} ${unit}沒分完喔！`;
        return;
      }
      if (!this.equal) {
        this.feedback = "大家分到的不一樣多喔！再調整看看。";
        return;
      }
      if (this.value === "") {
        this.wrongAnswer = true;
        this.feedback = "最後把答案填進括號喔！";
        return;
      }
      const isCorrect = Number(this.value) === answer;
      this.$emit("add-record", [
        `${code} ${text}（正解：${answer}${unit}）`,
        `${this.value}${unit}；每份 ${this.shares.map((s) => s.length).join("、")}`,
        isCorrect ? "正確" : "錯誤",
      ]);
      this.closePad();
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.wrongAnswer = true;
      this.feedback = `數一數，每一份有幾${unit}？`;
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
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.4rem 0.8rem;
}

.question {
  margin: 0;
  text-align: center;
  font-size: 1.45rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.tip {
  margin: 0;
  align-self: center;
  font-size: 1rem;
  font-weight: $font-bold;
  color: #6d4c41;
  background: #fff59d;
  border-radius: 999px;
  padding: 0 0.8rem;
}

.main {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 0.7rem;
}

.supply {
  flex: 0 0 28%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
}

.pool {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  gap: 0.2rem;
  padding: 0.4rem;
  background: #ffffff;
  border: 3px dashed #bcaaa4;
  border-radius: 14px;

  &--hover {
    border-color: #0288d1;
    background: #e1f5fe;
  }

  &__empty {
    font-weight: $font-bold;
    color: #2e7d32;
  }

  &__count {
    font-size: 1.1rem;
    font-weight: $font-bold;
    color: #6d4c41;
  }

  &__tip {
    font-size: 0.9rem;
    color: #8d6e63;
    font-weight: $font-bold;
    text-align: center;
  }
}

.pile {
  position: relative;
  width: 6rem;
  height: 6rem;
  border: 3px solid #ffb74d;
  border-radius: 16px;
  background: #fff8e1;
  cursor: grab;
  touch-action: none;
  user-select: none;

  img {
    position: absolute;
    left: 1.2rem;
    top: 1rem;
    width: 3.4rem;
    height: 3.4rem;
    object-fit: contain;
    pointer-events: none;
  }

  &--selected {
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px #90caf9;
  }
}

.item {
  position: relative;
  z-index: 1;
  width: 2.3rem;
  height: 2.3rem;
  padding: 0.05rem;
  border: none;
  background: none;
  border-radius: 8px;
  cursor: grab;
  touch-action: none;
  user-select: none;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }

  &--selected {
    background: #bbdefb;
    box-shadow: 0 0 0 3px #1e88e5;
  }

  &--in {
    width: var(--item);
    height: var(--item);
  }
}

.dragging {
  z-index: 80 !important;
  pointer-events: none;
  opacity: 0.9;
}

.reset {
  border: none;
  border-radius: 12px;
  padding: 0.2rem 0.9rem;
  font-size: 1rem;
  font-weight: $font-bold;
  color: #ffffff;
  background: #90a4ae;
}

.work {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 10px;
  padding: 11px;
  background: #ffffff;
  border: 3px solid #a5d6a7;
  border-radius: 16px;
  overflow: hidden;
}

.recv {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.25rem 0.35rem 0.35rem;
  border-radius: 14px;
  border: 3px solid transparent;
  cursor: pointer;

  &--target {
    border-style: dashed;
    border-color: #90caf9;
  }

  &--hover {
    border-style: solid;
    border-color: #29b6f6;
    background: #e1f5fe;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  &__kid {
    height: var(--head);
  }

  &__flag {
    height: 2.2rem;
  }

  &__no {
    white-space: nowrap;
    font-size: 1rem;
    font-weight: 800;
    color: #37474f;
    background: #fff59d;
    border-radius: 999px;
    padding: 0 0.4rem;
  }

  &__box {
    position: relative;
    width: calc(var(--cols) * (var(--item) + 0.1rem) + 1.4rem);
    height: calc(var(--rows) * (var(--item) + 0.1rem) + 1.2rem);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &--flag .recv__box {
    background: #f1f8e9;
    border: 2px dashed #9ccc65;
    border-radius: 10px;
  }

  &--plate .recv__box {
    width: calc(var(--cols) * (var(--item) + 0.1rem) + 2.6rem);
    height: calc(var(--rows) * (var(--item) + 0.1rem) + 2.4rem);
  }

  &__bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: fill;
    pointer-events: none;
  }

  &__items {
    position: relative;
    display: grid;
    gap: 0.1rem;

    // 比 .item 的通用尺寸（含小螢幕 media query）優先
    .item {
      width: var(--item);
      height: var(--item);
    }
  }

  &__count {
    position: absolute;
    right: -0.2rem;
    top: -0.3rem;
    min-width: 1.5rem;
    text-align: center;
    font-size: 0.9rem;
    font-weight: 800;
    color: #ffffff;
    background: #fb8c00;
    border-radius: 999px;
  }
}

.bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
}

.status {
  margin: 0;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #1565c0;
}

.answer-line {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 1.55rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.ans {
  min-width: 4rem;
  height: 2.7rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 999px;

  &--active {
    border-style: solid;
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px #90caf9;
  }

  &--wrong {
    border-style: solid;
    border-color: #e53935;
    background: #ffebee;
    color: #e53935;
  }

  &--correct {
    border-style: solid;
    border-color: #43a047;
    background: #e8f5e9;
  }
}

.feedback {
  margin: 0;
  padding: 0.1rem 1rem;
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 12px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }
}

@media (max-width: 1100px) {
  .item {
    width: 2rem;
    height: 2rem;
  }

  .question {
    font-size: 1.25rem;
  }
}
</style>
