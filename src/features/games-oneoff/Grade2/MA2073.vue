<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>
      <p class="question">撥動分針，到指定的時刻。</p>

      <div class="main">
        <!-- 左：電子裝置顯示的目標時間 -->
        <div class="panel panel--device">
          <p class="panel__label">{{ deviceName }}顯示的時間</p>
          <div class="device">
            <TimeDevice :kind="gameData.device" :time="gameData.time" />
          </div>
        </div>

        <!-- 右：可以撥的時鐘（從 12:00 開始，只能順時針） -->
        <div class="panel panel--dial">
          <DialClock
            :key="dialKey"
            :start-hour="12"
            :start-minute="0"
            :steps="[1, 5]"
            :disabled="answered"
            @change="onChange"
          />
        </div>
      </div>

      <!-- 回饋文字的位置固定保留，出現或消失時鐘面不會忽大忽小 -->
      <p
        class="feedback"
        :class="{ 'feedback--ok': answered, 'feedback--hidden': !feedback }"
      >
        {{ feedback || "-" }}
      </p>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import DialClock from "./components/DialClock.vue";
import TimeDevice from "./components/TimeDevice.vue";

const DEVICE_NAMES = {
  desk: "電子數字鐘",
  watch: "電子手錶",
  phone: "手機畫面",
  calendar: "電子萬年曆鐘",
};

// 撥鐘－依數字鐘設定時刻
// 題目 { code, device, time: "9:00"｜"03:30", hour, minute }
// 右邊時鐘從 12:00 開始，只能順時針撥（拖曳或 +1 分／+5 分按鈕），分針一圈時針前進一格；
// 送出時時、分都對才過關
export default {
  name: "MA2073",
  components: { DialClock, TimeDevice },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      hour: 12,
      minute: 0,
      answered: false,
      feedback: "",
      dialKey: 0,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "試試看，撥動到正確的時刻。";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    deviceName() {
      return DEVICE_NAMES[this.gameData.device] || "電子鐘";
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    onChange({ hour, minute }) {
      this.hour = hour;
      this.minute = minute;
      this.feedback = "";
    },
    clockText(h, m) {
      return `${h}:${String(m).padStart(2, "0")}`;
    },
    checkAnswer() {
      if (this.answered) return;
      const { code, device, time, hour, minute } = this.gameData;
      const isCorrect = this.hour === hour && this.minute === minute;
      this.$emit("add-record", [
        `${code} ${DEVICE_NAMES[device]}顯示 ${time}（正解 ${this.clockText(hour, minute)}）`,
        `撥到 ${this.clockText(this.hour, this.minute)}`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.feedback =
          this.hour !== hour
            ? "時針還沒有指對，分針轉一圈，時針才走一大格喔！"
            : "分針還沒有指對，一小格是 1 分鐘，再撥撥看！";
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

.tip {
  margin: 0;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #6d4c41;
}

.question {
  margin: 0;
  padding: 0.2rem 1.2rem;
  font-size: 1.6rem;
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
  padding: 0.5rem;

  &--device {
    flex: 4;
    justify-content: center;
  }

  &--dial {
    flex: 6;
  }

  &__label {
    margin: 0;
    font-size: 1.3rem;
    font-weight: $font-bold;
    color: #5d4037;
  }
}

.device {
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 340px;
}

.feedback {
  margin: 0;
  padding: 0.2rem 1rem;
  font-size: 1.2rem;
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
