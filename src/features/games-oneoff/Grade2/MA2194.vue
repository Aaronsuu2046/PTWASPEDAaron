<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="tip" data-hint>💡 {{ hintText }}</p>
      <p class="question" data-question :data-phase="phase">
        {{
          phase === "match"
            ? "請把正確的分數拖到圖形下方。"
            : "把分數由大到小排出來。"
        }}
      </p>

      <div
        class="figs"
        :style="{ gridTemplateColumns: `repeat(${figs.length + 1}, 1fr)` }"
      >
        <div class="fig fig--whole" data-whole>
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div class="fig__pic" v-html="wholeSvg"></div>
          <div class="fig__whole-label">整體 1</div>
        </div>

        <div
          v-for="(f, i) in figs"
          :key="`${gameData.code}-${i}`"
          class="fig"
          :data-fig="i"
          :data-den="f.den"
        >
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div class="fig__pic" v-html="f.svg"></div>
          <div
            class="slot"
            :class="{
              'slot--hover': hover === `slot-${i}`,
              'slot--ok': marks[i] === 'ok',
              'slot--bad': marks[i] === 'bad',
              'slot--target': phase === 'match' && selected && !match[i],
            }"
            :data-slot="i"
            @click="tapSlot(i)"
          >
            <div
              v-if="match[i]"
              class="card"
              :class="{
                'card--sel': isSel('slot', i),
                'card--src': phase === 'sort',
                'card--lift': isDragging('slot', i),
              }"
              :data-card="match[i]"
              :data-from="phase === 'sort' ? 'src' : 'slot'"
              @click.stop
              @pointerdown.stop="
                down($event, phase === 'sort' ? 'src' : 'slot', i)
              "
            >
              <FractionDisplay
                :key="`m-${i}-${match[i]}`"
                :component-config="frac(match[i])"
              />
            </div>
            <span v-else class="slot__q">?</span>
          </div>
        </div>
      </div>

      <!-- 第一階段：字卡區 -->
      <div
        v-if="phase === 'match'"
        class="pool"
        :class="{ 'pool--hover': hover === 'pool' }"
        data-pool
        @click="tapPool"
      >
        <span v-if="!pool.length" class="pool__empty"
          >字卡都放好了，按「送出答案」檢查。</span
        >
        <div
          v-for="(d, k) in pool"
          :key="`p-${d}`"
          class="card"
          :class="{
            'card--sel': isSel('pool', k),
            'card--lift': isDragging('pool', k),
          }"
          :data-card="d"
          data-from="pool"
          @click.stop
          @pointerdown.stop="down($event, 'pool', k)"
        >
          <FractionDisplay :key="`p-${d}`" :component-config="frac(d)" />
        </div>
      </div>

      <!-- 第二階段：由大到小排序 -->
      <div v-else class="sort" data-sortarea>
        <span class="sort__label">大</span>
        <template v-for="(d, j) in sortSlots" :key="`s-${j}`">
          <span v-if="j" class="sort__gt">&gt;</span>
          <div
            class="slot slot--sort"
            :class="{
              'slot--hover': hover === `sort-${j}`,
              'slot--ok': sortMarks[j] === 'ok',
              'slot--bad': sortMarks[j] === 'bad',
              'slot--target': selected && !d,
            }"
            :data-sort="j"
            @click="tapSort(j)"
          >
            <div
              v-if="d"
              class="card"
              :class="{
                'card--sel': isSel('sort', j),
                'card--lift': isDragging('sort', j),
              }"
              :data-card="d"
              data-from="sort"
              @click.stop
              @pointerdown.stop="down($event, 'sort', j)"
            >
              <FractionDisplay
                :key="`s-${j}-${d}`"
                :component-config="frac(d)"
              />
            </div>
            <span v-else class="slot__q">?</span>
          </div>
        </template>
        <span class="sort__label">小</span>
      </div>

      <p
        class="feedback"
        :class="{
          'feedback--ok': result === 'ok',
          'feedback--bad': result === 'bad',
        }"
        data-feedback
      >
        {{ feedbackText }}
      </p>
    </div>

    <!-- 拖曳中的字卡 -->
    <div
      v-if="drag && drag.moved"
      class="card card--ghost"
      :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
    >
      <FractionDisplay
        :key="`g-${drag.den}`"
        :component-config="frac(drag.den)"
      />
    </div>
  </div>
