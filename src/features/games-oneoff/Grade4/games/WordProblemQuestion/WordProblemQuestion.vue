<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div
        class="work-panel"
        :class="{ 'work-panel--narrow': scratchOpen && !answered }"
      >
        <!-- 選填 calculator：可打開 MA4151 的計算機，看得到計算過程 -->
        <button
          v-if="gameData.calculator && !answered"
          type="button"
          class="calc-toggle"
          @click="calcOpen = !calcOpen"
        >
          {{ calcOpen ? "收起計算機" : "打開計算機" }}
        </button>
        <!-- 選填 scratch：打開直式計算紙（只是算算看，不計分） -->
        <button
          v-if="gameData.scratch && !answered"
          type="button"
          class="calc-toggle calc-toggle--scratch"
          @click="toggleScratch"
        >
          {{ scratchOpen ? "收起計算紙" : "打開計算紙" }}
        </button>
        <div class="question-row">
          <p class="question-text">{{ gameData.question }}</p>
          <!-- 選填：長方形／正方形示意圖 -->
          <template v-if="scratchOpen && !answered" />
          <CompositeFigure
            v-else-if="gameData.figure && gameData.figure.shape === 'composite'"
            class="work-figure work-figure--composite"
            :figure="gameData.figure"
          />
          <TileFigure
            v-else-if="gameData.figure && gameData.figure.shape === 'tiles'"
            class="work-figure work-figure--tiles"
            :figure="gameData.figure"
          />
          <DecimalScene
            v-else-if="gameData.figure && gameData.figure.shape === 'decimal'"
            class="work-figure work-figure--decimal"
            :figure="gameData.figure"
          />
          <SceneFigure
            v-else-if="gameData.figure && gameData.figure.shape === 'scene'"
            class="work-figure work-figure--scene"
            :figure="gameData.figure"
          />
          <RectFigure
            v-else-if="gameData.figure"
            class="work-figure"
            :figure="gameData.figure"
          />
        </div>

        <!-- 做法：每一步都是「數 運算 數 = 數」；點格子會在旁邊出現對應的輸入板 -->
        <div class="work-block">
          <!-- 選填 rounds：先取概數（原數 ≈ □），再列橫式 -->
          <template v-if="gameData.rounds">
            <div class="work-row work-row--round-title">
              <span class="work-label">做法：</span>
              <span class="work-round-title">{{ gameData.roundTitle }}</span>
            </div>
            <div
              v-for="(r, k) in gameData.rounds"
              :key="`round-${k}`"
              class="work-row"
            >
              <span class="work-label"></span>
              <span class="work-num">{{ r.from }}</span>
              <span class="work-sign">≈</span>
              <button
                type="button"
                class="fill-box"
                :class="boxClass(`round${k}`, false)"
                :data-key="`round${k}`"
                data-pad-field
                aria-label="概數"
                @click="activate(`round${k}`)"
              >
                {{ display(`round${k}`) }}
              </button>
              <span v-if="r.unit" class="work-unit">{{ r.unit }}</span>
            </div>
          </template>
          <div
            v-for="(step, s) in gameData.steps"
            :key="`step-${s}`"
            class="work-row"
          >
            <span class="work-label">{{
              s === 0 && !gameData.rounds ? "做法：" : ""
            }}</span>
            <template v-for="part in stepParts(step)" :key="`${s}-${part}`">
              <span v-if="part === 'eq'" class="work-sign">=</span>
              <span v-else-if="part === 'dots'" class="work-sign">…</span>
              <button
                v-else
                type="button"
                class="fill-box"
                :class="boxClass(`s${s}${part}`, part === 'op')"
                :data-key="`s${s}${part}`"
                data-pad-field
                :aria-label="part === 'op' ? '運算符號' : '數字'"
                @click="activate(`s${s}${part}`)"
              >
                {{ display(`s${s}${part}`) }}
              </button>
              <!-- 選填 step.suffix：每個數後面固定的字（例如「萬」） -->
              <span
                v-if="step.suffix && ['a', 'b', 'result'].includes(part)"
                class="work-unit"
                >{{ step.suffix }}</span
              >
            </template>
          </div>

          <!-- 選填 answers：答案分成好幾格（例如商與餘數），每格前後有固定文字與單位 -->
          <div v-if="gameData.answers" class="work-row work-row--answers">
            <span class="work-label">答：</span>
            <template v-for="(ans, k) in gameData.answers" :key="`ans-${k}`">
              <span v-if="ans.prefix" class="work-unit">{{ ans.prefix }}</span>
              <button
                type="button"
                class="fill-box fill-box--answer"
                :class="boxClass(`answer${k}`, false)"
                :data-key="`answer${k}`"
                data-pad-field
                aria-label="答案"
                @click="activate(`answer${k}`)"
              >
                {{ display(`answer${k}`) }}
              </button>
              <span class="work-unit">{{ ans.unit }}</span>
            </template>
          </div>

          <div v-else class="work-row">
            <span class="work-label">答：</span>
            <button
              type="button"
              class="fill-box fill-box--answer"
              :class="boxClass('answer', false)"
              data-key="answer"
              data-pad-field
              aria-label="答案"
              @click="activate('answer')"
            >
              {{ display("answer") }}
            </button>
            <!-- 選填：有 unitOptions 時要選對單位 -->
            <template v-if="gameData.unitOptions">
              <button
                v-for="unit in gameData.unitOptions"
                :key="unit"
                type="button"
                class="unit-option"
                :class="{
                  'unit-option--selected': values.unit === unit,
                  'unit-option--wrong':
                    values.unit === unit && wrongKeys.includes('unit'),
                  'unit-option--correct': answered && values.unit === unit,
                }"
                :data-unit="unit"
                @click="chooseUnit(unit)"
              >
                {{ unit }}
              </button>
            </template>
            <span v-else class="work-unit">{{ gameData.unit }}</span>
          </div>
        </div>
      </div>

      <!-- 直式計算紙：用學生在做法填的算式畫直式，格子用同一個輸入板填，不計分 -->
      <div v-if="gameData.scratch && scratchOpen && !answered" class="scratch">
        <div class="scratch__head">
          <span>計算紙（算算看，不計分）</span>
          <button
            type="button"
            class="calc-float__close"
            data-pad-avoid
            @click="toggleScratch"
          >
            關閉
          </button>
        </div>
        <!-- 好幾步時可以切換要算哪一步 -->
        <div v-if="gameData.steps.length > 1" class="scratch__steps">
          <button
            v-for="(_, s) in gameData.steps"
            :key="`scratch-step-${s}`"
            type="button"
            class="scratch__step"
            :class="{ 'scratch__step--on': scratchStep === s }"
            data-pad-avoid
            @click="pickScratchStep(s)"
          >
            第 {{ s + 1 }} 步
          </button>
        </div>
        <div class="scratch__body">
          <KeepAlive>
            <DivisionFill
              v-if="scratchExpr && scratchExpr.op === '÷'"
              ref="scratch"
              :key="scratchExpr.sig"
              :dividend="scratchExpr.a"
              :divisor="scratchExpr.b"
              @focus="onScratchFocus"
            />
            <VerticalScratch
              v-else-if="scratchExpr"
              ref="scratch"
              :key="scratchExpr.sig"
              :a="scratchExpr.a"
              :op="scratchExpr.op"
              :b="scratchExpr.b"
              @focus="onScratchFocus"
            />
          </KeepAlive>
          <p v-if="!scratchExpr" class="scratch__tip">{{ scratchTip }}</p>
        </div>
      </div>

      <div v-if="gameData.calculator" v-show="calcOpen" class="calc-float">
        <div class="calc-float__head">
          <span>算好再填到格子裡</span>
          <button
            type="button"
            class="calc-float__close"
            @click="calcOpen = false"
          >
            關閉
          </button>
        </div>
        <KidCalculator />
      </div>

      <!-- 選填 revealMs：答對後停留，讓學生看完整做法再進下一題 -->
      <div v-if="revealing" class="reveal">
        <p class="reveal__title">答對了！</p>
        <p class="reveal__text">看看完整的做法</p>
      </div>

      <!-- 點數字格開數字板、點符號格開運算符號板；答對後收起 -->
      <FieldPad
        :field="answered ? null : activeEl"
        :kind="activeIsOp ? 'operator' : 'number'"
        :decimal="allowDecimal"
        :operators="OPS"
        @press="press"
        @close="closePad"
      />
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import RectFigure from "./RectFigure.vue";
import CompositeFigure from "./CompositeFigure.vue";
import TileFigure from "./TileFigure.vue";
import SceneFigure from "./SceneFigure.vue";
import DecimalScene from "./DecimalScene.vue";
import KidCalculator from "../CalculatorQuestion/KidCalculator.vue";
import FieldPad from "../Common/FieldPad.vue";
import DivisionFill from "../Vertical/DivisionFill.vue";
import VerticalScratch from "../Vertical/VerticalScratch.vue";

