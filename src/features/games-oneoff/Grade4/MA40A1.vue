<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 第 1 關：機車象形圖 -->
      <div v-if="isScooter" class="chart-box">
        <p class="chart-title">悠閒機車行 111 年機車顏色銷售</p>
        <p class="legend">
          <svg :viewBox="SCOOTER_BOX" class="legend__icon">
            <image :href="scooterOf('紅')" x="0" y="0" />
          </svg>
          代表 1,000 臺
        </p>
        <div class="picto">
          <div
            v-for="(c, i) in gameData.colors"
            :key="c"
            class="picto__row"
            :class="{ 'picto__row--selected': selected === c }"
            :data-card="c"
            @pointerdown="startDrag($event, c)"
            @click="tapCard(c)"
          >
            <span class="picto__label" :style="{ '--swatch': SWATCH[c] }">
              {{ c }}色
            </span>
            <span class="picto__icons">
              <svg
                v-for="k in gameData.icons[i]"
                :key="k"
                :viewBox="SCOOTER_BOX"
                class="picto__icon"
                data-icon
              >
                <image :href="scooterOf(c)" x="0" y="0" />
              </svg>
            </span>
          </div>
        </div>
      </div>

      <!-- 第 2 關：臺灣景點地圖 -->
      <div v-else class="chart-box chart-box--map">
        <p class="chart-title">{{ gameData.year }} 年臺灣景點遊客人次</p>
        <div class="map">
          <TaiwanSpotMap
            :spots="spotList"
            unit="萬人次"
            :selected="selected"
            @card-down="startDrag"
            @card-tap="tapCard"
          />
        </div>
      </div>

      <div class="questions">
        <template v-if="isScooter">
          <table class="sheet">
            <tr>
              <th>顏色</th>
              <th>臺數</th>
            </tr>
            <tr v-for="(c, i) in gameData.colors" :key="c">
              <td>{{ c }}色</td>
              <td>
                <button
                  type="button"
                  class="num"
                  :class="[mark(`cnt${i}`), inputClass(`cnt${i}`)]"
                  data-pad-field
                  :data-q="`cnt${i}`"
                  @click="openPad($event, `cnt${i}`)"
                >
                  {{ ans[`cnt${i}`] }}
                </button>
              </td>
            </tr>
            <tr class="sheet__total">
              <td>總計</td>
              <td data-sum>{{ sheetSum }}</td>
            </tr>
          </table>
          <div class="qs">
            <p class="q">
              賣最多的是
              <span
                class="drop"
                :class="[mark('most'), dropClass('most')]"
                data-drop="most"
                @click="tapDrop('most')"
              >
                <span v-if="ans.most" class="chip">{{ ans.most }}色</span>
                <span v-else class="drop__hint">拉進來</span>
              </span>
              ，共
              <button
                type="button"
                class="num"
                :class="[mark('mostCount'), inputClass('mostCount')]"
                data-pad-field
                data-q="mostCount"
                @click="openPad($event, 'mostCount')"
              >
                {{ ans.mostCount }}
              </button>
              臺
            </p>
            <p class="q">
              {{ gameData.compare.more }}色比{{ gameData.compare.less }}色多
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
              臺
            </p>
            <p class="q">
              111 年總共賣出
              <button
                type="button"
                class="num"
                :class="[mark('total'), inputClass('total')]"
                data-pad-field
                data-q="total"
                @click="openPad($event, 'total')"
              >
                {{ ans.total }}
              </button>
              臺
            </p>
            <p class="tip">
              點左邊的顏色或機車，再點「拉進來」；也可以直接拖過去
            </p>
          </div>
        </template>

        <template v-else>
          <p v-for="key in ['most', 'least']" :key="key" class="q">
            人次最{{ key === "most" ? "多" : "少" }}的是
            <span
              class="drop"
              :class="[mark(key), dropClass(key)]"
              :data-drop="key"
              @click="tapDrop(key)"
            >
              <span v-if="ans[key]" class="chip">{{ ans[key] }}</span>
              <span v-else class="drop__hint">拉進來</span>
            </span>
            ，有
            <select
              v-model="ans[`${key}Value`]"
              class="pick"
              :class="mark(`${key}Value`)"
              :data-q="`${key}Value`"
              :disabled="answered"
              @change="changed(`${key}Value`)"
            >
              <option value="">選人次</option>
              <option v-for="v in valueOptions" :key="v" :value="String(v)">
                {{ v }} 萬人次
              </option>
            </select>
          </p>
          <p class="q q--title">人次由多到少排排看：</p>
          <div class="ranks">
            <span v-for="k in 5" :key="k" class="rank">
              <b>{{ k }}</b>
              <span
                class="drop drop--rank"
                :class="[mark(`rank${k - 1}`), dropClass(`rank${k - 1}`)]"
                :data-drop="`rank${k - 1}`"
                @click="tapDrop(`rank${k - 1}`)"
              >
                <span v-if="ans[`rank${k - 1}`]" class="chip">
                  {{ ans[`rank${k - 1}`] }}
                </span>
                <span v-else class="drop__hint">拉進來</span>
              </span>
            </span>
          </div>
          <div class="palette" data-palette>
            <button
              v-for="s in gameData.spots"
              :key="s"
              type="button"
              class="card"
              :class="{ 'card--selected': selected === s }"
              :data-card="s"
              :disabled="answered"
              @pointerdown="startDrag($event, s)"
              @click="tapCard(s)"
            >
              {{ s }}
            </button>
          </div>
          <p class="tip">
            拖曳地圖上的景點卡或下面的名稱；也可以先點名稱，再點空格
          </p>
        </template>

        <p
          class="feedback"
          :class="{ 'feedback--ok': answered, 'feedback--hidden': !feedback }"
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
      {{ isScooter ? `${drag.card}色` : drag.card }}
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets } from "@/lib/get-assets.js";
import FieldPad from "./games/Common/FieldPad.vue";
import TaiwanSpotMap from "./games/TaiwanMap/TaiwanSpotMap.vue";

