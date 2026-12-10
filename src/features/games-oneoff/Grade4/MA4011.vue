<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 左側：鈔票 / 硬幣圖片 -->
      <div class="money-area">
        <transition name="fade" mode="out-in">
          <!-- 關卡一答對後：十張一千元 ＝ 一張萬元券（換鈔前後並排） -->
          <div
            v-if="showSuccessImage"
            key="success"
            class="success-display"
            data-exchange
          >
            <div class="exchange">
              <div class="exchange__thousands">
                <img
                  v-for="n in 10"
                  :key="n"
                  :src="getImgSrc('1000')"
                  alt="1000元"
                  class="exchange__bill"
                />
              </div>
              <span class="exchange__eq">＝</span>
              <img
                :src="getImgSrc('10000')"
                alt="10000元"
                class="exchange__big"
              />
            </div>
            <p class="success-text">十張一千元 ＝ 一張萬元券！</p>
          </div>

          <!-- 一般顯示：各面額圖片 -->
          <div v-else key="bills" class="bills-display">
            <template v-for="denom in denomOrder" :key="denom">
              <div v-if="gameData.bills[denom]" class="denom-row">
                <img
                  v-for="n in gameData.bills[denom]"
                  :key="n"
                  :src="getImgSrc(denom)"
                  :alt="denom + '元'"
                  :class="['money-img', sizeClass(denom)]"
                />
              </div>
            </template>
          </div>
        </transition>
      </div>

      <!-- 右側：定位板 -->
      <div class="board-area">
        <p class="board-label">定位板</p>
        <!-- 記下學生點過哪幾格，紀錄裡才分得出「沒動過」的格子 -->
        <div class="board-wrap" @click="onBoardClick">
          <NumberBoard
            ref="board"
            :component-config="boardConfig"
            @reply-answer="onBoardReply"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import NumberBoard from "@/components/NumberBoard.vue";
import { getGameAssets } from "@/lib/get-assets.js";
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";

const FILE_EXT = {
  1: "png",
  5: "png",
  10: "png",
  50: "png",
  100: "png",
  500: "jpg",
  1000: "jpg",
  10000: "png",
};

