<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="tip" data-hint>💡 {{ hintText }}</p>
      <div class="question" data-question>
        <template v-if="isChoose">
          <span>哪一張色紙表示</span>
          <FractionDisplay
            :key="`q-${gameData.code}`"
            class="frac"
            :component-config="fraction"
          />
          <span>？請塗上正確的那一張。</span>
        </template>
        <template v-else>
          <span>把</span>
          <FractionDisplay
            :key="`q-${gameData.code}`"
            class="frac"
            :component-config="fraction"
          />
          <span>張色紙塗上顏色。</span>
        </template>
      </div>

      <div class="stage" :class="{ 'stage--choose': isChoose }">
        <div class="card card--whole" data-whole>
          <div class="card__label">整體 1</div>
          <div class="card__fig">
            <img :src="img(`${gameData.code}-whole`)" alt="整張色紙" />
          </div>
        </div>

        <div
          v-for="f in figures"
          :key="`${gameData.code}-${f.key}`"
          class="card"
          :class="{ 'card--bad': badFig === f.key }"
          :data-figure="f.key"
        >
          <div class="card__label">
            {{ f.label }}
            <button
              class="clear"
              type="button"
              :disabled="answered || !sel[f.key].length"
              :data-clear="f.key"
              @click="clearFig(f.key)"
            >
              擦掉
            </button>
          </div>
          <div class="card__fig">
            <PartFigure
              :ref="`fig-${f.key}`"
              :svg="svgOf(f.file)"
              :disabled="answered"
              @change="(ids) => onChange(f.key, ids)"
            />
          </div>
        </div>
      </div>

      <p
        class="feedback"
        :class="{
          'feedback--ok': result === 'ok',
          'feedback--bad': result === 'bad',
        }"
        data-feedback
      >
        {{ feedbackText }}
      </p>
    </div>
  </div>
</template>

<script>
import { defineAsyncComponent } from "vue";
import { getGameAssets } from "@/lib/get-assets.js";
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import PartFigure from "./components/PartFigure.vue";

const SVGS = import.meta.glob("@/assets/games/MA2193/*.svg", {
  as: "raw",
  eager: true,
});

function svgText(name) {
  const key = Object.keys(SVGS).find((k) => k.endsWith(`/${name}.svg`));
  return key ? SVGS[key] : "";
}