const DRAG_THRESHOLD = 8;
// 圖庫車1～車5 依圖色對應（車1 紫、車2 紅、車3 黃、車4 藍、車5 綠）
const SCOOTER = {
  紅: "車2.png",
  藍: "車4.png",
  黃: "車3.png",
  綠: "車5.png",
  紫: "車1.png",
};
// 原圖 2160×1620，機車在中間這一塊
const SCOOTER_BOX = "700 550 730 500";
const SWATCH = {
  紅: "#d32f2f",
  藍: "#1976d2",
  黃: "#fbc02d",
  綠: "#43a047",
  紫: "#ab47bc",
};

// 報讀生活中的統計圖（兩關，每關由執行環境從 5 組抽 1 組，所有小題都對才過關）
// 第 1 關 { kind: "scooter", colors, icons, unit, counts, most, mostCount, compare, total }：
//   機車象形圖，每個圖示 1,000 臺；右表填各色臺數（總計由程式相加），再答最多的顏色（拖曳／點選）與臺數、兩色差、總臺數
// 第 2 關 { kind: "spots", year, spots, values, rank, most, least }：臺灣地圖標示五個景點的萬人次；
//   拖曳景點卡或名稱填最多、最少與由多到少的排名，對應人次用下拉選單
export default {
  name: "MA40A1",
  components: { FieldPad, TaiwanSpotMap },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      SWATCH,
      SCOOTER_BOX,
      ans: {},
      active: null,
      activeEl: null,
      wrong: [],
      answered: false,
      feedback: "",
      selected: null,
      drag: null,
      dropHint: null,
      suppressClick: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "看圖回答問題";
    },
    isScooter() {
      return this.gameData.kind === "scooter";
    },
    spotList() {
      return this.gameData.spots.map((name, i) => ({
        name,
        value: this.gameData.values[i],
      }));
    },
    valueOptions() {
      return [...this.gameData.values];
    },
    sheetSum() {
      if (!this.isScooter) return "";
      const vals = this.gameData.colors.map((c, i) => this.ans[`cnt${i}`]);
      if (vals.some((v) => !v)) return "—";
      return vals.reduce((s, v) => s + Number(v), 0);
    },
    expected() {
      const q = this.gameData;
      const exp = {};
      if (this.isScooter) {
        q.counts.forEach((n, i) => {
          exp[`cnt${i}`] = String(n);
        });
        exp.most = q.most;
        exp.mostCount = String(q.mostCount);
        exp.diff = String(q.compare.diff);
        exp.total = String(q.total);
      } else {
        exp.most = q.most.name;
        exp.mostValue = String(q.most.value);
        exp.least = q.least.name;
        exp.leastValue = String(q.least.value);
        q.rank.forEach((s, k) => {
          exp[`rank${k}`] = s;
        });
      }
      return exp;
    },
  },
  watch: {
    gameData: {
      handler() {
        this.ans = Object.fromEntries(
          Object.keys(this.expected).map((k) => [k, ""])
        );
        this.closePad();
        this.cancelDrag();
        this.selected = null;
        this.wrong = [];
        this.answered = false;
        this.feedback = "";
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
    scooterOf(color) {
      return getGameAssets("MA40A1", SCOOTER[color]);
    },
    mark(key) {
      return { "is-wrong": this.wrong.includes(key), "is-ok": this.answered };
    },
    changed(key) {
      this.wrong = this.wrong.filter((k) => k !== key);
      this.feedback = "";
    },
    inputClass(key) {
      return { "num--active": this.active === key && !this.answered };
    },
    openPad(event, key) {
      if (this.answered) return;
      this.selected = null;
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
      const cur = this.ans[k] || "";
      let next = cur;
      if (key === "clear") next = "";
      else if (key === "←") next = cur.slice(0, -1);
      else if (/^\d$/.test(key) && cur.length < 5)
        next = cur === "0" ? key : cur + key;
      this.ans[k] = next;
      this.changed(k);
    },

    // ── 拖曳／點選：來源是顏色列、景點卡或名稱卡，目的地是 [data-drop] ──
    dropClass(key) {
      return {
        "drop--target": this.dropHint === key,
        "drop--ready": !!this.selected,
      };
    },
    place(key, card) {
      if (this.answered || !card) return false;
      this.ans[key] = card;
      this.changed(key);
      return true;
    },
    tapCard(card) {
      if (this.answered) return;
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      this.closePad();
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
        this.closePad();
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

    checkAnswer() {
      if (this.answered) return;
      const exp = this.expected;
      const keys = Object.keys(exp);
      const empty = keys.filter((k) => !this.ans[k]);
      if (empty.length) {
        this.wrong = empty;
        this.feedback = `還有 ${empty.length} 題沒有作答喔！`;
        return;
      }
      this.wrong = keys.filter((k) => String(this.ans[k]) !== exp[k]);
      const isCorrect = !this.wrong.length;
      const title = this.isScooter
        ? "機車顏色銷售象形圖"
        : `${this.gameData.year} 年景點遊客人次`;
      this.$emit("add-record", [
        `${this.gameData.code} ${title}（${keys.map((k) => exp[k]).join("、")}）`,
        keys.map((k) => this.ans[k]).join("、"),
        isCorrect ? "正確" : "錯誤",
      ]);
      this.closePad();
      this.selected = null;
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
  flex: 1.1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.5rem 0.7rem;
  background-color: #ffffff;
  border-radius: 16px;

  &--map {
    flex: 1.25;
  }
}

.chart-title {
  margin: 0;
  text-align: center;
  font-size: 1.25rem;
  font-weight: $font-bold;
  color: #37474f;
}

.legend {
  margin: 0;
  align-self: flex-end;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.1rem 0.6rem;
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #37474f;
  background-color: #fff8e1;
  border-radius: 999px;

  &__icon {
    width: 3rem;
    height: 2rem;
  }
}

.picto {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;

  &__row {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.4rem;
    border: 3px solid #eceff1;
    border-radius: 12px;
    cursor: grab;
    touch-action: none;
    user-select: none;

    &--selected {
      border-color: #1e88e5;
      background-color: #e3f2fd;
    }
  }

  &__label {
    flex: none;
    width: 4.2rem;
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 1.2rem;
    font-weight: $font-bold;
    color: #263238;

    &::before {
      content: "";
      width: 1rem;
      height: 1rem;
      border-radius: 50%;
      background-color: var(--swatch);
    }
  }

  &__icons {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    gap: 0.2rem;
  }

  &__icon {
    width: 4.2rem;
    height: 100%;
    max-height: 3rem;
    pointer-events: none;
  }
}

.map {
  flex: 1;
  min-height: 0;
}

.questions {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.5rem 0.7rem;
  background-color: #ffffff;
  border-radius: 16px;
}

.sheet {
  border-collapse: collapse;
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #263238;

  th,
  td {
    padding: 0.1rem 0.6rem;
    border: 2px solid #b0bec5;
    text-align: center;
  }

  th {
    background-color: #e3f2fd;
  }

  &__total td {
    background-color: #fff8e1;
    font-size: 1.25rem;
    color: #0d47a1;
  }
}

.qs {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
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

  &--title {
    color: #0d47a1;
  }
}

.tip {
  margin: 0;
  font-size: 0.95rem;
  font-weight: $font-bold;
  color: #607d8b;
}

.drop {
  min-width: 5.6rem;
  min-height: 2.5rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 0.4rem;
  background-color: #fffde7;
  border: 3px dashed #fb8c00;
  border-radius: 12px;
  cursor: pointer;

  &--ready {
    background-color: #e3f2fd;
    border-color: #1e88e5;
  }

  &--target {
    background-color: #bbdefb;
    border-style: solid;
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
    color: #fb8c00;
  }

  &--rank {
    min-width: 6.4rem;
  }
}

.chip {
  padding: 0.1rem 0.5rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #ffffff;
  background-color: #5c6bc0;
  border-radius: 999px;
}

.ranks {
  display: grid;
  grid-template-columns: repeat(2, auto);
  justify-content: start;
  gap: 0.35rem 0.8rem;
}

.rank {
  display: flex;
  align-items: center;
  gap: 0.3rem;

  b {
    width: 1.8rem;
    height: 1.8rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.05rem;
    color: #ffffff;
    background-color: #fb8c00;
    border-radius: 50%;
  }
}

.palette {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.card {
  min-height: 2.5rem;
  padding: 0 0.8rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #263238;
  background-color: #fff3e0;
  border: 3px solid #ffb74d;
  border-radius: 12px;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &--selected {
    color: #ffffff;
    background-color: #1e88e5;
    border-color: #1565c0;
  }

  &--ghost {
    position: fixed;
    z-index: 2000;
    transform: translate(-50%, -50%);
    pointer-events: none;
    display: flex;
    align-items: center;
    background-color: #ffe0b2;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
  }
}

.pick {
  min-height: 2.5rem;
  padding: 0 0.4rem;
  font-size: 1.1rem;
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

.num {
  min-width: 4.6rem;
  height: 2.4rem;
  font-size: 1.35rem;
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

.feedback {
  margin: auto 0 0;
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

  .q {
    font-size: 1.05rem;
  }

  .picto__icon {
    width: 3.2rem;
  }

  .chart-box--map {
    flex: 1.05;
  }

  .questions {
    padding: 0.4rem 0.5rem;
    gap: 0.35rem;
  }

  .drop {
    min-width: 4.6rem;
  }

  .drop--rank {
    min-width: 5.2rem;
  }

  .pick {
    font-size: 1rem;
  }

  .card {
    padding: 0 0.5rem;
    font-size: 1rem;
  }

  .tip {
    font-size: 0.85rem;
  }
}
</style>
