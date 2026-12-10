<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div class="pic">
        <svg
          class="pic__svg"
          :viewBox="gameData.crop.join(' ')"
          preserveAspectRatio="xMidYMid meet"
          data-pic
        >
          <image :href="imageOf(gameData.img)" x="0" y="0" />
        </svg>
        <span v-if="gameData.layers.length" class="pic__tag">
          箭頭右邊是拆開的每一層，灰色的是被擋住的積木
        </span>
      </div>

      <div class="side">
        <div class="unit">
          <svg
            class="unit__svg"
            :viewBox="gameData.unit.crop.join(' ')"
            preserveAspectRatio="xMidYMid meet"
          >
            <image :href="imageOf(gameData.unit.img)" x="0" y="0" />
          </svg>
          <span>＝ 1 立方公分</span>
        </div>

        <p v-for="(l, k) in gameData.layers" :key="l.name" class="fill">
          <span class="fill__label">{{ l.name }}</span>
          <button
            type="button"
            class="num"
            :class="[mark(`layer${k}`), inputClass(`layer${k}`)]"
            data-pad-field
            :data-q="`layer${k}`"
            @click="openPad($event, `layer${k}`)"
          >
            {{ ans[`layer${k}`] }}
          </button>
          個
        </p>
        <p v-if="gameData.layers.length" class="fill fill--sum">
          <span class="fill__label">合計</span>
          <button
            type="button"
            class="num"
            :class="[mark('total'), inputClass('total')]"
            data-pad-field
            data-q="total"
            @click="openPad($event, 'total')"
          >
            {{ ans.total }}
          </button>
          個
        </p>
        <p class="fill fill--volume">
          <span class="fill__label">體積</span>
          <button
            type="button"
            class="num"
            :class="[mark('volume'), inputClass('volume')]"
            data-pad-field
            data-q="volume"
            @click="openPad($event, 'volume')"
          >
            {{ ans.volume }}
          </button>
          立方公分
        </p>

        <p
          class="feedback"
          :class="{ 'feedback--ok': answered, 'feedback--hidden': !feedback }"
        >
          {{ feedback || "-" }}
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
import { getGameAssets } from "@/lib/get-assets.js";
import FieldPad from "./games/Common/FieldPad.vue";

// 認識立方公分：分層計數填空（三關，每關由執行環境從 5 題抽 1 題）
// 題目 { code, img, crop, unit: { img, crop }, layers: [{ name, count }], volume }：
//   <image> 不給寬高時以原圖大小放在 (0, 0)，再用 viewBox 取出 crop：圖中積木所在的範圍 [x, y, 寬, 高]（原圖四周留白很多，只顯示這一塊，原檔不改）；
//   第 1 關 layers 為空，只填體積；第 2、3 關依序填各層個數、合計與體積，逐欄核對
export default {
  name: "MA41A4",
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
      ans: {},
      active: null,
      activeEl: null,
      wrong: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content ||
        "一個小正方體是 1 立方公分，數數看體積是多少立方公分？"
      );
    },
    expected() {
      const q = this.gameData;
      const exp = {};
      q.layers.forEach((l, k) => {
        exp[`layer${k}`] = String(l.count);
      });
      if (q.layers.length) {
        exp.total = String(q.layers.reduce((s, l) => s + l.count, 0));
      }
      exp.volume = String(q.volume);
      return exp;
    },
  },
  watch: {
    gameData: {
      handler() {
        this.ans = Object.fromEntries(
          Object.keys(this.expected).map((k) => [k, ""])
        );
        this.closePad();
        this.wrong = [];
        this.answered = false;
        this.feedback = "";
      },
      immediate: true,
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
  },
  methods: {
    imageOf(file) {
      return getGameAssets("MA41A4", file);
    },
    mark(key) {
      return { "is-wrong": this.wrong.includes(key), "is-ok": this.answered };
    },
    inputClass(key) {
      return { "num--active": this.active === key && !this.answered };
    },
    openPad(event, key) {
      if (this.answered) return;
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
      const cur = this.ans[k] || "";
      let next = cur;
      if (key === "clear") next = "";
      else if (key === "←") next = cur.slice(0, -1);
      else if (/^\d$/.test(key) && cur.length < 2)
        next = cur === "0" ? key : cur + key;
      this.ans[k] = next;
      this.wrong = this.wrong.filter((w) => w !== k);
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      const exp = this.expected;
      const keys = Object.keys(exp);
      const empty = keys.filter((k) => !this.ans[k]);
      if (empty.length) {
        this.wrong = empty;
        this.feedback = `還有 ${empty.length} 格沒有填喔！`;
        return;
      }
      this.wrong = keys.filter((k) => this.ans[k] !== exp[k]);
      const isCorrect = !this.wrong.length;
      this.$emit("add-record", [
        `${this.gameData.code} 數數看體積是多少立方公分？（${keys
          .map((k) => exp[k])
          .join("、")}）`,
        keys.map((k) => this.ans[k]).join("、"),
        isCorrect ? "正確" : "錯誤",
      ]);
      this.closePad();
      if (isCorrect) {
        this.answered = true;
        this.feedback = `答對了！體積是 ${this.gameData.volume} 立方公分。`;
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.feedback = `紅色的 ${this.wrong.length} 格不對，再數一次喔！`;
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
  gap: 1rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.pic {
  flex: 1.6;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.8rem;
  background-color: #ffffff;
  border: 5px solid #b3e5fc;
  border-radius: 22px;

  &__svg {
    flex: 1;
    min-height: 0;
    width: 100%;
  }

  &__tag {
    align-self: center;
    padding: 0.15rem 0.8rem;
    font-size: 1rem;
    font-weight: $font-bold;
    color: #5d4037;
    background-color: #fff3e0;
    border-radius: 999px;
  }
}

.side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.8rem 1rem;
  background-color: #ffffff;
  border-radius: 22px;
}

.unit {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0.6rem;
  font-size: 1.3rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #e3f2fd;
  border-radius: 14px;

  &__svg {
    width: 3.4rem;
    height: 3.4rem;
  }
}

.fill {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.4rem;
  font-weight: $font-bold;
  color: #263238;

  &__label {
    min-width: 3.4rem;
    color: #37474f;
  }

  &--sum {
    padding-top: 0.4rem;
    border-top: 3px dashed #cfd8dc;
  }

  &--volume .fill__label {
    color: #e65100;
  }
}

.num {
  min-width: 4rem;
  height: 2.9rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #fffde7;
  border: 3px dashed #fb8c00;
  border-radius: 10px;

  &--active {
    border-style: solid;
    border-color: #1e88e5;
    box-shadow: 0 0 0 3px #90caf9;
  }

  &.is-wrong {
    border-style: solid;
    border-color: #e53935;
    background-color: #ffebee;
  }

  &.is-ok {
    border-style: solid;
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.feedback {
  margin: auto 0 0;
  padding: 0.3rem 0.9rem;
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

@media (max-width: 1100px) {
  .outer-container .title p {
    font-size: 1.45rem;
  }

  .game-area {
    gap: 0.6rem;
  }

  .pic {
    flex: 1.3;
    padding: 0.5rem;
  }

  .pic__tag {
    font-size: 0.85rem;
  }

  .side {
    padding: 0.6rem 0.7rem;
  }

  .unit {
    font-size: 1.1rem;
  }

  .fill {
    font-size: 1.2rem;
  }

  .feedback {
    font-size: 1rem;
  }
}
</style>