const OPS = ["+", "-", "×", "÷"];
const OP_LABEL = { "-": "−" };
// 交換兩數結果不變的運算，做法可接受 4 × 1.8 這種寫法
const COMMUTATIVE = ["+", "×"];
const MAX_LENGTH = 7;

// 應用題共用：題目 { question, steps: [{ a, op, b, result }], answer, unit }
// 學生填每一步的算式與答案；數字以數值比對（7.20 = 7.2）
// 選填 calculator: true：畫面上可打開小學生版計算機（顯示計算紀錄）
// 選填 step.given（例如 ["a"]）：該部分由題目直接給定，不用填
// 選填 step.remainder：除法有餘數時，結果後面多一格「… 餘數」（餘數為 0 時可空白或填 0）
// 選填 answers: [{ prefix, value, unit }]：答案分成好幾格，取代 answer／unit
// 選填 figure.shape "scene"：依題意畫的情境圖（SceneFigure）
// 選填 figure.shape "decimal"：小數加減應用題的物品圖與長條圖（DecimalScene）
// 選填 rounds: [{ from, value, unit? }]＋roundTitle：做法先列「原數 ≈ □」取概數（逐格核對），再列橫式
// 選填 step.suffix（例如 "萬"）：橫式每個數後面固定顯示的字
// 選填 scratch（例如 "vertical"）：可打開直式計算紙，用學生在做法填的算式畫加減乘除直式，不計分；
// 好幾步時跟著目前填的那一步，也可以自己切換
export default {
  name: "WordProblemQuestion",
  components: {
    RectFigure,
    CompositeFigure,
    TileFigure,
    SceneFigure,
    DecimalScene,
    KidCalculator,
    FieldPad,
    DivisionFill,
    VerticalScratch,
  },
  props: {
    gameData: { type: Object, required: true },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    // 題目給定的部分先放好
    const values = {};
    this.gameData.steps.forEach((step, s) => {
      (step.given || []).forEach((part) => {
        values[`s${s}${part}`] = step[part];
      });
    });
    return {
      OPS,
      values,
      // 目前作答的格子；一開始不選，點格子才出現輸入板
      active: null,
      activeEl: null,
      wrongKeys: [],
      answered: false,
      revealing: false,
      calcOpen: false,
      scratchOpen: false,
      scratchStep: 0,
      revealTimer: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "把做法和答案記下來";
    },
    // 題目（做法或答案）有小數時才顯示小數點鍵
    allowDecimal() {
      const nums = [this.gameData.answer];
      (this.gameData.rounds || []).forEach((r) => nums.push(r.value));
      (this.gameData.answers || []).forEach((ans) => nums.push(ans.value));
      this.gameData.steps.forEach((step) =>
        nums.push(step.a, step.b, step.result, step.remainder)
      );
      return nums.some((n) => String(n ?? "").includes("."));
    },
    // 計算紙要畫的直式：學生在這一步填好的「數 符號 數」
    scratchExpr() {
      const s = this.scratchStep;
      const a = this.values[`s${s}a`] || "";
      const op = this.values[`s${s}op`] || "";
      const b = this.values[`s${s}b`] || "";
      const num = /^\d+(\.\d+)?$/;
      if (!OPS.includes(op) || !num.test(a) || !num.test(b)) return null;
      if (op === "÷" && !(/^[1-9]\d*$/.test(a) && /^[1-9]\d*$/.test(b)))
        return null;
      return { a, op, b, sig: `${s}:${a}${op}${b}` };
    },
    scratchTip() {
      const s = this.scratchStep;
      const which = this.gameData.steps.length > 1 ? `第 ${s + 1} 步的` : "";
      if (this.values[`s${s}op`] === "÷" && this.values[`s${s}b`])
        return "直式除法只能算整數喔！";
      return `先在「做法」填好${which}算式，這裡就會出現直式喔！`;
    },
    activeIsOp() {
      return /^s\d+op$/.test(this.active);
    },
    // 依填寫順序排列的格子，用來在選完符號後自動跳到下一格
    fieldOrder() {
      const keys = (this.gameData.rounds || []).map((_, k) => `round${k}`);
      this.gameData.steps.forEach((_, s) => {
        ["a", "op", "b", "result", "rem"].forEach((part) => {
          if (part === "rem" && !this.hasRemainder(this.gameData.steps[s]))
            return;
          if (!this.isGiven(`s${s}${part}`)) keys.push(`s${s}${part}`);
        });
      });
      return keys.concat(this.answerKeys);
    },
    answerKeys() {
      return this.gameData.answers
        ? this.gameData.answers.map((_, k) => `answer${k}`)
        : ["answer"];
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    clearTimeout(this.revealTimer);
  },
  methods: {
    hasRemainder(step) {
      return step.remainder !== undefined && step.remainder !== null;
    },
    stepParts(step) {
      const parts = ["a", "op", "b", "eq", "result"];
      return this.hasRemainder(step) ? [...parts, "dots", "rem"] : parts;
    },
    showOp(op) {
      return OP_LABEL[op] || op;
    },
    display(key) {
      const value = this.values[key] || "";
      return /op$/.test(key) ? this.showOp(value) : value;
    },
    isGiven(key) {
      const [, s, part] = key.match(/^s(\d+)(\w+)$/) || [];
      return Boolean(s && this.gameData.steps[s].given?.includes(part));
    },
    boxClass(key, isOp) {
      return {
        "fill-box--given": this.isGiven(key),
        "fill-box--op": isOp,
        "fill-box--active": !this.answered && this.active === key,
        "fill-box--wrong": this.wrongKeys.includes(key),
        "fill-box--correct": this.answered,
      };
    },
    chooseUnit(unit) {
      if (this.answered) return;
      this.setValue("unit", unit);
    },
    pickScratchStep(s) {
      if (this.active === "scratch") this.closePad();
      this.scratchStep = s;
    },
    toggleScratch() {
      this.scratchOpen = !this.scratchOpen;
      if (this.active === "scratch") this.closePad();
    },
    // 點了計算紙的格子：輸入板移到那一格
    onScratchFocus() {
      this.active = "scratch";
      this.syncScratchPad();
    },
    syncScratchPad() {
      this.$nextTick(() => {
        const id = this.$refs.scratch?.active;
        this.activeEl = id
          ? this.$el.querySelector(`.scratch [data-cell="${id}"]`)
          : null;
      });
    },
    activate(key) {
      if (this.answered || this.isGiven(key)) return;
      if (this.active === "scratch") this.$refs.scratch?.blur();
      // 計算紙跟著目前填的那一步
      const step = key.match(/^s(\d+)/);
      if (step) this.scratchStep = Number(step[1]);
      this.active = key;
      this.activeEl = this.$el.querySelector(`[data-key="${key}"]`);
    },
    closePad() {
      if (this.active === "scratch") this.$refs.scratch?.blur();
      this.active = null;
      this.activeEl = null;
    },
    setValue(key, value) {
      this.values = { ...this.values, [key]: value };
      this.wrongKeys = this.wrongKeys.filter((k) => k !== key);
    },
    press(key) {
      if (this.answered || !this.active) return;
      // 計算紙：只放數字，刪除與清除都是清掉這一格
      if (this.active === "scratch") {
        if (/^\d$/.test(key)) this.$refs.scratch?.input(key);
        else if (key === "←" || key === "clear") this.$refs.scratch?.input("←");
        else if (key === "." && this.scratchExpr?.op !== "÷")
          this.$refs.scratch?.input(".");
        this.syncScratchPad();
        return;
      }
      const current = this.values[this.active] || "";
      if (key === "clear") {
        this.setValue(this.active, "");
      } else if (OPS.includes(key)) {
        if (!this.activeIsOp) return;
        this.setValue(this.active, key);
        const next = this.fieldOrder[this.fieldOrder.indexOf(this.active) + 1];
        // 選完符號自動跳到下一格，輸入板也換成數字板並移過去
        if (next) this.activate(next);
      } else if (key === "←") {
        this.setValue(this.active, current.slice(0, -1));
      } else if (!this.activeIsOp) {
        if (key === "." && current.includes(".")) return;
        if (current.length >= MAX_LENGTH) return;
        const value =
          key === "." && current === ""
            ? "0."
            : current === "0" && key !== "."
              ? key
              : current + key;
        this.setValue(this.active, value);
      }
    },
    sameNumber(input, expected) {
      return (
        input !== undefined &&
        input !== "" &&
        !Number.isNaN(Number(input)) &&
        Math.abs(Number(input) - Number(expected)) < 1e-9
      );
    },
    // 回傳答錯的格子
    findWrongKeys() {
      const wrong =
        this.gameData.stepCheck === "consistent"
          ? this.findInconsistentSteps()
          : this.findStepMismatches();
      (this.gameData.rounds || []).forEach((r, k) => {
        if (!this.sameNumber(this.values[`round${k}`], r.value))
          wrong.unshift(`round${k}`);
      });
      if (this.gameData.answers) {
        this.gameData.answers.forEach((ans, k) => {
          if (!this.sameNumber(this.values[`answer${k}`], ans.value))
            wrong.push(`answer${k}`);
        });
      } else if (!this.sameNumber(this.values.answer, this.gameData.answer))
        wrong.push("answer");
      if (this.gameData.unitOptions && this.values.unit !== this.gameData.unit)
        wrong.push("unit");
      return wrong;
    },
    // 預設：每一步都要和標準做法相同（× 與 + 可交換兩數）
    findStepMismatches() {
      const wrong = [];
      this.gameData.steps.forEach((step, s) => {
        const v = (part) => this.values[`s${s}${part}`];
        if (v("op") !== step.op) wrong.push(`s${s}op`);
        const inOrder =
          this.sameNumber(v("a"), step.a) && this.sameNumber(v("b"), step.b);
        const swapped =
          COMMUTATIVE.includes(step.op) &&
          this.sameNumber(v("a"), step.b) &&
          this.sameNumber(v("b"), step.a);
        if (!inOrder && !swapped) {
          if (!this.sameNumber(v("a"), step.a)) wrong.push(`s${s}a`);
          if (!this.sameNumber(v("b"), step.b)) wrong.push(`s${s}b`);
        }
        if (!this.sameNumber(v("result"), step.result))
          wrong.push(`s${s}result`);
        // 餘數：整除時可以空白（只寫商）或填 0
        if (this.hasRemainder(step)) {
          const rem = v("rem");
          const blankOk = Number(step.remainder) === 0 && !rem;
          if (!blankOk && !this.sameNumber(rem, step.remainder))
            wrong.push(`s${s}rem`);
        }
      });
      return wrong;
    },
    // 選填 stepCheck: "consistent"：接受等價做法，只要每一步都算對、
    // 最後一步等於答案即可
    findInconsistentSteps() {
      const wrong = [];
      const last = this.gameData.steps.length - 1;
      this.gameData.steps.forEach((_, s) => {
        const key = (part) => `s${s}${part}`;
        const num = (part) => this.values[key(part)];
        const filled = (part) =>
          num(part) !== undefined &&
          num(part) !== "" &&
          !Number.isNaN(Number(num(part)));
        ["a", "b", "result"].forEach((part) => {
          if (!filled(part)) wrong.push(key(part));
        });
        const op = this.values[key("op")];
        if (!OPS.includes(op)) wrong.push(key("op"));
        if (wrong.some((k) => k.startsWith(`s${s}`))) return;
        const a = Number(num("a"));
        const b = Number(num("b"));
        const value = { "+": a + b, "-": a - b, "×": a * b, "÷": a / b }[op];
        if (!this.sameNumber(num("result"), value)) wrong.push(key("result"));
        else if (
          s === last &&
          !this.sameNumber(num("result"), this.gameData.answer)
        )
          wrong.push(key("result"));
      });
      return wrong;
    },
    formatSteps(pick) {
      return this.gameData.steps
        .map((step, s) => {
          const v = pick(step, s);
          const rem = this.hasRemainder(step) ? ` … ${v.rem || "_"}` : "";
          return `${v.a || "_"} ${this.showOp(v.op) || "_"} ${v.b || "_"} = ${
            v.result || "_"
          }${rem}`;
        })
        .join("；");
    },
    checkAnswer() {
      if (this.answered) return;
      this.wrongKeys = this.findWrongKeys();
      const isCorrect = this.wrongKeys.length === 0;
      const answers = this.gameData.answers;
      const answerText = (pickValue) =>
        answers
          .map((ans, k) => `${ans.prefix || ""}${pickValue(ans, k)}${ans.unit}`)
          .join("，");
      const rounds = this.gameData.rounds || [];
      const roundText = (pick) =>
        rounds.length
          ? `${rounds
              .map((r, k) => `${r.from}≈${pick(r, k) || "_"}${r.unit || ""}`)
              .join("、")}；`
          : "";
      const expected = `${roundText((r) => r.value)}${this.formatSteps(
        (step) => ({
          ...step,
          rem: step.remainder,
        })
      )}，答：${
        answers
          ? answerText((ans) => ans.value)
          : `${this.gameData.answer} ${this.gameData.unit}`
      }`;
      const actual = `${roundText((_, k) => this.values[`round${k}`])}${this.formatSteps(
        (_, s) => ({
          a: this.values[`s${s}a`],
          op: this.values[`s${s}op`],
          b: this.values[`s${s}b`],
          result: this.values[`s${s}result`],
          rem: this.values[`s${s}rem`],
        })
      )}，答：${
        answers
          ? answerText((_, k) => this.values[`answer${k}`] || "_")
          : `${this.values.answer || "_"} ${
              this.gameData.unitOptions
                ? this.values.unit || "_"
                : this.gameData.unit
            }`
      }`;
      this.$emit("add-record", [expected, actual, isCorrect ? "正確" : "錯誤"]);
      if (isCorrect) {
        this.answered = true;
        // 答對後顯示標準做法
        const filled = {
          answer: this.gameData.answer,
          unit: this.gameData.unit,
        };
        (this.gameData.answers || []).forEach((ans, k) => {
          filled[`answer${k}`] = String(ans.value);
        });
        (this.gameData.rounds || []).forEach((r, k) => {
          filled[`round${k}`] = String(r.value);
        });
        // consistent 模式保留學生自己的等價做法，其餘顯示標準做法
        const keepOwn = this.gameData.stepCheck === "consistent";
        this.gameData.steps.forEach((step, s) => {
          if (keepOwn) return;
          filled[`s${s}a`] = step.a;
          filled[`s${s}op`] = step.op;
          filled[`s${s}b`] = step.b;
          filled[`s${s}result`] = step.result;
          if (this.hasRemainder(step)) filled[`s${s}rem`] = step.remainder;
        });
        this.values = keepOwn ? { ...this.values, ...filled } : filled;
        this.$emit("play-effect", "CorrectSound");
        if (this.gameData.revealMs > 0) {
          this.revealing = true;
          this.revealTimer = setTimeout(
            () => this.$emit("next-question"),
            this.gameData.revealMs
          );
        } else {
          this.$emit("next-question");
        }
      } else {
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
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  gap: 1.5rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small;
}

.calc-toggle--scratch {
  background-color: #26a69a;
  box-shadow: 0 3px 0 #00796b;
}

// 打開計算紙時作答區變窄：格子縮小一點，題目旁的圖先藏起來
.work-panel--narrow {
  .fill-box {
    min-width: 4.4rem;
    font-size: 1.7rem;

    &--op {
      min-width: 3rem;
    }
  }

  .work-label {
    width: auto;
  }
}

.scratch {
  align-self: stretch;
  flex-shrink: 0;
  width: 21rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.5rem;
  background-color: #e0f2f1;
  border: 3px solid #80cbc4;
  border-radius: 18px;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 1.05rem;
    font-weight: $font-bold;
    color: #00695c;
  }

  &__body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    display: flex;
    align-items: flex-start;
    justify-content: center;
  }

  &__tip {
    margin: 1rem 0.5rem;
    font-size: 1.3rem;
    font-weight: $font-bold;
    line-height: 1.5;
    color: #00695c;
  }

  &__steps {
    display: flex;
    gap: 0.4rem;
  }

  &__step {
    flex: 1;
    padding: 0.2rem 0.4rem;
    font-size: 1.1rem;
    font-weight: $font-bold;
    color: #00695c;
    background-color: #ffffff;
    border: 2px solid #80cbc4;
    border-radius: 10px;
    cursor: pointer;

    &--on {
      color: #ffffff;
      background-color: #26a69a;
      border-color: #00796b;
    }
  }

  // 計算紙格子小一點，直式整個放得下
  :deep(.dfill),
  :deep(.vfill) {
    --cell: 2.3rem;
  }

  :deep(.dfill__cell),
  :deep(.vfill__cell) {
    font-size: 1.5rem;
  }

  :deep(.dfill__grid),
  :deep(.vfill__grid) {
    padding: 0.4rem 0.6rem;
    row-gap: 0.1rem;
  }

  @media (max-width: 1100px), (max-height: 760px) {
    width: 18rem;

    :deep(.dfill),
    :deep(.vfill) {
      --cell: 1.9rem;
    }

    :deep(.dfill__cell),
    :deep(.vfill__cell) {
      font-size: 1.3rem;
    }
  }
}

.calc-toggle {
  align-self: flex-end;
  padding: 0.35rem 1rem;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #ffffff;
  background-color: #ff9800;
  border: none;
  border-radius: 12px;
  box-shadow: 0 3px 0 #e65100;
  cursor: pointer;
}

// 計算機蓋在右邊按鍵區上方
.calc-float {
  position: absolute;
  top: $padding--small;
  right: $padding--small;
  bottom: $padding--small;
  z-index: 5;
  width: 20rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.5rem;
  background-color: #fffde7;
  border-radius: 20px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 1.05rem;
    font-weight: $font-bold;
    color: #6d4c41;
  }

  &__close {
    flex-shrink: 0;
    padding: 0.2rem 0.8rem;
    font-size: 1.1rem;
    font-weight: $font-bold;
    color: #ffffff;
    background-color: #ef5350;
    border: none;
    border-radius: 10px;
    cursor: pointer;
  }

  :deep(.kid-calc) {
    flex: 1;
    min-height: 0;
  }

  // 留空間給計算紀錄，按鍵壓扁一點
  :deep(.calc-history) {
    flex-shrink: 0;
    min-height: 5.5rem;
  }

  :deep(.calc-btn) {
    height: 2.4rem;
    font-size: 1.4rem;
  }

  // 平板高度不夠：按鍵與顯示數字再縮小，計算紀錄才看得到
  @media (max-height: 760px) {
    :deep(.calc-history) {
      min-height: 4.2rem;
    }

    :deep(.calc-btn) {
      height: 1.95rem;
      font-size: 1.2rem;
    }

    :deep(.calc-keypad) {
      gap: 6px;
      padding: 6px 10px;
    }

    :deep(.calc-display__value) {
      font-size: 2.2rem !important;
    }
  }
}

.work-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.question-text {
  margin: 0;
  padding: 0.8rem 1.2rem;
  font-size: 1.7rem;
  font-weight: $font-bold;
  line-height: 1.6;
  background-color: #fff8e1;
  border: 3px solid #ffcc80;
  border-radius: 14px;
}

.question-row {
  display: flex;
  align-items: center;
  gap: 1rem;

  .question-text {
    flex: 1;
  }
}

// 右側按鍵區移除後，圖形依可用寬度放大（SVG 等比例縮放）
.work-figure {
  width: clamp(13rem, 30%, 22rem);
  flex-shrink: 0;
  background-color: #ffffff;
  border-radius: 14px;
}

.work-figure--composite {
  width: clamp(16rem, 36%, 26rem);
}

.work-figure--tiles {
  width: clamp(13rem, 30%, 22rem);
}

.work-figure--decimal {
  width: clamp(18rem, 40%, 27rem);
  padding: 0.3rem;
}
.work-figure--scene {
  width: clamp(14rem, 32%, 22rem);
  padding: 0.3rem;
}

.work-block {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 0.8rem 1rem;
  background-color: #ffffff;
  border-radius: 14px;
}

.work-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 2rem;
  font-weight: $font-bold;
}

