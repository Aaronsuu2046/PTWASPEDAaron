<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div class="chart-box">
        <p class="chart-title">{{ chartTitle }}</p>
        <span class="axis-label axis-label--y">{{ yName }}</span>
        <div class="chart">
          <GroupBarChart
            v-if="kind === 'grade'"
            :categories="GRADES.map((g) => `${g}年級`)"
            :series="[
              { name: '男生', color: '#42a5f5', values: gameData.boys },
              { name: '女生', color: '#f06292', values: gameData.girls },
            ]"
            :max="gradeMax"
            :step="5"
            :label-every="4"
          />
          <StackBarChart
            v-else-if="kind === 'color'"
            :categories="gameData.colors.map((c) => `${c}色`)"
            :series="[
              { name: '男生', color: '#42a5f5', values: gameData.boys },
              { name: '女生', color: '#f06292', values: gameData.girls },
            ]"
            :swatches="gameData.colors.map((c) => SWATCH[c])"
            :max="colorMax"
            :step="1"
            :label-every="2"
          />
          <LineChart
            v-else
            :labels="gameData.days"
            :values="gameData.high"
            :values2="gameData.low"
            :y-min="24"
            :y-max="34"
            :step="0.5"
            :label-every="2"
            color="#e53935"
            color2="#1e88e5"
            show-values
            :legend="['最高溫', '最低溫']"
          />
        </div>
        <span class="axis-label axis-label--x">{{ xName }}</span>
      </div>

      <div class="questions">
        <!-- 第 1 關：各年級男女生人數 -->
        <template v-if="kind === 'grade'">
          <p class="q q--title">每個年級共有幾人？</p>
          <div class="totals">
            <span v-for="(g, k) in GRADES" :key="g" class="total">
              {{ g }}年級
              <button
                type="button"
                class="num num--small"
                :class="[mark(`total${k}`), inputClass(`total${k}`)]"
                data-pad-field
                :data-q="`total${k}`"
                @click="openPad($event, `total${k}`)"
              >
                {{ ans[`total${k}`] }}
              </button>
              人
            </span>
          </div>
          <p v-for="who in ['boy', 'girl']" :key="who" class="q">
            {{ who === "boy" ? "男" : "女" }}生最多的是
            <select
              v-model="ans[`${who}Grade`]"
              class="pick"
              :class="mark(`${who}Grade`)"
              :data-q="`${who}Grade`"
              :disabled="answered"
              @change="changed(`${who}Grade`)"
            >
              <option value="">選年級</option>
              <option v-for="g in GRADES" :key="g" :value="String(g)">
                {{ g }}年級
              </option>
            </select>
            ，有
            <button
              type="button"
              class="num"
              :class="[mark(`${who}Max`), inputClass(`${who}Max`)]"
              data-pad-field
              :data-q="`${who}Max`"
              @click="openPad($event, `${who}Max`)"
            >
              {{ ans[`${who}Max`] }}
            </button>
            人
          </p>
          <p class="q">
            男、女生人數相差最多的是
            <select
              v-model="ans.diffGrade"
              class="pick"
              :class="mark('diffGrade')"
              data-q="diffGrade"
              :disabled="answered"
              @change="changed('diffGrade')"
            >
              <option value="">選年級</option>
              <option v-for="g in GRADES" :key="g" :value="String(g)">
                {{ g }}年級
              </option>
            </select>
          </p>
          <p class="q">
            全校男生共
            <button
              type="button"
              class="num"
              :class="[mark('boySum'), inputClass('boySum')]"
              data-pad-field
              data-q="boySum"
              @click="openPad($event, 'boySum')"
            >
              {{ ans.boySum }}
            </button>
            人，女生共
            <button
              type="button"
              class="num"
              :class="[mark('girlSum'), inputClass('girlSum')]"
              data-pad-field
              data-q="girlSum"
              @click="openPad($event, 'girlSum')"
            >
              {{ ans.girlSum }}
            </button>
            人
          </p>
        </template>

        <!-- 第 2 關：喜歡的顏色（橫向堆疊長條圖） -->
        <template v-else-if="kind === 'color'">
          <p class="q">
            喜歡的人最多的顏色是
            <select
              v-model="ans.most"
              class="pick"
              :class="mark('most')"
              data-q="most"
              :disabled="answered"
              @change="changed('most')"
            >
              <option value="">選顏色</option>
              <option v-for="c in gameData.colors" :key="c" :value="c">
                {{ c }}色
              </option>
            </select>
          </p>
          <p class="q">
            喜歡{{ gameData.ask.color }}色的男生和女生相差
            <button
              type="button"
              class="num"
              :class="[mark('askDiff'), inputClass('askDiff')]"
              data-pad-field
              data-q="askDiff"
              @click="openPad($event, 'askDiff')"
            >
              {{ ans.askDiff }}
            </button>
            人
          </p>
          <p class="q">
            男生和女生人數相差最多的顏色是
            <select
              v-model="ans.diffColor"
              class="pick"
              :class="mark('diffColor')"
              data-q="diffColor"
              :disabled="answered"
              @change="changed('diffColor')"
            >
              <option value="">選顏色</option>
              <option v-for="c in gameData.colors" :key="c" :value="c">
                {{ c }}色
              </option>
            </select>
          </p>
        </template>

        <!-- 第 3 關：一週最高溫與最低溫（雙折線圖） -->
        <template v-else>
          <p class="q">
            星期{{ gameData.read.day }}的最高溫是
            <button
              type="button"
              class="num"
              :class="[mark('readHigh'), inputClass('readHigh')]"
              data-pad-field
              data-q="readHigh"
              @click="openPad($event, 'readHigh')"
            >
              {{ ans.readHigh }}
            </button>
            °C，最低溫是
            <button
              type="button"
              class="num"
              :class="[mark('readLow'), inputClass('readLow')]"
              data-pad-field
              data-q="readLow"
              @click="openPad($event, 'readLow')"
            >
              {{ ans.readLow }}
            </button>
            °C
          </p>
          <p v-for="key in ['weekHigh', 'weekLow']" :key="key" class="q">
            這一週{{ key === "weekHigh" ? "最高溫最高" : "最低溫最低" }}的是
            <select
              v-model="ans[key]"
              class="pick"
              :class="mark(key)"
              :data-q="key"
              :disabled="answered"
              @change="changed(key)"
            >
              <option value="">選星期</option>
              <option v-for="d in gameData.days" :key="d" :value="d">
                星期{{ d }}
              </option>
            </select>
          </p>
          <p class="q">
            一天中最高溫和最低溫相差{{ gameData.diff.kind }}的是
            <select
              v-model="ans.diffDay"
              class="pick"
              :class="mark('diffDay')"
              data-q="diffDay"
              :disabled="answered"
              @change="changed('diffDay')"
            >
              <option value="">選星期</option>
              <option v-for="d in gameData.days" :key="d" :value="d">
                星期{{ d }}
              </option>
            </select>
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
        :decimal="kind === 'temp2'"
        @press="press"
        @close="closePad"
      />
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import FieldPad from "./games/Common/FieldPad.vue";
import GroupBarChart from "./games/StatChart/GroupBarChart.vue";
import StackBarChart from "./games/StatChart/StackBarChart.vue";
import LineChart from "./games/StatChart/LineChart.vue";

