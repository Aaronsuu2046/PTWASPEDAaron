<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 左：滾球區（5 分、3 分、1 分三個框，共 12 顆球） -->
      <div class="field" data-pad-avoid>
        <div class="tray">
          <span class="tray__label">球</span>
          <div class="tray__balls" data-tray>
            <span
              v-for="i in trayCount"
              :key="`t${i}`"
              class="ball ball--tray"
            />
          </div>
          <button
            type="button"
            class="roll-btn"
            :disabled="rolled || rolling"
            data-roll
            @click="roll"
          >
            🎳 滾球
          </button>
        </div>
        <div class="zones">
          <div
            v-for="(z, zi) in ZONES"
            :key="z.pts"
            class="zone"
            :class="`zone--${z.pts}`"
            :data-zone="z.pts"
          >
            <span class="zone__pts">{{ z.pts }} 分</span>
            <div class="zone__balls">
              <span
                v-for="b in landed[zi]"
                :key="b"
                class="ball"
                :class="{ 'ball--drop': !instant }"
                data-ball
              />
            </div>
          </div>
        </div>
      </div>

      <!-- 右：計分表、算式、提示 -->
      <div class="side">
        <p class="tip" data-hint>💡 {{ hintText }}</p>
        <table class="score-table" data-table>
          <thead>
            <tr>
              <th v-for="z in ZONES" :key="z.pts">{{ z.pts }} 分</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td v-for="(z, zi) in ZONES" :key="z.pts">
                <button
                  v-if="step === 1"
                  type="button"
                  class="box"
                  :class="{
                    'box--active': active === `t${zi}` && !answered,
                    'box--wrong': wrongKeys.includes(`t${zi}`),
                    'box--correct': answered,
                  }"
                  :data-key="`t${zi}`"
                  data-pad-field
                  :aria-label="`${z.pts} 分的球數`"
                  @click="activate($event, `t${zi}`)"
                >
                  {{ values[`t${zi}`] }}
                </button>
                <span v-else class="box box--done" :data-done="zi">{{
                  counts[zi]
                }}</span>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="step > 1" class="equation" data-equation>
          <span class="num">{{ pts }}</span>
          <span class="sign">×</span>
          <button
            v-for="k in ['n']"
            :key="k"
            type="button"
            class="box"
            :class="boxClass(k)"
            :data-key="k"
            data-pad-field
            aria-label="球數"
            @click="activate($event, k)"
          >
            {{ values[k] }}
          </button>
          <span class="sign">＝</span>
          <button
            type="button"
            class="box box--wide"
            :class="boxClass('s')"
            data-key="s"
            data-pad-field
            aria-label="得分"
            @click="activate($event, 's')"
          >
            {{ values.s }}
          </button>
        </div>

        <p class="ask" data-ask>{{ askText }}</p>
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
import FieldPad from "../Grade4/games/Common/FieldPad.vue";

const ZONES = [{ pts: 5 }, { pts: 3 }, { pts: 1 }];
const TOTAL = 12;
const ROLL_MS = 320;
const MAX_LENGTH = 2;
const ASKS = {
  1: "算算看每種分數有幾顆球，完成上面的表格。",
  2: "算算看，滾進5分的分數得到多少分？",
  3: "算算看，滾進3分的分數得到多少分？",
  4: "算算看，滾進1分的分數得到多少分？",
};
const BEFORE_ROLL = "先按滾球按鈕，再算算看每種分數有幾顆球。";

// 同一局四關共用的題組與滾球結果：第 1 關開始時抽新題組（重新開始也會回到第 1 關），
// 第 2～4 關沿用；若直接跳到後面的關卡、還沒抽過，就抽一組並直接顯示滾好的球
const session = { group: null, order: [] };

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startSession(groups) {
  const group = groups[Math.floor(Math.random() * groups.length)];
  // 12 顆球依序落入哪一框（打散順序）
  const order = shuffle(
    group.counts.flatMap((n, zi) => Array.from({ length: n }, () => zi))
  );
  session.group = group;
  session.order = order;
  session.rolled = false;
}

