<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="question" data-question>{{ gameData.text }}</p>

      <!-- 輸送帶：題目卡（鐘面）從右邊送進來，答對後往左送走 -->
      <div class="belt" :style="{ backgroundImage: `url(${beltImage})` }">
        <div
          class="belt-card"
          :class="{
            'belt-card--in': phase === 'in',
            'belt-card--out': phase === 'out',
            'belt-card--pair': clocks.length === 2,
          }"
          data-card
        >
          <template v-if="clocks.length === 1">
            <div class="clock">
              <ClockFace :hour="clocks[0][0]" :minute="clocks[0][1]" />
            </div>
          </template>
          <template v-else>
            <div class="clock" data-clock="start">
              <ClockFace :hour="clocks[0][0]" :minute="clocks[0][1]" />
            </div>
            <div class="arrow" aria-hidden="true">➜</div>
            <div class="clock" data-clock="end">
              <ClockFace
                :hour="clocks[1][0]"
                :minute="clocks[1][1]"
                :trail="{ from: clocks[0][1], to: clocks[1][1] }"
              />
            </div>
          </template>
        </div>
      </div>

      <!-- 兩個選項 -->
      <div class="options">
        <button
          v-for="(opt, k) in options"
          :key="opt"
          type="button"
          class="option"
          :class="{
            'option--wrong': wrongPicks.includes(opt),
            'option--right': answered && opt === gameData.answer,
          }"
          :data-option="k"
          :disabled="answered || wrongPicks.includes(opt)"
          @click="pick(opt)"
        >
          {{ opt }}
        </button>
      </div>

      <p v-if="feedback" class="feedback" :class="{ 'feedback--ok': answered }">
        {{ feedback }}
      </p>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameStaticAssets } from "@/lib/get-assets.js";
import ClockFace from "./components/ClockFace.vue";

const SLIDE_MS = 700;

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 第 1 關「任意」鐘面：隨機整 5 分的時刻，時針和分針至少差 60°，長短針一眼分得出來
function anyTime() {
  for (;;) {
    const h = 1 + Math.floor(Math.random() * 12);
    const m = 5 * Math.floor(Math.random() * 12);
    const hourAt = ((h % 12) + m / 60) * 5;
    const gap = Math.abs(hourAt - m) % 60;
    if (Math.min(gap, 60 - gap) >= 10) return [h, m];
  }
}

// 認識鐘面－二選一輸送帶
// 題目 { code, text, start: [時, 分] | null, end: [時, 分] | null, options: [A, B], answer, shuffle }
// start 為 null 表示任意時刻（第 1 關）；有 end 時畫「起點 ➜ 終點」兩個鐘面，終點標出分針走過的軌跡
// 點選項就判定：錯了該選項變紅、可再選；對了卡片往左送走並換題
export default {
  name: "MA2071",
  components: { ClockFace },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const { start, end } = this.gameData;
    const first = start ? [...start] : anyTime();
    return {
      beltImage: getGameStaticAssets("Track", "track2.png"),
      clocks: end ? [first, [...end]] : [first],
      options: this.gameData.shuffle
        ? shuffle(this.gameData.options)
        : [...this.gameData.options],
      wrongPicks: [],
      answered: false,
      feedback: "",
      phase: "in",
      timer: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "看鐘面回答問題。";
    },
  },
  created() {
    emitter.on("submitAnswer", this.onSubmit);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.onSubmit);
    clearTimeout(this.timer);
  },
  methods: {
    timeText([h, m]) {
      return m ? `${h}:${String(m).padStart(2, "0")}` : `${h}:00`;
    },
    pick(opt) {
      if (this.answered || this.wrongPicks.includes(opt)) return;
      const { code, text, answer } = this.gameData;
      const isCorrect = opt === answer;
      const clockText = this.clocks.map(this.timeText).join("→");
      this.$emit("add-record", [
        `${code} ${text}（鐘面 ${clockText}；正解：${answer}）`,
        `選「${opt}」`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.phase = "out";
        this.timer = setTimeout(() => this.$emit("next-question"), SLIDE_MS);
      } else {
        this.wrongPicks = [...this.wrongPicks, opt];
        this.feedback = "不對喔，再看一看鐘面！";
        this.$emit("play-effect", "WrongSound");
      }
    },
    onSubmit() {
      if (!this.answered) this.feedback = "點下面的答案就可以作答喔！";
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
  gap: 0.5rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.question {
  margin: 0;
  padding: 0.3rem 1.4rem;
  font-size: 1.8rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #ffffff;
  border-radius: 16px;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.08);
  text-align: center;
}

.belt {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 14px;
  background-size: auto 100%;
  background-repeat: repeat-x;
  padding: 0.6rem 0;
  // 鐘面大小跟著輸送帶的高度和寬度走
  container-type: size;
}

.belt-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.6rem 1.2rem;
  background-color: #fffde7;
  border: 4px solid #ffca28;
  border-radius: 20px;
  box-shadow: 0 6px 0 rgba(0, 0, 0, 0.35);

  &--in {
    animation: slide-in 0.7s ease-out;
  }

  &--out {
    transform: translateX(-140vw);
    transition: transform 0.7s ease-in;
  }
}

.clock {
  flex: 0 0 auto;
  width: min(calc(100cqh - 2.6rem), 60cqw);
  height: min(calc(100cqh - 2.6rem), 60cqw);
}

// 起點 ➜ 終點兩個鐘面時，每個鐘面不超過寬度的四成
.belt-card--pair .clock {
  width: min(calc(100cqh - 2.6rem), 40cqw);
  height: min(calc(100cqh - 2.6rem), 40cqw);
}

.arrow {
  font-size: 3.4rem;
  font-weight: $font-bold;
  color: #ef6c00;
}

@keyframes slide-in {
  from {
    transform: translateX(120vw);
  }
  to {
    transform: translateX(0);
  }
}

.options {
  width: 100%;
  display: flex;
  gap: 1.2rem;
}

.option {
  flex: 1;
  min-height: 4.2rem;
  font-size: 2rem;
  font-weight: $font-bold;
  color: #ffffff;
  background-color: #43a047;
  border: none;
  border-radius: 16px;
  box-shadow: 0 5px 0 #2e7d32;
  cursor: pointer;
  touch-action: manipulation;

  &:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 2px 0 #2e7d32;
  }

  &--wrong {
    background-color: #e53935;
    box-shadow: 0 5px 0 #b71c1c;
    opacity: 0.75;
  }

  &--right {
    background-color: #1e88e5;
    box-shadow: 0 5px 0 #1565c0;
  }

  &:disabled {
    cursor: default;
  }
}

.feedback {
  margin: 0;
  padding: 0.2rem 1rem;
  font-size: 1.3rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 10px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }
}

@media (max-width: 1100px), (max-height: 760px) {
  .question {
    font-size: 1.5rem;
  }
  .option {
    min-height: 3.4rem;
    font-size: 1.7rem;
  }
  .arrow {
    font-size: 2.6rem;
  }
}
</style>
