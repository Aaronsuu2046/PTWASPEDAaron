<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="sentence" data-sentence>{{ gameData.sentence }}</p>

      <div class="work">
        <!-- 規則排列的物件圖：每排 perRow 個、共 rowCount 排 -->
        <div
          class="board"
          :class="`board--${gameData.scene}`"
          data-pad-avoid
          data-board
        >
          <div
            class="grid"
            :style="{
              '--cols': gameData.perRow,
              '--rows': gameData.rowCount,
            }"
          >
            <img
              v-for="i in total"
              :key="i"
              :src="itemSrc"
              alt=""
              class="grid__item"
              draggable="false"
              data-item
            />
          </div>
        </div>

        <div class="side">
          <p class="tip" data-hint>💡 {{ hintText }}</p>
          <div class="equation" data-equation>
            <template v-for="(t, i) in gameData.tokens" :key="i">
              <button
                v-if="t === '□'"
                type="button"
                class="box"
                :class="{
                  'box--active': active === blankOf[i] && !answered,
                  'box--wrong': wrong.includes(blankOf[i]),
                  'box--correct': answered,
                }"
                :data-key="`b${blankOf[i]}`"
                data-pad-field
                :aria-label="`第 ${blankOf[i] + 1} 格`"
                @click="activate($event, blankOf[i])"
              >
                {{ values[blankOf[i]] }}
              </button>
              <span v-else :class="/\d/.test(t) ? 'num' : 'sign'" data-token>{{
                t === "=" ? "＝" : t
              }}</span>
            </template>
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

      <FieldPad
        :field="active !== null && !answered ? activeEl : null"
        @press="press"
        @close="closePad"
      />
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets } from "@/lib/get-assets.js";
import FieldPad from "../Grade4/games/Common/FieldPad.vue";

// 用不同算式表示－看圖填乘法交換律
// 題目 { code, sentence, scene, item, perRow, rowCount, tokens: ["2","×","3","=","3","×","□"], answers: [由左至右] }
// 物件圖依教案參考檔名的兩個維度排成完整陣列（每排 perRow 個、共 rowCount 排），圖在 src/assets/games/MA2154/
// 點 □ 開數字小鍵盤；送出時每個空格由左至右逐格判定，答錯只標錯格、保留畫面修正
export default {
  name: "MA2154",
  components: { FieldPad },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      values: this.gameData.answers.map(() => ""),
      active: null,
      activeEl: null,
      wrong: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "用不同算式，來表示數量";
    },
    hintText() {
      return this.gameConfig?.Hint || "依照提示，完成算式";
    },
    total() {
      return this.gameData.perRow * this.gameData.rowCount;
    },
    itemSrc() {
      return getGameAssets("MA2154", this.gameData.item);
    },
    // tokens 的索引 → 第幾個空格
    blankOf() {
      const map = {};
      let k = 0;
      this.gameData.tokens.forEach((t, i) => {
        if (t === "□") {
          map[i] = k;
          k += 1;
        }
      });
      return map;
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    activate(event, k) {
      if (this.answered) return;
      this.active = k;
      this.activeEl = event.currentTarget;
    },
    closePad() {
      this.active = null;
      this.activeEl = null;
    },
    press(key) {
      if (this.answered || this.active === null) return;
      const k = this.active;
      let next = this.values[k];
      if (key === "clear" || key === "←") next = "";
      else if (/^\d$/.test(key)) next = key; // 每格一位數，按新數字就換掉
      const values = [...this.values];
      values[k] = next;
      this.values = values;
      this.wrong = this.wrong.filter((w) => w !== k);
      this.feedback = "";
    },
    exprText(fill) {
      let k = 0;
      return this.gameData.tokens
        .map((t) => {
          if (t !== "□") return t;
          const v = fill[k];
          k += 1;
          return v === "" ? "□" : v;
        })
        .join(" ");
    },
    checkAnswer() {
      if (this.answered) return;
      const empty = this.values
        .map((v, k) => (v === "" ? k : -1))
        .filter((k) => k >= 0);
      if (empty.length) {
        this.wrong = empty;
        this.feedback = "空格都要填喔！";
        return;
      }
      const { code, answers } = this.gameData;
      this.wrong = this.values
        .map((v, k) => (Number(v) !== answers[k] ? k : -1))
        .filter((k) => k >= 0);
      const isCorrect = this.wrong.length === 0;
      this.$emit("add-record", [
        `${code} ${this.exprText(this.gameData.tokens.filter((t) => t === "□").map(() => ""))}（正解 ${this.exprText(answers.map(String))}）`,
        this.exprText(this.values),
        isCorrect ? "正確" : "錯誤",
      ]);
      this.closePad();
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.feedback = "紅色的格子不對喔！看看圖：每排有幾個？有幾排？";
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
  flex-direction: column;
  gap: 0.5rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.6rem 0.8rem;
}

.sentence {
  margin: 0;
  text-align: center;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.work {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 1rem;
}

.board {
  flex: 1.15;
  min-width: 0;
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 18px;
  padding: 0.6rem;
  border: 4px solid;

  &--notebook {
    background: repeating-linear-gradient(#ffffff 0 22px, #bbdefb 22px 24px);
    border-color: #90caf9;
  }
  &--stamp {
    background: #fff8e1;
    border-color: #ffb74d;
  }
  &--stampbook {
    background: #e8eaf6;
    border-color: #7986cb;
  }
  &--cars {
    background: repeating-linear-gradient(
      90deg,
      #78909c 0 46px,
      #eceff1 46px 50px
    );
    border-color: #546e7a;
  }
  &--floor {
    background: #efebe9;
    border-color: #a1887f;
  }
}

.grid {
  // 依面板大小放到最大，保持每格正方形
  width: min(100cqw, calc(100cqh * var(--cols) / var(--rows)));
  aspect-ratio: var(--cols) / var(--rows);
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
  gap: 4px;

  &__item {
    width: 100%;
    height: 100%;
    object-fit: contain;
    padding: 6%;
    background: rgba(255, 255, 255, 0.55);
    border-radius: 8px;
  }
}

.side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1rem;
}

.tip {
  margin: 0;
  align-self: center;
  background: #fff59d;
  color: #5d4037;
  font-size: 1.3rem;
  font-weight: $font-bold;
  border-radius: 999px;
  padding: 0.15rem 1rem;
}

.equation {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: nowrap;
  gap: 0.45rem;
  padding: 1rem 0.5rem;
  background: #ffffff;
  border-radius: 18px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.1);
}

.num {
  font-size: 2.8rem;
  font-weight: $font-bold;
  color: #0d47a1;
}

.sign {
  font-size: 2.6rem;
  font-weight: $font-bold;
  color: #333333;
}

.box {
  width: 4rem;
  height: 4.2rem;
  font-size: 2.6rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 12px;
  cursor: pointer;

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
  .sentence {
    font-size: 1.35rem;
  }

  .num,
  .sign {
    font-size: 2.2rem;
  }

  .box {
    width: 3.1rem;
    height: 3.5rem;
    font-size: 2.1rem;
  }

  .board {
    flex: 0.85;
  }

  .equation {
    gap: 0.3rem;
  }
}
</style>