export default {
  name: "MA4011",
  components: { NumberBoard },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, required: true },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      gameIntroText: "",
      boardConfig: {},
      boardReply: false,
      showSuccessImage: false,
      answered: false,
      touched: [],
      attempt: 0,
      denomOrder: ["10000", "1000", "500", "100", "50", "10", "5", "1"],
    };
  },
  created() {
    // 優先使用傳入的 introText prop，其次嘗試從 gameConfig 獲取
    if (this.introText?.Content) {
      this.gameIntroText = this.introText.Content;
    } else if (this.gameConfig?.IntroText?.Content) {
      this.gameIntroText = this.gameConfig.IntroText.Content;
    }
    // 六欄定位板（十萬位～個位）；金額都小於十萬，答案從個位向左對齊，十萬位保留作位值參照
    this.boardConfig = {
      Unit: ["十萬位", "萬位", "千位", "百位", "十位", "個位"],
      Number: this.gameData.answer,
      isInput: true,
      AlignRight: true,
    };
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    getImgSrc(denom) {
      const ext = FILE_EXT[String(denom)] || "png";
      return getGameAssets("MA4011", `${denom}.${ext}`);
    },
    sizeClass(denom) {
      const n = parseInt(denom);
      if (n >= 1000) return "bill-large";
      if (n >= 100) return "bill-medium";
      return "bill-small";
    },
    onBoardReply(reply) {
      this.boardReply = reply;
    },
    onBoardClick(event) {
      const cell = event.target.closest?.(".number-board__cell--clickable");
      if (!cell) return;
      this.touched[cell.cellIndex] = true;
      // 改過的格子先拿掉紅框，下次送出再重新判斷
      const board = this.$refs.board;
      if (board?.wrongDigits) board.wrongDigits[cell.cellIndex] = false;
    },
    // 答題紀錄：每一格帶位值，例如「十萬位0 萬位3 千位0 百位2 十位0 個位0」；學生沒點過的格子標「未作答」
    describeBills() {
      const order = ["10000", "1000", "500", "100", "50", "10", "5", "1"];
      return order
        .filter((d) => this.gameData.bills[d])
        .map((d) => `${d}元×${this.gameData.bills[d]}`)
        .join("、");
    },
    expectedText() {
      const units = this.boardConfig.Unit;
      const digits = String(this.gameData.answer)
        .padStart(units.length, "0")
        .split("");
      const cells = units.map((u, i) => `${u}${digits[i]}`).join(" ");
      return `${this.gameData.answer}（${cells}）`;
    },
    givenText() {
      const units = this.boardConfig.Unit;
      const numbers = this.$refs.board?.numbers || [];
      const cells = units
        .map((u, i) => {
          const d = String(numbers[i] ?? "").trim();
          return this.touched[i] ? `${u}${d}` : `${u}${d}（未作答）`;
        })
        .join(" ");
      const value = numbers
        .join("")
        .trim()
        .replace(/^0+(?=\d)/, "");
      return `${value}（${cells}）`;
    },
    record(ok) {
      this.attempt += 1;
      this.$emit("add-record", [
        `${this.describeBills()}，共多少元？正確答案 ${this.expectedText()}`,
        `第 ${this.attempt} 次作答：${this.givenText()}`,
        ok ? "正確" : "錯誤",
      ]);
    },
    checkAnswer() {
      if (this.answered) return;
      if (this.boardReply) {
        this.answered = true;
        if (this.$refs.board) this.$refs.board.showWrong = false;
        this.$emit("play-effect", "CorrectSound");
        this.record(true);
        if (this.gameData.successImage) {
          this.showSuccessImage = true;
          setTimeout(() => this.$emit("next-question"), 5000);
        } else {
          this.$emit("next-question");
        }
      } else {
        this.$emit("play-effect", "WrongSound");
        this.record(false);
        emitter.emit("checkAnswer");
      }
    },
  },
};
</script>

<style scoped lang="scss">
// 只用來接點擊事件，不影響定位板原本的版面
.board-wrap {
  display: contents;
}

// 錯的格子加強提示（只影響本遊戲，不改共用定位板的預設樣式）
.board-area :deep(.number-board__cell--wrong) {
  color: #c62828;
  background-color: #ffebee !important;
  outline: 4px solid #e53935;
  outline-offset: -4px;
}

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
  display: flex;
  flex: 1;
  gap: $gap--small;
  min-height: 0;
  overflow: hidden;
}

/* ── 左側：鈔票區 ── */
.money-area {
  flex: 6;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small;
  overflow-y: auto;

  .bills-display {
    display: flex;
    flex-direction: column;
    gap: $gap--tiny;

    .denom-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
  }

  .money-img {
    object-fit: contain;
    border-radius: 4px;

    &.bill-large {
      height: 80px;
    }
    &.bill-medium {
      height: 55px;
    }
    &.bill-small {
      height: 38px;
    }
  }

  .success-display {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    gap: $gap--small;

    .exchange {
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.4rem;

      &__thousands {
        width: 90%;
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 8px;
      }

      &__bill {
        width: 100%;
        object-fit: contain;
        border-radius: 4px;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
      }

      &__eq {
        font-size: 3rem;
        line-height: 1;
        font-weight: $font-bold;
        color: #e65100;
      }

      &__big {
        width: 45%;
        max-height: 140px;
        object-fit: contain;
      }
    }

    .success-text {
      font-size: $text-large;
      font-weight: $font-bold;
      color: $highlight-color;
    }
  }
}

/* ── 右側：定位板區 ── */
.board-area {
  flex: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: $gap--small;

  .board-label {
    font-size: $text-medium;
    font-weight: $font-bold;
    margin: 0;
  }
}

/* 淡入淡出 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
