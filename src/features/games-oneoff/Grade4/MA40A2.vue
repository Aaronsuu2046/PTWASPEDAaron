<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 左：統計圖（軸名稱是空格） -->
      <div class="chart-box">
        <p class="chart-title">{{ chartTitle }}</p>
        <div class="axis-y-name">
          <select
            v-if="isRain"
            v-model="ans.yName"
            class="pick"
            :class="mark('yName')"
            data-q="yName"
            :disabled="answered"
          >
            <option value="">縱軸名稱</option>
            <option v-for="o in AXIS_OPTIONS" :key="o" :value="o">
              {{ o }}
            </option>
          </select>
          <span
            v-else
            class="drop drop--single"
            :class="[mark('yName'), dropClass('yName')]"
            data-drop="yName"
            @click="tapDrop('yName')"
          >
            <span
              v-if="ans.yName"
              class="chip"
              @click.stop="removeChip('yName', ans.yName)"
              >{{ ans.yName }}</span
            >
            <span v-else class="drop__hint">縱軸名稱</span>
          </span>
        </div>
        <div class="chart">
          <BarChart
            :categories="categories"
            :values="gameData.values"
            :max="chart.max"
            :step="chart.step"
            :label-every="chart.labelEvery"
            :orientation="isRain ? 'v' : 'h'"
          />
        </div>
        <div class="axis-x-name">
          <select
            v-if="isRain"
            v-model="ans.xName"
            class="pick"
            :class="mark('xName')"
            data-q="xName"
            :disabled="answered"
          >
            <option value="">橫軸名稱</option>
            <option v-for="o in AXIS_OPTIONS" :key="o" :value="o">
              {{ o }}
            </option>
          </select>
          <span
            v-else
            class="drop drop--single"
            :class="[mark('xName'), dropClass('xName')]"
            data-drop="xName"
            @click="tapDrop('xName')"
          >
            <span
              v-if="ans.xName"
              class="chip"
              @click.stop="removeChip('xName', ans.xName)"
              >{{ ans.xName }}</span
            >
            <span v-else class="drop__hint">橫軸名稱</span>
          </span>
        </div>
      </div>

      <!-- 右：小題 -->
      <div class="questions">
        <!-- 第 1 關：雨量 -->
        <template v-if="isRain">
          <p class="q">
            雨量最多的是
            <select
              v-model.number="ans.maxMonth"
              class="pick"
              :class="mark('maxMonth')"
              data-q="maxMonth"
              :disabled="answered"
            >
              <option :value="0">選月份</option>
              <option v-for="m in 12" :key="m" :value="m">{{ m }}月</option>
            </select>
          </p>
          <p class="q">
            雨量最少的是
            <select
              v-model.number="ans.minMonth"
              class="pick"
              :class="mark('minMonth')"
              data-q="minMonth"
              :disabled="answered"
            >
              <option :value="0">選月份</option>
              <option v-for="m in 12" :key="m" :value="m">{{ m }}月</option>
            </select>
          </p>
          <div
            v-for="key in ['high', 'low']"
            :key="key"
            class="q q--block"
            :class="mark(key)"
            :data-q="key"
          >
            <p class="q__text">
              雨量{{ key === "high" ? "高於" : "低於" }}
              {{ gameData[key].limit }} 毫米的月份有哪些？（可以選很多個）
            </p>
            <div class="months">
              <button
                v-for="m in 12"
                :key="m"
                type="button"
                class="month"
                :class="{ 'month--on': ans[key].includes(m) }"
                :data-month="m"
                :disabled="answered"
                @click="toggleMonth(key, m)"
              >
                {{ m }}月
              </button>
            </div>
          </div>
        </template>

        <!-- 第 2 關：夜市小吃 -->
        <template v-else>
          <p class="q">
            每一小格代表
            <button
              type="button"
              class="num"
              :class="[mark('perCell'), inputClass('perCell')]"
              data-pad-field
              data-q="perCell"
              @click="openPad($event, 'perCell')"
            >
              {{ ans.perCell }}
            </button>
            人
          </p>
          <p v-for="(r, k) in gameData.reads" :key="r.name" class="q">
            {{ r.name }}有
            <button
              type="button"
              class="num"
              :class="[mark(`read${k}`), inputClass(`read${k}`)]"
              data-pad-field
              :data-q="`read${k}`"
              @click="openPad($event, `read${k}`)"
            >
              {{ ans[`read${k}`] }}
            </button>
            人
          </p>
          <p class="q">
            人數一樣的是
            <span
              class="drop drop--pair"
              :class="[mark('same'), dropClass('same')]"
              data-drop="same"
              @click="tapDrop('same')"
            >
              <span
                v-for="c in ans.same"
                :key="c"
                class="chip"
                @click.stop="removeChip('same', c)"
                >{{ c }}</span
              >
              <span v-if="ans.same.length < 2" class="drop__hint">拉兩個</span>
            </span>
          </p>
          <p class="q">
            最受歡迎的是
            <span
              class="drop drop--single"
              :class="[mark('most'), dropClass('most')]"
              data-drop="most"
              @click="tapDrop('most')"
            >
              <span
                v-if="ans.most"
                class="chip"
                @click.stop="removeChip('most', ans.most)"
                >{{ ans.most }}</span
              >
              <span v-else class="drop__hint">拉進來</span>
            </span>
            ，比最少的多
            <button
              type="button"
              class="num"
              :class="[mark('diff'), inputClass('diff')]"
              data-pad-field
              data-q="diff"
              @click="openPad($event, 'diff')"
            >
              {{ ans.diff }}
            </button>
            人
          </p>
          <p v-for="key in ['over', 'under']" :key="key" class="q">
            {{ key === "over" ? "多於" : "少於" }} {{ gameData[key].limit }}
            人的有
            <span
              class="drop drop--set"
              :class="[mark(key), dropClass(key)]"
              :data-drop="key"
              @click="tapDrop(key)"
            >
              <span
                v-for="c in ans[key]"
                :key="c"
                class="chip"
                @click.stop="removeChip(key, c)"
                >{{ c }}</span
              >
              <span v-if="!ans[key].length" class="drop__hint">全部拉進來</span>
            </span>
          </p>
          <!-- 卡片：點一下再點空格，或直接拖過去 -->
          <div class="palette" data-palette data-pad-avoid>
            <button
              v-for="c in paletteCards"
              :key="c"
              type="button"
              class="card"
              :class="{
                'card--axis': AXIS_CARDS.includes(c),
                'card--selected': selected === c,
              }"
              :data-card="c"
              :disabled="answered"
              @pointerdown="startDrag($event, c)"
              @click="tapCard(c)"
            >
              {{ c }}
            </button>
          </div>
        </template>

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

      <FieldPad
        :field="active && !answered ? activeEl : null"
        @press="press"
        @close="closePad"
      />
    </div>

    <div
      v-if="drag && drag.moved"
      class="card card--ghost"
      :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
    >
      {{ drag.card }}
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import FieldPad from "./games/Common/FieldPad.vue";
import BarChart from "./games/StatChart/BarChart.vue";