.work-label {
  width: 6.5rem;
  white-space: nowrap;
  flex-shrink: 0;
  font-size: 1.6rem;
}

.work-unit {
  font-size: 1.8rem;
  white-space: nowrap;
}

.work-num {
  font-size: 2rem;
  color: #333333;
}

.work-round-title {
  font-size: 1.4rem;
  color: #6d4c41;
}

// 多格答案放不下時整組換行，文字本身不拆開
.work-row--answers {
  flex-wrap: wrap;
  row-gap: 0.4rem;
}

.fill-box {
  min-width: 6.5rem;
  height: 3.6rem;
  padding: 0 0.5rem;
  font-size: 2rem;
  font-weight: $font-bold;
  color: #1565c0;
  background-color: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 10px;
  cursor: pointer;

  &--op {
    min-width: 3.6rem;
    color: #ef6c00;
  }

  &--active {
    border: 4px solid #1e88e5;
    background-color: #e3f2fd;
  }

  &--wrong {
    color: #c62828;
    border: 4px solid #e53935;
    background-color: #ffebee;
  }

  &--correct {
    color: #2e7d32;
    border: 3px solid #43a047;
    background-color: #e8f5e9;
  }

  // 題目給定的數字：像印好的字，不能點
  &--given {
    color: #333333;
    border: 3px solid transparent;
    background-color: transparent;
    cursor: default;
  }
}

