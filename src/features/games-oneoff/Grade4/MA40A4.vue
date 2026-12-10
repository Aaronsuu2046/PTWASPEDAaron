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
          <LineChart
            :labels="gameData.labels"
            :values="gameData.values"
            :y-min="gameData.yMin"
            :y-max="gameData.yMax"
            :step="1"
            :label-every="5"
            :color="isTemp ? '#e53935' : '#1e88e5'"
          />
        </div>
        <span class="axis-label axis-label--x">{{ xName }}</span>
      </div>

      <div class="questions">
        <!-- 讀值 -->
        <p v-for="(r, k) in gameData.reads" :key="r.label" class="q">
          {{ readText(r) }}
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
          {{ isTemp ? "°C" : "公分" }}
        </p>

        <!-- 第 1 關：最高／最低時刻、三段變化 -->
        <template v-if="isTemp">
          <p v-for="key in ['maxAt', 'minAt']" :key="key" class="q">
            氣溫最{{ key === "maxAt" ? "高" : "低" }}的時刻是
            <select
              v-model="ans[key]"
              class="pick"
              :class="mark(key)"
              :data-q="key"
              :disabled="answered"
            >
              <option value="">選時刻</option>
              <option v-for="l in gameData.labels" :key="l" :value="l">
                {{ l }}
              </option>
            </select>
          </p>
          <p class="q q--title">下面每一段線是上升、不變，還是下降？</p>
          <div class="segments">
            <div
              v-for="(seg, k) in gameData.segments"
              :key="k"
              class="segment"
              :class="mark(`seg${k}`)"
              :data-q="`seg${k}`"
            >
              <svg viewBox="0 0 100 60" class="segment__pic">
                <line
                  x1="12"
                  :y1="SEG_Y[seg][0]"
                  x2="88"
                  :y2="SEG_Y[seg][1]"
                  stroke="#e53935"
                  stroke-width="5"
                  stroke-linecap="round"
                />
                <circle cx="12" :cy="SEG_Y[seg][0]" r="5" fill="#e53935" />
                <circle cx="88" :cy="SEG_Y[seg][1]" r="5" fill="#e53935" />
              </svg>
              <div class="segment__opts">
                <button
                  v-for="o in TRENDS"
                  :key="o"
                  type="button"
                  class="opt"
                  :class="{ 'opt--on': ans[`seg${k}`] === o }"
                  :data-opt="o"
                  :disabled="answered"
                  @click="choose(`seg${k}`, o)"
                >
                  {{ o }}
                </button>
              </div>
            </div>
          </div>
        </template>

        <!-- 第 2 關：省略、不變、增加 -->
        <template v-else>
          <p class="q" :class="mark('wave')" data-q="wave">
            縱軸上的波浪線（≈）表示
            <button
              v-for="o in WAVE_OPTS"
              :key="o"
              type="button"
              class="opt"
              :class="{ 'opt--on': ans.wave === o }"
              :data-opt="o"
              :disabled="answered"
              @click="choose('wave', o)"
            >
              {{ o }}
            </button>
          </p>
          <p v-if="gameData.flat" class="q">
            身高沒有改變的是
            <select
              v-model="ans.flat"
              class="pick"
              :class="mark('flat')"
              data-q="flat"
              :disabled="answered"
            >
              <option value="">選期間</option>
              <option v-for="r in ranges" :key="r" :value="r">{{ r }}</option>
            </select>
          </p>
          <p class="q">
            {{ gameData.increase.text }}，身高增加了
            <button
              type="button"
              class="num"
              :class="[mark('increase'), inputClass('increase')]"
              data-pad-field
              data-q="increase"
              @click="openPad($event, 'increase')"
            >
              {{ ans.increase }}
            </button>
            公分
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
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import FieldPad from "./games/Common/FieldPad.vue";
import LineChart from "./games/StatChart/LineChart.vue";

const TRENDS = ["上升", "不變", "下降"];
const WAVE_OPTS = ["省略", "增加"];
// 示意線段兩端的高度（獨立示意，不是圖上的區段）
const SEG_Y = { 上升: [48, 12], 不變: [30, 30], 下降: [12, 48] };

