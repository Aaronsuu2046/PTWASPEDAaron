<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>
      <p class="question" data-question>{{ gameData.text }}</p>

      <div class="main">
        <!-- 左：撥撥看時鐘（從開始時刻起撥，順逆都可以，畫出分針走過的路） -->
        <div class="panel panel--dial" data-pad-avoid>
          <p class="panel__label">撥撥看時鐘（開始 {{ startText }}）</p>
          <div class="panel__body">
            <DialClock
              :start-hour="gameData.start"
              :start-minute="0"
              allow-backward
              show-trail
              :steps="[-5, 5]"
              :disabled="answered"
            />
          </div>
        </div>

        <!-- 右：結束時刻（固定）＋作答 -->
        <div class="panel panel--end">
          <p class="panel__label">結束 {{ endText }}</p>
          <div class="panel__body">
            <div class="end-clock" data-clock="end">
              <ClockFace :hour="gameData.end" :minute="0" />
            </div>
          </div>

          <!-- 作答：共 □ 小時 -->
          <div class="answer">
            <span>共</span>
            <button
              type="button"
              class="box"
              :class="{
                'box--active': padOpen && !answered,
                'box--wrong': wrong,
                'box--correct': answered,
              }"
              data-key="hours"
              data-pad-field
              aria-label="經過幾小時"
              @click="openPad"
            >
              {{ value }}
            </button>
            <span>小時</span>
          </div>

          <p
            class="feedback"
            :class="{ 'feedback--ok': answered, 'feedback--hidden': !feedback }"
          >
            {{ feedback || "-" }}
          </p>
        </div>
      </div>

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

// 經過幾小時－撥鐘與填空
// 題目 { code, text, start, end, answer }（start、end 為整點；可以跨過 12 點，例如 12:00→3:00 是 3 小時）
// 左邊時鐘可以順逆撥、畫出分針軌跡和圈數，只是輔助、不計分；右邊是結束時刻；
// 點「□」叫出數字小鍵盤，送出時依數字判分
export default {
  name: "MA2074",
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
      return this.introText?.Content || "撥動時鐘，看看經過幾小時";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    startText() {
      return `${this.gameData.start}:00`;
    },
    endText() {
      return `${this.gameData.end}:00`;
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
      const { code, text, start, end, answer } = this.gameData;
      if (this.value === "") {
        this.wrong = true;
        this.feedback = "先在□裡填上幾小時喔！";
        return;
      }
      const isCorrect = Number(this.value) === answer;
      this.$emit("add-record", [
        `${code} ${text}（${start}:00→${end}:00，正解 ${answer} 小時）`,
        `${this.value} 小時`,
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
        this.feedback = "不對喔，用左邊的時鐘撥撥看，時針走了幾大格？";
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
  gap: 0.35rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.tip {
  margin: 0;
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #6d4c41;
  text-align: center;
}

.question {
  margin: 0;
  padding: 0.2rem 1.2rem;
  font-size: 1.5rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #ffffff;
  border-radius: 14px;
}

.main {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  gap: 1rem;
}

.panel {
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  background-color: #ffffff;
  border: 3px solid #ffcc80;
  border-radius: 18px;
  padding: 0.4rem;

  &--dial {
    flex: 6;
  }

  &--end {
    flex: 4;
  }

  &__label {
    margin: 0;
    font-size: 1.2rem;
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

.end-clock {
  width: min(100cqw, 100cqh);
  height: min(100cqw, 100cqh);
}

.answer {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.8rem;
  font-weight: $font-bold;
  color: #3e2723;
}

.box {
  width: 4.4rem;
  height: 3.4rem;
  font-size: 2rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 12px;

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

.feedback {
  margin: 0;
  padding: 0.1rem 0.8rem;
  font-size: 1.05rem;
  text-align: center;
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