.unit-option {
  height: 3rem;
  white-space: nowrap;
  padding: 0 0.7rem;
  font-size: 1.4rem;
  font-weight: $font-bold;
  color: #333333;
  background-color: #ffffff;
  border: 3px solid #ffcc80;
  border-radius: 10px;
  cursor: pointer;

  &--selected {
    color: #1565c0;
    border-color: #1e88e5;
    background-color: #e3f2fd;
  }

  &--wrong {
    color: #c62828;
    border-color: #e53935;
    background-color: #ffebee;
  }

  &--correct {
    color: #2e7d32;
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.reveal {
  width: 15rem;
  flex-shrink: 0;
  padding: 1.5rem 1rem;
  text-align: center;
  background-color: #e8f5e9;
  border: 4px solid #66bb6a;
  border-radius: 18px;

  &__title {
    margin: 0;
    font-size: 2rem;
    white-space: nowrap;
    font-weight: $font-bold;
    color: #2e7d32;
  }

  &__text {
    margin: 0.5rem 0 0;
    font-size: 1.4rem;
    color: #33691e;
  }
}

@media (max-height: 760px) {
  .question-text {
    font-size: 1.45rem;
    padding: 0.5rem 1rem;
  }

  .work-block {
    gap: 0.5rem;
  }

  .fill-box {
    height: 3rem;
  }
}

@media (max-width: 1100px) {
  .work-label {
    width: 5.6rem;
  }

  .fill-box {
    min-width: 5.2rem;
    font-size: 1.8rem;

    &--op {
      min-width: 3.2rem;
    }
  }
}
</style>
