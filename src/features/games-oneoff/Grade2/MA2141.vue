<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 年曆：點一下放大查閱 -->
      <div class="calendar-panel">
        <div class="calendar-head">
          <span class="calendar-head__year" data-year
            >民國 {{ rocYear }} 年（西元 {{ year }} 年）</span
          >
          <button
            type="button"
            class="zoom-btn"
            data-zoom
            @click="openZoom(null)"
          >
            🔍 放大
          </button>
        </div>
        <div class="year-grid" data-year-grid>
          <button
            v-for="m in 12"
            :key="m"
            type="button"
            class="year-grid__cell"
            :aria-label="`放大 ${m} 月`"
            @click="openZoom(m)"
          >
            <MonthCalendar :year="year" :month="m" />
          </button>
        </div>
      </div>

      <div class="side">
        <div class="question" data-question>
          <span class="question__code">第 {{ levelNo }} 關</span>
          <p>{{ gameData.question }}</p>
        </div>

        <div class="option-group">
          <button
            v-for="(opt, i) in gameData.options"
            :key="i"
            type="button"
            :class="{
              'button--onclick': picked === i,
              'option--wrong': wrong && picked === i,
              'option--correct': answered && picked === i,
            }"
            :data-option="opt"
            @click="select(i)"
          >
            <span class="option__letter">{{ LETTERS[i] }}</span>
            <span class="option__text">{{ opt }}</span>
          </button>
        </div>

        <p
          v-if="feedback"
          class="feedback"
          :class="{ 'feedback--ok': answered }"
          data-feedback
        >
          {{ feedback }}
        </p>
      </div>
    </div>

    <!-- 放大檢視：先看全年，再點月份看單月 -->
    <Teleport to="body">
      <div v-if="zoom" class="zoom" data-zoom-layer @click.self="closeZoom">
        <div class="zoom__box">
          <div class="zoom__bar">
            <button
              v-if="zoomMonth"
              type="button"
              class="zoom__btn"
              data-zoom-back
              @click="zoomMonth = null"
            >
              ← 看全年
            </button>
            <span class="zoom__title"
              >民國 {{ rocYear }} 年（西元 {{ year }} 年）</span
            >
            <button
              type="button"
              class="zoom__btn zoom__btn--close"
              data-zoom-close
              @click="closeZoom"
            >
              ✕ 關閉
            </button>
          </div>
          <div v-if="zoomMonth" class="zoom__single">
            <button
              type="button"
              class="zoom__arrow"
              :disabled="zoomMonth === 1"
              aria-label="上個月"
              @click="zoomMonth -= 1"
            >
              ◀
            </button>
            <MonthCalendar :year="year" :month="zoomMonth" large />
            <button
              type="button"
              class="zoom__arrow"
              :disabled="zoomMonth === 12"
              aria-label="下個月"
              @click="zoomMonth += 1"
            >
              ▶
            </button>
          </div>
          <div v-else class="zoom__grid">
            <button
              v-for="m in 12"
              :key="m"
              type="button"
              class="year-grid__cell"
              :data-zoom-month="m"
              @click="zoomMonth = m"
            >
              <MonthCalendar :year="year" :month="m" large />
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import MonthCalendar from "./components/MonthCalendar.vue";

const LETTERS = ["A", "B"];

