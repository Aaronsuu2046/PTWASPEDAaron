<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 上方：統計表 -->
      <table class="stat-table" data-table>
        <caption>
          {{
            gameData.title
          }}
        </caption>
        <tr>
          <th>{{ isDraw ? "上學方式" : "種類" }}</th>
          <td v-for="c in gameData.categories" :key="c">{{ c }}</td>
        </tr>
        <tr>
          <th>人數（人）</th>
          <td v-for="(v, i) in gameData.values" :key="i">{{ v }}</td>
        </tr>
      </table>

      <div class="work" :class="{ 'work--draw': isDraw }">
        <div class="chart-box">
          <p class="chart-title" data-chart-title>{{ gameData.title }}</p>
          <div class="axis-y-name">
            <select
              v-if="isDraw"
              v-model="yName"
              class="pick"
              :class="mark('yName')"
              data-q="yName"
              :disabled="answered"
            >
              <option value="">縱軸名稱（單位）</option>
              <option v-for="o in Y_OPTIONS" :key="o" :value="o">
                {{ o }}
              </option>
            </select>
            <span v-else class="axis-label">{{ gameData.yName }}</span>
          </div>
          <div class="chart">
            <BarChart
              :categories="gameData.categories"
              :values="chartValues"
              :max="chartMax"
              :step="chartStep"
              :label-every="isDraw ? 1 : gameData.labelEvery"
              :show-ticks="!isDraw || !!perCell"
              :wrong-bars="wrongBars"
              :editable="!answered"
              @update:values="onBars"
            />
          </div>
          <div class="axis-x-name">
            <select
              v-if="isDraw"
              v-model="xName"
              class="pick"
              :class="mark('xName')"
              data-q="xName"
              :disabled="answered"
            >
              <option value="">橫軸名稱</option>
              <option v-for="o in X_OPTIONS" :key="o" :value="o">
                {{ o }}
              </option>
            </select>
            <span v-else class="axis-label">{{ gameData.xName }}</span>
          </div>
        </div>

        <div class="side">
          <p class="howto">
            {{
              isDraw
                ? "照著步驟畫出長條圖："
                : "依照上面的統計表，拖曳（或點）長條，拉到正確的高度。"
            }}
          </p>
          <!-- 第 2 關：教案五步驟 -->
          <ol v-if="isDraw" class="steps" data-steps>
            <li>標題：{{ gameData.title }}</li>
            <li>橫軸名稱和類別</li>
            <li>縱軸名稱與單位</li>
            <li>
              刻度：每一格代表
              <select
                v-model.number="perCell"
                class="pick pick--small"
                :class="mark('perCell')"
                data-q="perCell"
                :disabled="answered"
              >
                <option :value="0">？</option>
                <option v-for="o in PER_CELL" :key="o" :value="o">
                  {{ o }}
                </option>
              </select>
              人
            </li>
            <li>畫長條：拖曳柱頂的圓點，或點那一格</li>
          </ol>
          <p class="tip">
            每一小格代表
            <strong>{{ isDraw ? perCell || "？" : gameData.step }}</strong>
            人；柱子會自動對齊格線。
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
      </div>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import BarChart from "./games/StatChart/BarChart.vue";

const X_OPTIONS = ["上學方式", "人數（人）", "年級"];
const Y_OPTIONS = ["人數（人）", "上學方式", "時間（分）"];
const PER_CELL = [1, 2, 5];