// 誰是計分王？滾球數量與乘法計分（一局 4 關、同一題組）
// 題目 { code, step: 1～4, groups: [{ group, counts: [5 分, 3 分, 1 分 球數] }] }
// 第 1 關：按「滾球」逐顆把 12 顆球滾進框裡，再用數字小鍵盤填三欄球數（空框填 0），逐格判定
// 第 2～4 關：表格與球保留，填「每顆分數 × □ = □」的球數與得分，逐格判定
export default {
  name: "MA2153",
  components: { FieldPad },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const step = this.gameData.step;
    if (step === 1 || !session.group) startSession(this.gameData.groups);
    if (step > 1) session.rolled = true;
    const values = step === 1 ? { t0: "", t1: "", t2: "" } : { n: "", s: "" };
    return {
      ZONES,
      step,
      rolledCount: session.rolled ? TOTAL : 0,
      rolling: false,
      instant: session.rolled,
      values,
      active: null,
      activeEl: null,
      wrongKeys: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "先滾球，再算算看";
    },
    hintText() {
      return this.gameConfig?.Hint || "依照題目，回答問題";
    },
    counts() {
      return session.group.counts;
    },
    rolled() {
      return this.rolledCount >= TOTAL;
    },
    trayCount() {
      return TOTAL - this.rolledCount;
    },
    // 每框目前落下的球（key 用落下順序）
    landed() {
      const res = [[], [], []];
      session.order.slice(0, this.rolledCount).forEach((zi, i) => {
        res[zi].push(i + 1);
      });
      return res;
    },
    pts() {
      return ZONES[this.step - 2]?.pts;
    },
    askText() {
      if (this.step === 1 && !this.rolled) return BEFORE_ROLL;
      return ASKS[this.step];
    },
    code() {
      return `${session.group.group}-${this.step}`;
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    clearInterval(this.timer);
  },
  methods: {
    roll() {
      if (this.rolling || this.rolled) return;
      this.rolling = true;
      this.feedback = "";
      this.timer = setInterval(() => {
        this.rolledCount += 1;
        if (this.rolledCount >= TOTAL) {
          clearInterval(this.timer);
          this.rolling = false;
          session.rolled = true;
        }
      }, ROLL_MS);
    },
    boxClass(k) {
      return {
        "box--active": this.active === k && !this.answered,
        "box--wrong": this.wrongKeys.includes(k),
        "box--correct": this.answered,
      };
    },
    activate(event, key) {
      if (this.answered) return;
      if (this.step === 1 && !this.rolled) {
        this.feedback = "先按「滾球」喔！";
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
      const cur = this.values[k];
      let next = cur;
      if (key === "clear") next = "";
      else if (key === "←") next = cur.slice(0, -1);
      else if (/^\d$/.test(key) && cur.length < MAX_LENGTH)
        next = cur === "0" ? key : cur + key;
      this.values = { ...this.values, [k]: next };
      this.wrongKeys = this.wrongKeys.filter((w) => w !== k);
      this.feedback = "";
    },
    // 每格的正確答案
    expected() {
      if (this.step === 1) {
        return { t0: this.counts[0], t1: this.counts[1], t2: this.counts[2] };
      }
      const n = this.counts[this.step - 2];
      return { n, s: this.pts * n };
    },
    checkAnswer() {
      if (this.answered) return;
      if (this.step === 1 && !this.rolled) {
        this.feedback = "先按「滾球」，再數一數每個框有幾顆球。";
        return;
      }
      const keys = Object.keys(this.values);
      const empty = keys.filter((k) => this.values[k] === "");
      if (empty.length) {
        this.wrongKeys = empty;
        this.feedback = "空格都要填喔！沒有球的要填 0。";
        return;
      }
      const exp = this.expected();
      this.wrongKeys = keys.filter((k) => Number(this.values[k]) !== exp[k]);
      const isCorrect = this.wrongKeys.length === 0;
      const v = this.values;
      const [question, typed] =
        this.step === 1
          ? [
              `${this.code} 5分／3分／1分的球數＝${this.counts.join("／")}`,
              `${v.t0}／${v.t1}／${v.t2}`,
            ]
          : [
              `${this.code} ${this.pts}×□＝□（${this.pts}×${exp.n}＝${exp.s}）`,
              `${this.pts}×${v.n}＝${v.s}`,
            ];
      this.$emit("add-record", [question, typed, isCorrect ? "正確" : "錯誤"]);
      this.closePad();
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.feedback =
        this.step === 1
          ? "紅色的格子不對喔！再數一次框裡的球。"
          : "紅色的格子不對喔！球數看表格，得分＝每顆分數 × 球數。";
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
  gap: 1rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.6rem 0.8rem;
}

.field {
  flex: 1.2;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  background: #e8f5e9;
  border: 4px solid #81c784;
  border-radius: 18px;
  padding: 0.5rem;
}

.tray {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 3.4rem;
  background: #fffde7;
  border-radius: 12px;
  padding: 0.3rem 0.6rem;

  &__label {
    font-size: 1.1rem;
    font-weight: $font-bold;
    color: #6d4c41;
  }

  &__balls {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }
}

.roll-btn {
  @extend .button-basic;
  border: none;
  padding: 0.35rem 1.1rem;
  font-size: 1.4rem;
  font-weight: $font-bold;
  background: #ff9800;
  color: #ffffff;

  &:disabled {
    background: #bdbdbd;
    cursor: not-allowed;
  }
}

.zones {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  border-radius: 14px;
  border: 4px dashed;
  padding: 0.4rem;

  &--5 {
    background: #ffebee;
    border-color: #e57373;
  }
  &--3 {
    background: #fff8e1;
    border-color: #ffb74d;
  }
  &--1 {
    background: #e3f2fd;
    border-color: #64b5f6;
  }

  &__pts {
    font-size: 1.7rem;
    font-weight: 800;
    color: #4e342e;
  }

  &__balls {
    display: grid;
    grid-template-columns: repeat(3, 2.2rem);
    gap: 0.35rem;
    justify-content: center;
  }
}

.ball {
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 50%;
  background: radial-gradient(circle at 32% 30%, #ffffff 0 12%, #42a5f5 13%);
  border: 2px solid #1565c0;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.2);

  &--tray {
    width: 1.5rem;
    height: 1.5rem;
  }

  &--drop {
    animation: drop 0.45s ease-out;
  }
}

@keyframes drop {
  0% {
    transform: translate(-60px, -90px) rotate(-200deg) scale(0.6);
    opacity: 0;
  }
  70% {
    transform: translate(0, 6px) rotate(0) scale(1.05);
    opacity: 1;
  }
  100% {
    transform: none;
  }
}

.side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  justify-content: center;
}

.score-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  background: #ffffff;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.1);

  th {
    background: #ffcc80;
    font-size: 1.4rem;
    padding: 0.3rem;
    text-align: center;
    color: #4e342e;
  }

  td {
    text-align: center;
    padding: 0.5rem;
    border-top: 2px solid #ffe0b2;
  }
}

.box {
  min-width: 4.2rem;
  height: 3.6rem;
  font-size: 2rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &--wide {
    min-width: 5.2rem;
  }

  &--active {
    border-style: solid;
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px #90caf9;
  }

  &--wrong {
    border-style: solid;
    border-color: #e53935;
    color: #e53935;
    background: #ffebee;
  }

  &--correct {
    border-style: solid;
    border-color: #43a047;
    background: #e8f5e9;
  }

  &--done {
    border: 3px solid #a5d6a7;
    background: #f1f8e9;
    color: #2e7d32;
    cursor: default;
  }
}

.equation {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.6rem;
  background: #ffffff;
  border-radius: 14px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.1);

  .num,
  .sign {
    font-size: 2.4rem;
    font-weight: $font-bold;
    color: #0d47a1;
  }

  .sign {
    color: #333333;
  }
}

.tip {
  margin: 0;
  align-self: center;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #6d4c41;
}

.ask {
  margin: 0;
  padding: 0.5rem 0.8rem;
  font-size: 1.45rem;
  font-weight: $font-bold;
  color: #4e342e;
  background: #fff59d;
  border-radius: 12px;
  text-align: center;
}

.feedback {
  margin: 0;
  padding: 0.25rem 1rem;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 12px;
  text-align: center;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }
}

@media (max-width: 1100px) {
  .zone__balls {
    grid-template-columns: repeat(3, 1.8rem);
  }

  .ball {
    width: 1.8rem;
    height: 1.8rem;

    &--tray {
      width: 1.2rem;
      height: 1.2rem;
    }
  }

  .tip {
    margin: 0;
    align-self: center;
    font-size: 1.15rem;
    font-weight: $font-bold;
    color: #6d4c41;
  }

  .ask {
    font-size: 1.2rem;
  }
}
</style>