// 報讀折線圖（兩關，每關一組題目，所有小題都對才過關）
// 第 1 關 { kind: "temp", labels, values, reads, maxAt, minAt, segments }：橫軸時刻、縱軸氣溫每小格 1°C；
//   讀指定時刻的氣溫、選最高／最低時刻；再看 3 張獨立的示意線段判斷上升／不變／下降
// 第 2 關 { kind: "height", who, unitWord, labels, values, reads, flat, increase, yMin }：身高折線圖，
//   縱軸每小格 1 公分、底部波浪線表示省略；選「省略／增加」、讀值、身高不變的期間與增加的公分數
export default {
  name: "MA40A4",
  components: { FieldPad, LineChart },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      TRENDS,
      WAVE_OPTS,
      SEG_Y,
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
    isTemp() {
      return this.gameData.kind === "temp";
    },
    chartTitle() {
      if (this.isTemp) return "一天中的氣溫變化";
      return `${this.gameData.who}的身高變化${this.gameData.monthly ? "（各月1日）" : ""}`;
    },
    yName() {
      return this.isTemp ? "氣溫（°C）" : "身高（公分）";
    },
    xName() {
      if (this.isTemp) return "時刻（時）";
      return this.gameData.unitWord === "歲" ? "年齡（歲）" : "月份（月）";
    },
    // 相鄰兩點的期間（例如 8～9月）
    ranges() {
      const u = this.gameData.unitWord;
      return this.gameData.labels
        .slice(0, -1)
        .map(
          (l, i) =>
            `${parseInt(l, 10)}～${parseInt(this.gameData.labels[i + 1], 10)}${u}`
        );
    },
    expected() {
      const q = this.gameData;
      const exp = {};
      q.reads.forEach((r, k) => {
        exp[`read${k}`] = String(r.value);
      });
      if (this.isTemp) {
        exp.maxAt = q.maxAt;
        exp.minAt = q.minAt;
        q.segments.forEach((s, k) => {
          exp[`seg${k}`] = s;
        });
      } else {
        exp.wave = "省略";
        if (q.flat) exp.flat = q.flat;
        exp.increase = String(q.increase.value);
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
    readText(r) {
      if (this.isTemp) return `${r.label}的氣溫是`;
      return `${this.gameData.who}${r.label}${this.gameData.monthly ? "1日" : "時"}的身高是`;
    },
    mark(key) {
      return { "is-wrong": this.wrong.includes(key), "is-ok": this.answered };
    },
    changed(key) {
      this.wrong = this.wrong.filter((k) => k !== key);
      this.feedback = "";
    },
    choose(key, value) {
      if (this.answered) return;
      this.ans[key] = value;
      this.changed(key);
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
      else if (/^\d$/.test(key) && cur.length < 3)
        next = cur === "0" ? key : cur + key;
      this.ans[k] = next;
      this.changed(k);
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
      this.$emit("add-record", [
        `${this.gameData.code} ${this.chartTitle}（${keys.map((k) => exp[k]).join("、")}）`,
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
  flex: 1.15;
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

  &.is-wrong {
    border-color: #e53935;
    background-color: #ffebee;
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
  min-width: 3.8rem;
  height: 2.5rem;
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

.segments {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.4rem;
}

.segment {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.3rem;
  background-color: #fafafa;
  border: 3px solid #e0e0e0;
  border-radius: 12px;

  &.is-wrong {
    border-color: #e53935;
    background-color: #ffebee;
  }

  &__pic {
    width: 100%;
    max-height: 4.2rem;
  }

  &__opts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.2rem;
  }
}

.opt {
  min-height: 2.3rem;
  padding: 0 0.6rem;
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #37474f;
  background-color: #f5f5f5;
  border: 2px solid #cfd8dc;
  border-radius: 999px;
  touch-action: manipulation;

  &--on {
    color: #ffffff;
    background-color: #1e88e5;
    border-color: #1565c0;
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
    flex: 0.95;
  }

  .q {
    font-size: 1rem;
  }

  .opt {
    padding: 0 0.4rem;
    font-size: 0.95rem;
  }
}
</style>