// 繪製長條圖（兩關，每關一組題目）
// 第 1 關 { categories, values, step, max, labelEvery, xName, yName }：軸名稱和類別已給，
//   拖曳或點格子把每根長條拉到統計表的數量，柱高吸附到每格 step；送出逐柱驗證
// 第 2 關 { title, categories, values, xName, yName, perCell, cells }：照教案五步驟，
//   下拉選橫軸名稱、縱軸名稱（含單位）、每格代表幾人，再畫長條；
//   長條以格數記錄，數量＝格數 × 每格人數，所以換刻度時柱子的格數不變
export default {
  name: "MA40A3",
  components: { BarChart },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      X_OPTIONS,
      Y_OPTIONS,
      PER_CELL,
      // 第 1 關：數量；第 2 關：格數
      bars: [],
      xName: "",
      yName: "",
      perCell: 0,
      wrong: [],
      wrongBars: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "看圖回答問題";
    },
    isDraw() {
      return this.gameData.cells != null;
    },
    unit() {
      return this.perCell || 1;
    },
    chartStep() {
      return this.isDraw ? this.unit : this.gameData.step;
    },
    chartMax() {
      return this.isDraw ? this.gameData.cells * this.unit : this.gameData.max;
    },
    chartValues() {
      return this.isDraw
        ? this.bars.map((c) => (c == null ? null : c * this.unit))
        : this.bars;
    },
  },
  watch: {
    gameData: {
      handler() {
        this.bars = this.gameData.categories.map(() => null);
        this.xName = "";
        this.yName = "";
        this.perCell = 0;
        this.wrong = [];
        this.wrongBars = [];
        this.answered = false;
        this.feedback = "";
      },
      immediate: true,
    },
    xName() {
      this.clearMark("xName");
    },
    yName() {
      this.clearMark("yName");
    },
    perCell() {
      this.clearMark("perCell");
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
    clearMark(key) {
      this.wrong = this.wrong.filter((k) => k !== key);
      this.feedback = "";
    },
    onBars(values) {
      if (this.answered) return;
      const next = this.isDraw
        ? values.map((v) => (v == null ? null : Math.round(v / this.unit)))
        : values;
      this.wrongBars = this.wrongBars.filter((i) => next[i] === this.bars[i]);
      this.bars = next;
      this.feedback = "";
    },
    barValue(i) {
      const b = this.bars[i];
      if (b == null) return null;
      return this.isDraw ? b * this.unit : b;
    },
    checkAnswer() {
      if (this.answered) return;
      const q = this.gameData;
      const fields = this.isDraw
        ? { xName: this.xName, yName: this.yName, perCell: this.perCell }
        : {};
      const emptyFields = Object.keys(fields).filter((k) => !fields[k]);
      const emptyBars = this.bars
        .map((b, i) => (b == null ? i : -1))
        .filter((i) => i >= 0);
      if (emptyFields.length || emptyBars.length) {
        this.wrong = emptyFields;
        this.wrongBars = emptyBars;
        this.feedback = emptyBars.length
          ? "每一根長條都要畫喔！"
          : "步驟裡的空格還沒選完喔！";
        return;
      }
      this.wrong = this.isDraw
        ? Object.keys(fields).filter((k) => fields[k] !== q[k])
        : [];
      this.wrongBars = q.values
        .map((v, i) => (this.barValue(i) === v ? -1 : i))
        .filter((i) => i >= 0);
      const isCorrect = !this.wrong.length && !this.wrongBars.length;
      const drawn = q.categories
        .map((c, i) => `${c}${this.barValue(i)}`)
        .join("、");
      const want = q.categories.map((c, i) => `${c}${q.values[i]}`).join("、");
      this.$emit("add-record", [
        `${q.code} ${q.title}（${
          this.isDraw
            ? `橫軸 ${q.xName}、縱軸 ${q.yName}、每格 ${q.perCell} 人、`
            : ""
        }${want}）`,
        `${
          this.isDraw
            ? `橫軸 ${this.xName}、縱軸 ${this.yName}、每格 ${this.perCell} 人、`
            : ""
        }${drawn}`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "畫對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      const tips = [];
      if (this.wrong.length) tips.push("紅色的空格選錯了");
      if (this.wrongBars.length)
        tips.push(
          `紅框的 ${this.wrongBars.length} 根長條高度不對，對照統計表再拉一次`
        );
      this.feedback = `${tips.join("；")}。`;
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
  gap: 0.4rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.stat-table {
  align-self: center;
  border-collapse: collapse;
  background-color: #ffffff;
  font-size: 1.1rem;
  font-weight: $font-bold;

  caption {
    caption-side: top;
    padding: 0 0 0.15rem;
    text-align: center;
    font-weight: $font-bold;
    color: #37474f;
  }

  th,
  td {
    padding: 0.15rem 0.7rem;
    text-align: center;
    border: 2px solid #90a4ae;
  }

  th {
    background-color: #e3f2fd;
    color: #0d47a1;
  }
}

.work {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 0.8rem;

  // 第 2 關：教案五步驟放在左下角
  &--draw {
    flex-direction: row-reverse;

    .side {
      justify-content: flex-end;
    }
  }
}

.chart-box {
  flex: 1.4;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  gap: 0.15rem;
  padding: 0.3rem 0.6rem;
  background-color: #ffffff;
  border-radius: 16px;
}

.chart-title {
  margin: 0;
  text-align: center;
  font-size: 1.15rem;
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

.axis-label {
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #37474f;
}

.side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.5rem 0.7rem;
  background-color: #ffffff;
  border-radius: 16px;
}

.howto {
  margin: 0;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #0d47a1;
}

.steps {
  margin: 0;
  padding-left: 1.6rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #263238;
}

.tip {
  margin: 0;
  font-size: 1.05rem;
  color: #5d4037;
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

  &--small {
    min-height: 2.2rem;
  }

  &.is-wrong {
    border-color: #e53935;
    background-color: #ffebee;
  }

  &.is-ok {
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
  .stat-table {
    font-size: 0.95rem;

    th,
    td {
      padding: 0.1rem 0.4rem;
    }
  }

  .chart-box {
    flex: 1.6;
  }

  .howto,
  .steps {
    font-size: 1rem;
  }
}
</style>