const GRADES = [1, 2, 3, 4, 5, 6];
const SWATCH = {
  藍: "#1e88e5",
  綠: "#43a047",
  黃: "#fdd835",
  白: "#ffffff",
  紅: "#e53935",
};

// 閱讀複雜的統計圖（三關，每關一組題目，所有小題都對才過關）
// 第 1 關 { kind: "grade", boys, girls, totals, boyMax, girlMax, diffMax, boySum, girlSum }：
//   各年級男女生的複式長條圖；填各年級總人數、男／女生最多的年級與人數、相差最多的年級、全校男女生人數
// 第 2 關 { kind: "color", colors, boys, girls, most, ask, diffMax }：喜歡的顏色橫向堆疊長條圖
// 第 3 關 { kind: "temp2", days, high, low, read, diff, weekHigh, weekLow }：一週最高溫／最低溫的雙折線圖
// diffMax 有並列時，選其中任何一個都算對
export default {
  name: "MA40A5",
  components: { FieldPad, GroupBarChart, StackBarChart, LineChart },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      GRADES,
      SWATCH,
      ans: {},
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
    kind() {
      return this.gameData.kind;
    },
    chartTitle() {
      if (this.kind === "grade") return "各年級男生和女生的人數";
      if (this.kind === "color") return "男生和女生喜歡的顏色";
      return "一週的最高溫和最低溫";
    },
    yName() {
      if (this.kind === "grade") return "人數（人）";
      if (this.kind === "color") return "顏色";
      return "氣溫（°C）";
    },
    xName() {
      if (this.kind === "grade") return "年級";
      if (this.kind === "color") return "人數（人）";
      return "星期";
    },
    gradeMax() {
      const top = Math.max(...this.gameData.boys, ...this.gameData.girls);
      return Math.ceil((top + 5) / 20) * 20;
    },
    colorMax() {
      const top = Math.max(
        ...this.gameData.boys.map((b, i) => b + this.gameData.girls[i])
      );
      return Math.ceil((top + 1) / 2) * 2;
    },
    // 每一小題可接受的答案（字串陣列）
    expected() {
      const q = this.gameData;
      const exp = {};
      if (this.kind === "grade") {
        q.totals.forEach((t, k) => {
          exp[`total${k}`] = [String(t)];
        });
        exp.boyGrade = [String(q.boyMax.grade)];
        exp.boyMax = [String(q.boyMax.value)];
        exp.girlGrade = [String(q.girlMax.grade)];
        exp.girlMax = [String(q.girlMax.value)];
        exp.diffGrade = q.diffMax.map(String);
        exp.boySum = [String(q.boySum)];
        exp.girlSum = [String(q.girlSum)];
      } else if (this.kind === "color") {
        exp.most = [q.most];
        exp.askDiff = [String(q.ask.diff)];
        exp.diffColor = [...q.diffMax];
      } else {
        exp.readHigh = [String(q.read.high)];
        exp.readLow = [String(q.read.low)];
        exp.weekHigh = [q.weekHigh];
        exp.weekLow = [q.weekLow];
        exp.diffDay = [q.diff.day];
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
  },
  methods: {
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
      else if (key === "." && this.kind === "temp2") {
        if (cur && !cur.includes(".")) next = cur + ".";
      } else if (/^\d$/.test(key) && cur.replace(".", "").length < 3) {
        if (cur.includes(".") && cur.split(".")[1].length >= 1) next = cur;
        else next = cur === "0" ? key : cur + key;
      }
      this.ans[k] = next;
      this.changed(k);
    },
    // 數字題用數值比較（32.60 和 32.6 一樣）；選擇題比較文字
    isRight(key) {
      const a = String(this.ans[key]);
      return this.expected[key].some((e) =>
        /^\d/.test(e) && /^\d/.test(a)
          ? Math.round(Number(a) * 10) === Math.round(Number(e) * 10)
          : a === e
      );
    },
    checkAnswer() {
      if (this.answered) return;
      const keys = Object.keys(this.expected);
      const empty = keys.filter((k) => !this.ans[k]);
      if (empty.length) {
        this.wrong = empty;
        this.feedback = `還有 ${empty.length} 題沒有作答喔！`;
        return;
      }
      this.wrong = keys.filter((k) => !this.isRight(k));
      const isCorrect = !this.wrong.length;
      this.$emit("add-record", [
        `${this.gameData.code} ${this.chartTitle}（${keys
          .map((k) => this.expected[k].join("或"))
          .join("、")}）`,
        keys.map((k) => this.ans[k]).join("、"),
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
  flex: 1.2;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  gap: 0.15rem;
  padding: 0.4rem 0.6rem;
  background-color: #ffffff;
  border-radius: 16px;
}

.chart-title {
  margin: 0;
  text-align: center;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #37474f;
}

.chart {
  min-height: 0;
}

.axis-label {
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #37474f;

  &--y {
    justify-self: start;
  }

  &--x {
    justify-self: end;
  }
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

.q {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  padding: 0.1rem 0.2rem;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #263238;
  border: 3px solid transparent;
  border-radius: 10px;

  &--title {
    color: #0d47a1;
  }
}

.totals {
  display: grid;
  grid-template-columns: repeat(3, auto);
  justify-content: start;
  gap: 0.3rem 0.8rem;
}

.total {
  display: flex;
  white-space: nowrap;
  align-items: center;
  gap: 0.25rem;
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #263238;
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
  min-width: 3.8rem;
  height: 2.5rem;
  font-size: 1.4rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #fffde7;
  border: 3px dashed #fb8c00;
  border-radius: 10px;

  &--small {
    min-width: 3.4rem;
    height: 2.3rem;
    font-size: 1.25rem;
  }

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
    flex: 1.2;
  }

  .questions {
    padding: 0.4rem 0.5rem;
  }

  .totals {
    gap: 0.3rem 0.5rem;
  }

  .num--small {
    min-width: 3rem;
    font-size: 1.15rem;
  }

  .q {
    font-size: 1rem;
  }

  .total {
    gap: 0.15rem;
    font-size: 0.9rem;
  }
}
</style>