</template>

<script>
import { defineAsyncComponent } from "vue";
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";

const SVGS = import.meta.glob("@/assets/games/MA2194/*.svg", {
  as: "raw",
  eager: true,
});
const FILL = "#ffb567";
const UNFILLED = "#e9f3fc";
const MOVE_PX = 6;
// 顯示時把四周空白裁掉（同一形狀的整體與各圖用同一個範圍，大小一致）
const CROP = { circle: "47 17 146 146", rectangle: "25 42 190 96" };

function svgText(name) {
  const key = Object.keys(SVGS).find((k) => k.endsWith(`/${name}.svg`));
  return key ? SVGS[key] : "";
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  // 洗完和原本一樣就再轉一格，避免直接照順序
  if (a.length > 1 && a.every((x, i) => x === list[i])) a.push(a.shift());
  return a;
}

// 分數誰最大
// 題目 { code, shape: "circle" | "rectangle", dens: [分母…], order: [由大到小的分母…], randomFill }
// 第一階段：把分數字卡拖（或點選後點空格）到每張圖下方，送出逐格檢查；對的鎖住，錯的可以改。
// 第二階段：全對後出現排序區，把已配對字卡的副本拖到「大 > … > 小」的格子，送出檢查順序。
// randomFill（第 4 關）：抽題後隨機塗一塊，重試與排序時保留同一位置。
export default {
  name: "MA2194",
  components: {
    FractionDisplay: defineAsyncComponent(
      () => import("@/components/FractionDisplay.vue")
    ),
  },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return this.initState();
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content || "先看看塗色的部分是多少？再來比較大小。"
      );
    },
    hintText() {
      return (
        this.gameConfig?.Hint || "相同的物品平分成越多份，其中的1份就越小。"
      );
    },
    wholeSvg() {
      return this.crop(svgText(`${this.gameData.shape}-whole`));
    },
    figs() {
      const { shape } = this.gameData;
      return this.gameData.dens.map((den, i) => ({
        den,
        svg: this.crop(
          this.colored(svgText(`${shape}-${den}`), this.fillPart[i])
        ),
      }));
    },
    feedbackText() {
      if (this.feedback) return this.feedback;
      if (this.phase === "match")
        return "看看塗色的部分是幾分之一，把字卡放到圖的下方。";
      return "把上面的字卡拖到下面，最大的放最左邊。";
    },
  },
  watch: {
    gameData() {
      Object.assign(this.$data, this.initState());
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
    initState() {
      const { dens, randomFill } = this.gameData;
      return {
        phase: "match",
        // 每張圖塗哪一塊（1 起算）
        fillPart: dens.map((d) =>
          randomFill ? 1 + Math.floor(Math.random() * d) : 1
        ),
        pool: shuffle(dens),
        match: dens.map(() => null),
        marks: dens.map(() => null),
        sortSlots: dens.map(() => null),
        sortMarks: dens.map(() => null),
        selected: null,
        drag: null,
        hover: null,
        feedback: "",
        result: null,
        answered: false,
      };
    },
    frac(d) {
      return { Content: `\\frac{1}{${d}}` };
    },
    crop(svg) {
      const vb = CROP[this.gameData.shape];
      return vb ? svg.replace(/viewBox="[^"]*"/, `viewBox="${vb}"`) : svg;
    },
    colored(svg, part) {
      return svg.replace(
        /(data-part="(\d+)"[^>]*?fill=")#[0-9a-fA-F]+"/g,
        (m, pre, n) => `${pre}${Number(n) === part ? FILL : UNFILLED}"`
      );
    },
    isSel(from, idx) {
      const s = this.selected;
      return !!s && s.from === from && s.idx === idx;
    },
    isDragging(from, idx) {
      const d = this.drag;
      return !!d && d.moved && d.kind === from && d.idx === idx;
    },
    denOf(from, idx) {
      if (from === "pool") return this.pool[idx];
      if (from === "slot" || from === "src") return this.match[idx];
      return this.sortSlots[idx];
    },
    locked(from, idx) {
      return (from === "slot" && this.marks[idx] === "ok") || this.answered;
    },
    changed() {
      this.feedback = "";
      this.result = null;
    },
    // ---- 第一階段 ----
    putInSlot(den, i, from, fromIdx) {
      if (this.marks[i] === "ok") return;
      const old = this.match[i];
      const match = [...this.match];
      let pool = [...this.pool];
      if (from === "pool") pool = pool.filter((d) => d !== den);
      if (from === "slot") {
        if (fromIdx === i) return;
        match[fromIdx] = old; // 兩格互換（空格就變空）
        this.marks.splice(fromIdx, 1, null);
      } else if (old) pool.push(old);
      match[i] = den;
      this.match = match;
      this.pool = pool;
      this.marks.splice(i, 1, null);
      this.changed();
    },
    backToPool(i) {
      if (this.marks[i] === "ok" || !this.match[i]) return;
      this.pool = [...this.pool, this.match[i]];
      this.match.splice(i, 1, null);
      this.marks.splice(i, 1, null);
      this.changed();
    },
    tapSlot(i) {
      if (this.answered) return;
      if (this.phase === "sort") {
        // 排序階段：點上面的字卡＝選取
        if (!this.match[i]) return;
        this.selected = this.isSel("slot", i) ? null : { from: "slot", idx: i };
        return;
      }
      const s = this.selected;
      if (s) {
        this.selected = null;
        if (s.from === "slot" && s.idx === i) return;
        this.putInSlot(this.denOf(s.from, s.idx), i, s.from, s.idx);
        return;
      }
      if (this.match[i] && this.marks[i] !== "ok")
        this.selected = { from: "slot", idx: i };
    },
    tapPool() {
      const s = this.selected;
      if (s && s.from === "slot") {
        this.selected = null;
        this.backToPool(s.idx);
      }
    },
    // ---- 第二階段 ----
    putInSort(den, j, from, fromIdx) {
      const slots = [...this.sortSlots];
      if (from === "sort") {
        if (fromIdx === j) return;
        slots[fromIdx] = slots[j];
        this.sortMarks.splice(fromIdx, 1, null);
      } else {
        // 同一張字卡只能排一次：原本排在別格的移過來
        const at = slots.indexOf(den);
        if (at >= 0) {
          slots[at] = null;
          this.sortMarks.splice(at, 1, null);
        }
      }
      slots[j] = den;
      this.sortSlots = slots;
      this.sortMarks.splice(j, 1, null);
      this.changed();
    },
    removeSort(j) {
      this.sortSlots.splice(j, 1, null);
      this.sortMarks.splice(j, 1, null);
      this.changed();
    },
    tapSort(j) {
      if (this.answered) return;
      const s = this.selected;
      if (s) {
        this.selected = null;
        if (s.from === "sort" && s.idx === j) return;
        const den =
          s.from === "sort" ? this.sortSlots[s.idx] : this.match[s.idx];
        this.putInSort(den, j, s.from === "sort" ? "sort" : "src", s.idx);
        return;
      }
      if (this.sortSlots[j]) this.removeSort(j);
    },
    // ---- 拖曳 ----
    down(e, from, idx) {
      if (this.locked(from, idx)) return;
      e.preventDefault();
      const den = this.denOf(from, idx);
      this.drag = {
        kind: from,
        idx,
        den,
        sx: e.clientX,
        sy: e.clientY,
        x: e.clientX,
        y: e.clientY,
        moved: false,
      };
      this.onMove = (ev) => this.move(ev);
      this.onUp = (ev) => this.up(ev);
      window.addEventListener("pointermove", this.onMove);
      window.addEventListener("pointerup", this.onUp);
      window.addEventListener("pointercancel", this.onUp);
    },
    stopListen() {
      window.removeEventListener("pointermove", this.onMove);
      window.removeEventListener("pointerup", this.onUp);
      window.removeEventListener("pointercancel", this.onUp);
    },
    target(x, y) {
      const el = document.elementFromPoint(x, y);
      if (!el) return null;
      const slot = el.closest("[data-slot]");
      if (slot) return { type: "slot", i: Number(slot.dataset.slot) };
      const sort = el.closest("[data-sort]");
      if (sort) return { type: "sort", i: Number(sort.dataset.sort) };
      if (el.closest("[data-pool]")) return { type: "pool" };
      return null;
    },
    move(e) {
      const d = this.drag;
      if (!d) return;
      d.x = e.clientX;
      d.y = e.clientY;
      if (!d.moved && Math.hypot(d.x - d.sx, d.y - d.sy) > MOVE_PX) {
        d.moved = true;
        this.selected = null;
      }
      if (!d.moved) return;
      const t = this.target(d.x, d.y);
      this.hover = t ? (t.type === "pool" ? "pool" : `${t.type}-${t.i}`) : null;
    },
    up(e) {
      const d = this.drag;
      this.stopListen();
      this.drag = null;
      this.hover = null;
      if (!d) return;
      if (!d.moved) {
        // 點一下＝選取 / 取消
        if (d.kind === "pool")
          this.selected = this.isSel("pool", d.idx)
            ? null
            : { from: "pool", idx: d.idx };
        else if (d.kind === "slot" || d.kind === "src") this.tapSlotCard(d.idx);
        else this.tapSort(d.idx);
        return;
      }
      const t = this.target(e.clientX, e.clientY);
      if (this.phase === "match") {
        if (t?.type === "slot") this.putInSlot(d.den, t.i, d.kind, d.idx);
        else if (t?.type === "pool" && d.kind === "slot")
          this.backToPool(d.idx);
        return;
      }
      if (t?.type === "sort")
        this.putInSort(d.den, t.i, d.kind === "sort" ? "sort" : "src", d.idx);
      else if (d.kind === "sort") this.removeSort(d.idx);
    },
    tapSlotCard(i) {
      if (this.phase === "sort") {
        this.selected = this.isSel("slot", i) ? null : { from: "slot", idx: i };
        return;
      }
      // 第一階段：有選取就放這格；沒有就選這張
      this.tapSlot(i);
    },
    // ---- 送出 ----
    checkAnswer() {
      if (this.answered || this.drag) return;
      this.selected = null;
      const { code, dens, order } = this.gameData;
      const show = (list) => list.map((d) => (d ? `1/${d}` : "空")).join("、");
      if (this.phase === "match") {
        if (this.match.some((d) => !d)) {
          this.feedback = "每張圖下面都要放一張字卡喔！";
          this.result = null;
          return;
        }
        this.marks = this.match.map((d, i) => (d === dens[i] ? "ok" : "bad"));
        const ok = this.marks.every((m) => m === "ok");
        this.$emit("add-record", [
          `${code} 配對（正解：${show(dens)}）`,
          show(this.match),
          ok ? "正確" : "錯誤",
        ]);
        if (ok) {
          this.phase = "sort";
          this.result = "ok";
          this.feedback = "配對正確！接著把分數由大到小排出來。";
          this.$emit("play-effect", "CorrectSound");
          return;
        }
        this.result = "bad";
        this.feedback = "紅色的格子放錯了，數一數整個圖平分成幾份？";
        this.$emit("play-effect", "WrongSound");
        return;
      }
      if (this.sortSlots.some((d) => !d)) {
        this.feedback = "每一格都要放一張字卡喔！";
        this.result = null;
        return;
      }
      this.sortMarks = this.sortSlots.map((d, j) =>
        d === order[j] ? "ok" : "bad"
      );
      const ok = this.sortMarks.every((m) => m === "ok");
      this.$emit("add-record", [
        `${code} 由大到小（正解：${order.map((d) => `1/${d}`).join(" > ")}）`,
        this.sortSlots.map((d) => `1/${d}`).join(" > "),
        ok ? "正確" : "錯誤",
      ]);
      if (ok) {
        this.answered = true;
        this.result = "ok";
        this.feedback = "排對了！平分成越多份，1 份就越小。";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.result = "bad";
      this.feedback = "順序不對喔！比一比塗色的部分哪個大？";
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
  gap: 0.35rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.4rem 0.8rem;
}

.tip {
  margin: 0;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #5d4037;
  background: #fff59d;
  border-radius: 999px;
  padding: 0.05rem 0.9rem;
}

.question {
  margin: 0;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.figs {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: grid;
  gap: 0.6rem;
}

.fig {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  background: #ffffff;
  border-radius: 16px;
  border: 3px solid #ffe0b2;
  padding: 0.3rem;

  &--whole {
    background: #fff8e1;
  }
}

.fig__pic {
  flex: 1;
  min-height: 0;
  width: 100%;

  img,
  :deep(svg) {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
}

.fig__whole-label {
  height: 5.2rem;
  display: flex;
  align-items: center;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #6d4c41;
}

.slot {
  width: 5rem;
  height: 5.2rem;
  flex-shrink: 0;
  border: 3px dashed #90a4ae;
  border-radius: 14px;
  background: #f5f5f5;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    background 0.15s,
    border-color 0.15s;

  &--target {
    border-color: #42a5f5;
    background: #e3f2fd;
  }

  &--hover {
    border-color: #1e88e5;
    background: #bbdefb;
    border-style: solid;
  }

  &--ok {
    border: 3px solid #43a047;
    background: #e8f5e9;
  }

  &--bad {
    border: 3px solid #e53935;
    background: #ffebee;
    animation: shake 0.4s;
  }
}

.slot__q {
  font-size: 1.8rem;
  font-weight: $font-bold;
  color: #b0bec5;
}

.card {
  width: 4.2rem;
  height: 4.5rem;
  border-radius: 12px;
  background: #fff3e0;
  border: 3px solid #fb8c00;
  box-shadow: 0 3px 0 #e65100;
  color: #4e342e;
  font-weight: $font-bold;
  touch-action: none;
  user-select: none;
  cursor: grab;
  display: flex;
  align-items: center;
  justify-content: center;

  :deep(.fraction) {
    font-size: 1.6rem;
    line-height: 1.05;
  }

  :deep(.line) {
    border-top-width: 0.2rem;
    width: 2.2rem;
    margin: 1px 0;
  }

  &--sel {
    background: #ffe082;
    border-color: #f4511e;
    transform: translateY(-4px);
  }

  &--src {
    cursor: grab;
  }

  &--lift {
    opacity: 0.35;
  }

  &--ghost {
    position: fixed;
    z-index: 1000;
    pointer-events: none;
    transform: translate(-50%, -50%) scale(1.08);
    box-shadow: 0 8px 18px rgba(0, 0, 0, 0.25);
  }
}

.pool,
.sort {
  width: 100%;
  min-height: 6.4rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.9rem;
  background: #ffffff;
  border-radius: 16px;
  border: 3px solid #b3e5fc;
  padding: 0.3rem;
}

.pool--hover {
  border-color: #1e88e5;
  background: #e3f2fd;
}

.pool__empty {
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #78909c;
}

.sort {
  border-color: #c5e1a5;
  background: #f9fbe7;
}

.sort__label {
  font-size: 1.4rem;
  font-weight: $font-bold;
  color: #558b2f;
}

.sort__gt {
  font-size: 2.6rem;
  font-weight: $font-bold;
  color: #33691e;
}

.feedback {
  margin: 0;
  font-size: 1.3rem;
  font-weight: $font-bold;
  color: #5d4037;
  min-height: 1.8rem;

  &--ok {
    color: #2e7d32;
  }

  &--bad {
    color: #c62828;
  }
}

@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-6px);
  }
  75% {
    transform: translateX(6px);
  }
}
</style>