// 年曆大揭密：看同一張民國 115 年（西元 2026 年）的 12 個月年曆，二選一後按送出判定
// 題目 { code, question, options: [A, B], answer }；選擇可更換，送出才判定
// 年曆依 GameConfig.Year 用真實日期排出（星期日為首欄），可點年曆放大，放大後可再點月份看單月
// 選填 GameConfig.WrongHint：答錯時的提示
export default {
  name: "MA2141",
  components: { MonthCalendar },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      LETTERS,
      picked: null,
      wrong: false,
      answered: false,
      feedback: "",
      zoom: false,
      zoomMonth: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "查看年曆，並回答問題。";
    },
    year() {
      return this.gameConfig?.Year || 2026;
    },
    rocYear() {
      return this.year - 1911;
    },
    levelNo() {
      return String(this.gameData.code || "").split("-")[0];
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    openZoom(month) {
      this.zoom = true;
      this.zoomMonth = month;
    },
    closeZoom() {
      this.zoom = false;
      this.zoomMonth = null;
    },
    select(i) {
      if (this.answered) return;
      this.picked = i;
      this.wrong = false;
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      if (this.picked === null) {
        this.feedback = "先選一個答案喔！";
        return;
      }
      const { code, question, options, answer } = this.gameData;
      const chosen = options[this.picked];
      const isCorrect = chosen === answer;
      this.$emit("add-record", [
        `${code} ${question}（A．${options[0]}／B．${options[1]}）正解：${answer}`,
        chosen,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.closeZoom();
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.wrong = true;
      this.feedback =
        this.gameConfig?.WrongHint || "再看一次年曆找找看，可以點年曆放大。";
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
  gap: 1rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.6rem 0.8rem;
}

.calendar-panel {
  flex: 1.75;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  background: #fffdf5;
  border-radius: 18px;
  padding: 0.4rem 0.5rem 0.5rem;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.08);
}

.calendar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;

  &__year {
    font-size: 1.35rem;
    font-weight: $font-bold;
    color: #bf360c;
  }
}

.zoom-btn {
  @extend .button-basic;
  border: none;
  background: #4fc3f7;
  color: #01335a;
  font-size: 1.15rem;
  font-weight: $font-bold;
  padding: 0.2rem 0.9rem;
}

.year-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-template-rows: repeat(3, minmax(0, 1fr));
  gap: 0.35rem;
  --cal-font: clamp(0.6rem, min(0.95vw, 1.45vh), 0.82rem);

  &__cell {
    display: flex;
    min-height: 0;
    min-width: 0;
    padding: 0;
    border: none;
    background: none;
    cursor: zoom-in;

    > * {
      flex: 1;
    }
  }
}

.side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.9rem;
}

.question {
  background: #ffffff;
  border-radius: 18px;
  padding: 0.7rem 1rem;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.08);

  &__code {
    display: inline-block;
    background: #ffb74d;
    color: #4e342e;
    font-weight: $font-bold;
    border-radius: 999px;
    padding: 0 0.7rem;
    font-size: 1rem;
  }

  p {
    margin: 0.3rem 0 0;
    font-size: 1.65rem;
    font-weight: $font-bold;
    color: #4e342e;
    line-height: 1.35;
  }
}

.option-group {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;

  button {
    @extend .button-basic;
    border: none;
    display: flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.55rem 1rem;
    font-size: 1.75rem;
    font-weight: $font-bold;
    background-color: $primary-btn-bg;
    text-align: left;
  }
}

.option__letter {
  flex: none;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 50%;
  background: #ffffff;
  color: #ef6c00;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.3rem;
}

.button--onclick {
  background-color: $primary-btn-hover-bg !important;
  scale: 1.03;
}

.option--wrong {
  outline: 5px solid #e53935;
}

.option--correct {
  outline: 5px solid #43a047;
}

.feedback {
  margin: 0;
  padding: 0.3rem 1rem;
  font-size: 1.25rem;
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

.zoom {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5vh 1.5vw;

  &__box {
    width: 100%;
    height: 100%;
    max-width: 1500px;
    background: #fffdf5;
    border-radius: 20px;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.6rem 0.9rem 0.9rem;
  }

  &__bar {
    display: flex;
    align-items: center;
    gap: 0.8rem;
  }

  &__title {
    flex: 1;
    text-align: center;
    font-size: 1.6rem;
    font-weight: 700;
    color: #bf360c;
  }

  &__btn {
    border: none;
    border-radius: 14px;
    background: #4fc3f7;
    color: #01335a;
    font-size: 1.3rem;
    font-weight: 700;
    padding: 0.3rem 1rem;

    &--close {
      background: #ef9a9a;
      color: #4a0d0d;
      margin-left: auto;
    }
  }

  &__grid {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: 0.6rem;
    --cal-font: clamp(0.8rem, min(1.45vw, 2.15vh), 1.35rem);

    .year-grid__cell {
      display: flex;
      min-height: 0;
      padding: 0;
      border: none;
      background: none;

      > * {
        flex: 1;
      }
    }
  }

  &__single {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: stretch;
    justify-content: center;
    gap: 1rem;
    --cal-font: clamp(1.4rem, 3.4vh, 2.3rem);

    > .month {
      width: min(70vw, 90vh);
    }
  }

  &__arrow {
    align-self: center;
    border: none;
    border-radius: 50%;
    width: 4rem;
    height: 4rem;
    font-size: 1.8rem;
    background: #ffb74d;
    color: #4e342e;

    &:disabled {
      opacity: 0.35;
    }
  }
}

@media (max-width: 1100px) {
  .question p {
    font-size: 1.4rem;
  }

  .option-group button {
    font-size: 1.45rem;
  }

  .calendar-head__year {
    font-size: 1.15rem;
  }
}
</style>
