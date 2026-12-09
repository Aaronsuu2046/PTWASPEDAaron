<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 題句：□ 點了叫出數字小鍵盤 -->
      <p class="question" data-question>
        <span>{{ sentence[0] }}</span>
        <button
          type="button"
          class="box"
          :class="{
            'box--active': padOpen && !answered,
            'box--wrong': wrong,
            'box--correct': answered,
          }"
          data-key="hour"
          data-pad-field
          aria-label="填幾時"
          @click="openPad"
        >
          {{ value }}
        </button>
        <span>{{ sentence[1] }}</span>
      </p>

      <div class="main">
        <!-- 左鐘 -->
        <div
          class="panel"
          :data-side="forward ? 'fixed' : 'dial'"
          :data-pad-avoid="!forward || null"
        >
          <p class="panel__label">
            {{ forward ? `開始 ${knownText}` : "撥撥看時鐘" }}
          </p>
          <div class="panel__body">
            <div v-if="forward" class="fixed-clock" data-clock="fixed">
              <ClockFace :hour="gameData.known" :minute="0" />
            </div>
            <DialClock
              v-else
              :start-hour="gameData.known"
              :start-minute="0"
              allow-backward
              show-trail
              :steps="[-5, 5]"
              :disabled="answered"
            />
          </div>
        </div>

        <!-- 中間：推算方向與時數 -->
        <div
          class="direction"
          :class="`direction--${gameData.direction}`"
          data-direction
        >
          <span class="direction__arrow">{{ forward ? "➜" : "⬅" }}</span>
          <span class="direction__text">
            {{ forward ? "往後" : "往前" }}<br />{{ gameData.hours }} 小時
          </span>
        </div>

        <!-- 右鐘 -->
        <div
          class="panel"
          :data-side="forward ? 'dial' : 'fixed'"
          :data-pad-avoid="forward || null"
        >
          <p class="panel__label">
            {{ forward ? "撥撥看時鐘" : `結束 ${knownText}` }}
          </p>
          <div class="panel__body">
            <DialClock
              v-if="forward"
              :start-hour="gameData.known"
              :start-minute="0"
              allow-backward
              show-trail
              :steps="[-5, 5]"
              :disabled="answered"
            />
            <div v-else class="fixed-clock" data-clock="fixed">
              <ClockFace :hour="gameData.known" :minute="0" />
            </div>
          </div>
        </div>
      </div>

      <p
        class="feedback"
        :class="{ 'feedback--ok': answered, 'feedback--hidden': !feedback }"
      >
        {{ feedback || "-" }}
      </p>

      <FieldPad
        :field="padOpen && !answered ? padEl : null"
        @press="press"
        @close="closePad"
      />
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import FieldPad from "../Grade4/games/Common/FieldPad.vue";
import ClockFace from "./components/ClockFace.vue";
import DialClock from "./components/DialClock.vue";

const MAX_LENGTH = 2;

// 會是幾時幾分－推算開始與結束時刻
// 題目 { code, text（含 □）, known, hours, direction: "forward"｜"backward", answer }
// forward（第 1～2 關）：左鐘固定為已知起點，右鐘從同一時刻開始撥；
// backward（第 3～5 關）：右鐘固定為已知終點，左鐘從同一時刻開始撥；
// 可撥的時鐘只是輔助，點題句裡的 □ 用小鍵盤填整點，送出時依數字判分
export default {
  name: "MA2075",
  components: { FieldPad, ClockFace, DialClock },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      value: "",
      padOpen: false,
      padEl: null,
      wrong: false,
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "撥動時鐘，想一想會是幾時幾分";
    },
    forward() {
      return this.gameData.direction === "forward";
    },
    sentence() {
      const [before, after = ""] = this.gameData.text.split("□");
      return [before, after];
    },
    knownText() {
      return `${this.gameData.known}:00`;
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    openPad(event) {
      if (this.answered) return;
      this.padOpen = true;
      this.padEl = event.currentTarget;
    },
    closePad() {
      this.padOpen = false;
      this.padEl = null;
    },
    press(key) {
      if (this.answered) return;
      let next = this.value;
      if (key === "clear") next = "";
      else if (key === "←") next = next.slice(0, -1);
      else if (/^\d$/.test(key) && next.length < MAX_LENGTH)
        next = next === "0" ? key : next + key;
      this.value = next;
      this.wrong = false;
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      const { code, text, answer } = this.gameData;
      if (this.value === "") {
        this.wrong = true;
        this.feedback = "先在□裡填上是幾時喔！";
        return;
      }
      const isCorrect = Number(this.value) === answer;
      this.$emit("add-record", [
        `${code} ${text.replace("□", `（${answer}）`)}`,
        `填 ${this.value} 時`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.wrong = false;
        this.feedback = "答對了！";
        this.closePad();
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrong = true;
        this.feedback = this.forward
          ? "不對喔，把時鐘往後撥撥看，時針走到哪裡了？"
          : "不對喔，把時鐘往前（倒著）撥撥看，時針走到哪裡了？";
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
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.question {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  padding: 0.3rem 1rem;
  font-size: 1.3rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #ffffff;
  border-radius: 14px;
  text-align: center;
}

.box {
  width: 3.6rem;
  height: 2.8rem;
  font-size: 1.7rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 10px;

  &--active {
    border: 3px solid #ff9800;
    box-shadow: 0 0 0 4px rgba(255, 152, 0, 0.3);
  }

  &--wrong {
    border: 3px solid #e53935;
    background-color: #ffebee;
  }

  &--correct {
    border: 3px solid #43a047;
    background-color: #e8f5e9;
  }
}

.main {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  align-items: stretch;
  gap: 0.6rem;
}

.panel {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  background-color: #ffffff;
  border: 3px solid #ffcc80;
  border-radius: 18px;
  padding: 0.4rem;

  &[data-side="dial"] {
    border-color: #64b5f6;
  }

  &__label {
    margin: 0;
    font-size: 1.25rem;
    font-weight: $font-bold;
    color: #5d4037;
  }

  &__body {
    flex: 1;
    min-height: 0;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    container-type: size;
  }
}

.fixed-clock {
  width: min(100cqw, calc(100cqh - 3.6rem));
  height: min(100cqw, calc(100cqh - 3.6rem));
}

.direction {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  font-weight: $font-bold;

  &__arrow {
    font-size: 3rem;
    line-height: 1;
  }

  &__text {
    font-size: 1.3rem;
    text-align: center;
  }

  &--forward {
    color: #ef6c00;
  }

  &--backward {
    color: #6a1b9a;
  }
}

.feedback {
  margin: 0;
  padding: 0.1rem 1rem;
  font-size: 1.15rem;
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
</style>