const AXIS_OPTIONS = ["月份", "降雨量（毫米）", "人數（人）", "溫度（度）"];
// 第 2 關可以拉的軸名稱卡（含干擾）
const AXIS_CARDS = ["種類", "人數（人）", "月份", "金額（元）"];
const RAIN_X = "月份";
const RAIN_Y = "降雨量（毫米）";
const SNACK_Y = "種類";
const SNACK_X = "人數（人）";
const DRAG_THRESHOLD = 8;
const LABELS = {
  xName: "橫軸名稱",
  yName: "縱軸名稱",
  maxMonth: "雨量最多",
  minMonth: "雨量最少",
  high: "高於的月份",
  low: "低於的月份",
  perCell: "每小格人數",
  read0: "讀值",
  read1: "讀值",
  same: "人數一樣",
  most: "最受歡迎",
  diff: "相差人數",
  over: "多於的項目",
  under: "少於的項目",
};

const sameSet = (a, b) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

// 報讀長條圖：看圖回答問題（兩關，每關一組題目，所有小題都對才過關）
// 第 1 關 { kind: "rain", values[12], maxMonth, minMonth, high: { limit, months }, low: { limit, months } }
//   直式雨量圖，下拉選軸名稱、雨量最多／最少的月份；高於／低於界值的月份可複選、不計順序、界值本身不算
// 第 2 關 { kind: "snack", categories, values, reads: [{ name, value }], same, most, diff, over, under }
//   橫式小吃圖（每小格 2 人，單數畫在兩格中間），拉文字卡填軸名稱、同人數、最受歡迎與多於／少於的全部項目；
//   每小格人數、指定讀值、最多與最少的差用數字鍵盤填
export default {
  name: "MA40A2",
  components: { FieldPad, BarChart },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      AXIS_OPTIONS,
      AXIS_CARDS,
      ans: this.blankAnswers(),
      selected: null,
      drag: null,
      dropHint: null,
      suppressClick: false,
      active: null,
      activeEl: null,
      wrong: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "看圖回答問題";
    },
    isRain() {
      return this.gameData.kind === "rain";
    },
    categories() {
      return this.isRain
        ? Array.from({ length: 12 }, (_, i) => `${i + 1}月`)
        : this.gameData.categories;
    },
    chart() {
      return this.isRain
        ? { max: 900, step: 50, labelEvery: 2 }
        : { max: 60, step: 2, labelEvery: 5 };
    },
    chartTitle() {
      return this.isRain ? "各月份降雨量" : "夜市小吃喜愛人數";
    },
    paletteCards() {
      return [...AXIS_CARDS, ...this.gameData.categories];
    },
  },
  watch: {
    gameData() {
      this.ans = this.blankAnswers();
      this.selected = null;
      this.closePad();
      this.wrong = [];
      this.answered = false;
      this.feedback = "";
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
    blankAnswers() {
      return {
        xName: "",
        yName: "",
        maxMonth: 0,
        minMonth: 0,
        high: [],
        low: [],
        perCell: "",
        read0: "",
        read1: "",
        diff: "",
        same: [],
        most: "",
        over: [],
        under: [],
      };
    },
    mark(key) {
      return { "is-wrong": this.wrong.includes(key), "is-ok": this.answered };
    },
    changed(key) {
      this.wrong = this.wrong.filter((k) => k !== key);
      this.feedback = "";
    },
    toggleMonth(key, m) {
      if (this.answered) return;
      const list = this.ans[key];
      this.ans[key] = list.includes(m)
        ? list.filter((x) => x !== m)
        : [...list, m].sort((a, b) => a - b);
      this.changed(key);
    },

    // ── 數字欄 ──
    inputClass(key) {
      return { "num--active": this.active === key && !this.answered };
    },
    openPad(event, key) {
      if (this.answered) return;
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
      const cur = String(this.ans[k] ?? "");
      let next = cur;
      if (key === "clear") next = "";
      else if (key === "←") next = cur.slice(0, -1);
      else if (/^\d$/.test(key) && cur.length < 3)
        next = cur === "0" ? key : cur + key;
      this.ans[k] = next;
      this.changed(k);
    },

    // ── 文字卡：點卡再點空格，或拖過去；點空格裡的卡就拿掉 ──
    dropClass(key) {
      return {
        "drop--target": this.dropHint === key,
        "drop--ready": !!this.selected,
      };
    },
    accepts(key, card) {
      const axis = AXIS_CARDS.includes(card);
      return key === "xName" || key === "yName" ? axis : !axis;
    },
    place(key, card) {
      if (this.answered || !card) return false;
      if (!this.accepts(key, card)) {
        this.feedback =
          key === "xName" || key === "yName"
            ? "軸名稱要拉橘色的卡喔！"
            : "這裡要拉小吃的名稱喔！";
        return false;
      }
      const cur = this.ans[key];
      if (Array.isArray(cur)) {
        if (cur.includes(card)) return true;
        if (key === "same" && cur.length >= 2) this.ans[key] = [cur[1], card];
        else this.ans[key] = [...cur, card];
      } else {
        this.ans[key] = card;
      }
      this.changed(key);
      return true;
    },
    removeChip(key, card) {
      if (this.answered) return;
      if (this.selected) {
        this.tapDrop(key);
        return;
      }
      const cur = this.ans[key];
      this.ans[key] = Array.isArray(cur) ? cur.filter((c) => c !== card) : "";
      this.changed(key);
    },
    tapCard(card) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      this.selected = this.selected === card ? null : card;
    },
    tapDrop(key) {
      if (!this.selected) return;
      if (this.place(key, this.selected)) this.selected = null;
    },
    dropAt(x, y) {
      const el = document
        .elementsFromPoint(x, y)
        .find((e) => e.closest?.("[data-drop]"));
      return el ? el.closest("[data-drop]").dataset.drop : null;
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
      this.dropHint = this.dropAt(event.clientX, event.clientY);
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
      const key = this.dropAt(event.clientX, event.clientY);
      if (key) this.place(key, card);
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

    // ── 作答 ──
    expected() {
      const q = this.gameData;
      if (this.isRain)
        return {
          xName: RAIN_X,
          yName: RAIN_Y,
          maxMonth: q.maxMonth,
          minMonth: q.minMonth,
          high: q.high.months,
          low: q.low.months,
        };
      return {
        xName: SNACK_X,
        yName: SNACK_Y,
        perCell: "2",
        read0: String(q.reads[0].value),
        read1: String(q.reads[1].value),
        same: q.same,
        most: q.most,
        diff: String(q.diff),
        over: q.over.items,
        under: q.under.items,
      };
    },
    isEmpty(v) {
      return Array.isArray(v) ? !v.length : !v;
    },
    show(v) {
      if (Array.isArray(v)) return v.length ? v.join("、") : "（空）";
      return v === "" || v === 0 ? "（空）" : String(v);
    },
    checkAnswer() {
      if (this.answered) return;
      const exp = this.expected();
      const keys = Object.keys(exp);
      const empty = keys.filter((k) => this.isEmpty(this.ans[k]));
      if (empty.length) {
        this.wrong = empty;
        this.feedback = `還有 ${empty.length} 題沒有作答喔！`;
        return;
      }
      this.wrong = keys.filter((k) => {
        const a = this.ans[k];
        const e = exp[k];
        return Array.isArray(e) ? !sameSet(a, e) : String(a) !== String(e);
      });
      const isCorrect = !this.wrong.length;
      this.$emit("add-record", [
        `${this.gameData.code} ${this.isRain ? "雨量長條圖" : "夜市小吃長條圖"}（${keys
          .map((k) => `${LABELS[k]}：${this.show(exp[k])}`)
          .join("；")}）`,
        keys.map((k) => `${LABELS[k]}：${this.show(this.ans[k])}`).join("；"),
        isCorrect ? "正確" : "錯誤",
      ]);
      this.closePad();
      if (isCorrect) {
        this.answered = true;
        this.feedback = "全部答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.feedback = `紅色的 ${this.wrong.length} 題不對，再看一次圖喔！`;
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
  gap: 0.8rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.chart-box {
  flex: 1.15;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  gap: 0.2rem;
  padding: 0.4rem 0.6rem;
  background-color: #ffffff;
  border-radius: 16px;
}

.chart-title {
  margin: 0;
  text-align: center;
  font-size: 1.25rem;
  font-weight: $font-bold;
  color: #37474f;
}

.chart {
  min-height: 0;
}

.axis-y-name {
  justify-self: start;
}

.axis-x-name {
  justify-self: end;
}

.questions {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.4rem 0.6rem;
  background-color: #ffffff;
  border-radius: 16px;
}

.q {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #263238;

  &--block {
    flex-direction: column;
    align-items: stretch;
    padding: 0.3rem;
    border: 3px solid transparent;
    border-radius: 12px;

    &.is-wrong {
      border-color: #e53935;
      background-color: #ffebee;
    }
  }

  &__text {
    margin: 0;
  }
}

.pick {
  min-height: 2.6rem;
  padding: 0 0.5rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #fffde7;
  border: 3px solid #ffcc80;
  border-radius: 10px;

  &.is-wrong {
    border-color: #e53935;
    background-color: #ffebee;
  }

  &.is-ok {
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.months {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.3rem;
}

.month {
  min-height: 2.4rem;
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #37474f;
  background-color: #f5f5f5;
  border: 2px solid #cfd8dc;
  border-radius: 10px;
  touch-action: manipulation;

  &--on {
    color: #ffffff;
    background-color: #1e88e5;
    border-color: #1565c0;
  }
}

.num {
  min-width: 3.6rem;
  height: 2.6rem;
  font-size: 1.4rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #fffde7;
  border: 3px dashed #fb8c00;
  border-radius: 10px;

  &--active {
    border-style: solid;
    border-color: #1e88e5;
    box-shadow: 0 0 0 3px #90caf9;
  }

  &.is-wrong {
    border-style: solid;
    border-color: #e53935;
    background-color: #ffebee;
  }

  &.is-ok {
    border-style: solid;
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.drop {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
  min-height: 2.6rem;
  min-width: 6rem;
  padding: 0.15rem 0.35rem;
  background-color: #f3f8ff;
  border: 3px dashed #90caf9;
  border-radius: 10px;
  cursor: pointer;

  &--set {
    min-width: 12rem;
  }

  &--ready {
    border-color: #ff9800;
  }

  &--target {
    border-style: solid;
    border-color: #1e88e5;
    background-color: #e3f2fd;
  }

  &.is-wrong {
    border-style: solid;
    border-color: #e53935;
    background-color: #ffebee;
  }

  &.is-ok {
    border-style: solid;
    border-color: #43a047;
    background-color: #e8f5e9;
  }

  &__hint {
    font-size: 0.95rem;
    color: #90a4ae;
  }
}

.chip {
  padding: 0.15rem 0.55rem;
  font-size: 1.05rem;
  color: #ffffff;
  background-color: #5c6bc0;
  border-radius: 999px;
  cursor: pointer;
}

.palette {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.4rem;
  background-color: #fff8e1;
  border-radius: 12px;
}

.card {
  padding: 0.3rem 0.7rem;
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #ffffff;
  background-color: #5c6bc0;
  border: none;
  border-radius: 999px;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &--axis {
    background-color: #fb8c00;
  }

  &--selected {
    outline: 4px solid #ffeb3b;
  }

  &--ghost {
    position: fixed;
    z-index: 2000;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }
}

.feedback {
  margin: 0;
  padding: 0.15rem 0.8rem;
  font-size: 1.1rem;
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
  .game-area {
    gap: 0.5rem;
  }

  .chart-box {
    flex: 0.9;
  }

  .questions {
    flex: 1.1;
    gap: 0.25rem;
    padding: 0.3rem 0.4rem;
  }

  .q {
    gap: 0.25rem;
    font-size: 1rem;
  }

  .pick,
  .num,
  .drop {
    min-height: 2.2rem;
  }

  .num {
    height: 2.2rem;
    min-width: 3rem;
    font-size: 1.2rem;
  }

  .drop {
    min-width: 5rem;

    &--set {
      min-width: 9rem;
    }
  }

  .month {
    min-height: 2.1rem;
    font-size: 0.95rem;
  }

  .palette {
    gap: 0.25rem;
    padding: 0.3rem;
  }

  .card {
    padding: 0.25rem 0.55rem;
    font-size: 1rem;
  }
}
</style>