// 分數塗色
// 題目 { code, mode: "single" | "choose", n, answer?: "A" | "B" }
// single（第 1～3 關）：塗出 1/n，任何一塊都可以，驗證恰好一塊。
// choose（第 4、5 關）：A、B 兩張都能塗，只能在平分的那一張塗恰好一塊。
// 不預先填色；沒塗就按送出只提示不記錄。
export default {
  name: "MA2193",
  components: {
    PartFigure,
    FractionDisplay: defineAsyncComponent(
      () => import("@/components/FractionDisplay.vue")
    ),
  },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      sel: { T: [], A: [], B: [] },
      result: null,
      feedback: "",
      badFig: null,
      answered: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "塗出題目指定的分數。";
    },
    hintText() {
      return this.gameConfig?.Hint || "整體1平分成幾分後的每1份都是幾分之一。";
    },
    isChoose() {
      return this.gameData.mode === "choose";
    },
    fraction() {
      return { Content: `\\frac{1}{${this.gameData.n}}` };
    },
    figures() {
      const { code } = this.gameData;
      if (!this.isChoose)
        return [{ key: "T", label: "塗塗看", file: `${code}-target` }];
      return [
        { key: "A", label: "色紙 A", file: `${code}-A` },
        { key: "B", label: "色紙 B", file: `${code}-B` },
      ];
    },
    feedbackText() {
      if (this.feedback) return this.feedback;
      return "點一塊就塗上顏色，再點一次可以取消。塗好按送出。";
    },
  },
  watch: {
    gameData() {
      this.sel = { T: [], A: [], B: [] };
      this.result = null;
      this.feedback = "";
      this.badFig = null;
      this.answered = false;
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    img(name) {
      return getGameAssets("MA2193", `${name}.svg`);
    },
    svgOf(name) {
      return svgText(name);
    },
    onChange(key, ids) {
      this.sel = { ...this.sel, [key]: ids };
      this.feedback = "";
      this.result = null;
      this.badFig = null;
    },
    clearFig(key) {
      const ref = this.$refs[`fig-${key}`];
      (Array.isArray(ref) ? ref[0] : ref)?.clear();
    },
    describe() {
      if (!this.isChoose) return `塗 ${this.sel.T.length} 塊`;
      return `A 塗 ${this.sel.A.length} 塊、B 塗 ${this.sel.B.length} 塊`;
    },
    checkAnswer() {
      if (this.answered) return;
      const { code, n, answer } = this.gameData;
      const total = this.sel.T.length + this.sel.A.length + this.sel.B.length;
      if (!total) {
        this.result = null;
        this.feedback = "先點一塊塗上顏色喔！";
        return;
      }
      let ok;
      let msg = "";
      let bad = null;
      if (!this.isChoose) {
        ok = this.sel.T.length === 1;
        if (!ok) msg = `1/${n} 只要塗 1 份喔！再點一下可以取消。`;
      } else {
        const other = answer === "A" ? "B" : "A";
        const right = this.sel[answer].length;
        const wrong = this.sel[other].length;
        ok = right === 1 && wrong === 0;
        if (wrong && right) {
          msg = "只要塗正確的那一張喔！";
          bad = other;
        } else if (wrong) {
          msg = `色紙 ${other} 不是平分成 ${n} 份，看看另一張。`;
          bad = other;
        } else if (right > 1) {
          msg = `1/${n} 只要塗 1 份喔！再點一下可以取消。`;
        }
      }
      const target = this.isChoose
        ? `${code} 1/${n}（正解：色紙 ${answer} 塗 1 塊）`
        : `${code} 塗出 1/${n}（正解：塗 1 塊）`;
      this.$emit("add-record", [target, this.describe(), ok ? "正確" : "錯誤"]);
      if (ok) {
        this.answered = true;
        this.result = "ok";
        this.feedback = `答對了！平分成 ${n} 份，1 份就是 1/${n}。`;
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.result = "bad";
      this.badFig = bad;
      this.feedback = msg;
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
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.4rem 0.8rem;
}

.tip {
  margin: 0;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #5d4037;
  background: #fff59d;
  border-radius: 999px;
  padding: 0.05rem 0.9rem;
}

.question {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #4e342e;

  .frac {
    width: auto;
    height: auto;
    font-size: 1.5rem;
    line-height: 1.05;
    color: #d84315;

    :deep(.line) {
      border-top-width: 0.18rem;
      min-width: 1.4rem;
      margin: 1px 0;
      border-color: #d84315;
    }
  }
}

.stage {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.8rem;

  &--choose {
    grid-template-columns: 0.8fr 1fr 1fr;
  }
}

.card {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 4px solid #ffe0b2;
  border-radius: 18px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.08);
  padding: 0.3rem;
  transition: border-color 0.2s;

  &--whole {
    background: #fff8e1;
  }

  &--bad {
    border-color: #ef5350;
    animation: shake 0.4s;
  }
}

.card__label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  font-size: 1.35rem;
  font-weight: $font-bold;
  color: #6d4c41;
  min-height: 2.4rem;
}

.clear {
  font-size: 1.05rem;
  font-weight: $font-bold;
  border: none;
  border-radius: 999px;
  padding: 0.2rem 0.8rem;
  background: #90caf9;
  color: #0d47a1;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
}

.card__fig {
  flex: 1;
  min-height: 0;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
}

.feedback {
  margin: 0;
  font-size: 1.3rem;
  font-weight: $font-bold;
  color: #5d4037;
  min-height: 1.8rem;

  &--ok {
    color: #2e7d32;
  }

  &--bad {
    color: #c62828;
  }
}

@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-6px);
  }
  75% {
    transform: translateX(6px);
  }
}
</style>
