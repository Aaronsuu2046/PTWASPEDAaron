<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <div class="shapes">
        <div
          v-for="(s, k) in gameData.shapes"
          :key="s.name"
          class="shape"
          :class="pickClass(s.name)"
          :data-shape="s.name"
          @click="choose(s.name)"
        >
          <span class="shape__pic">
            <img :src="imageOf(s.img)" :alt="s.name" draggable="false" />
          </span>
          <p class="shape__count" @click.stop>
            {{ s.name }}用了
            <button
              type="button"
              class="num"
              :class="[mark(`count${k}`), inputClass(`count${k}`)]"
              data-pad-field
              :data-q="`count${k}`"
              @click="openPad($event, `count${k}`)"
            >
              {{ ans[`count${k}`] }}
            </button>
            個積木
          </p>
          <span v-if="ans.pick === s.name" class="shape__badge">
            {{ answered ? "✔" : "★" }}
          </span>
        </div>
      </div>

      <div class="ask" data-pad-avoid>
        <div
          class="token"
          :class="{ 'token--hidden': answered, 'token--dragging': drag }"
          :style="tokenStyle"
          data-token
          @pointerdown="startDrag"
        >
          ★
        </div>
        <p class="ask__text" :class="mark('pick')" data-q="pick">
          體積比較<b>{{ gameData.ask }}</b
          >的是
          <button
            v-for="s in gameData.shapes"
            :key="s.name"
            type="button"
            class="opt"
            :class="{ 'opt--on': ans.pick === s.name }"
            :data-opt="s.name"
            :disabled="answered"
            @click="choose(s.name)"
          >
            {{ s.name }}
          </button>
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

// 立體堆疊：數積木並比較（每關一題）
// 題目 { code, ask: "大" | "小", answer, shapes: [{ name, img, count }, …] }：
//   兩個形體都用相同的長方體單位積木；先用數字盤填各用了幾個，再選體積較大（或較小）的一個，三欄都對才過關
// 題庫 25 題分到 4 關（7、6、6、6 題），每關由執行環境隨機抽 1 題，所以一次遊戲抽到的 4 題不重複
export default {
  name: "MA41A3",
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
      drag: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "數一數，用了幾個積木？";
    },
    expected() {
      const exp = {};
      this.gameData.shapes.forEach((s, k) => {
        exp[`count${k}`] = String(s.count);
      });
      exp.pick = this.gameData.answer;
      return exp;
    },
    tokenStyle() {
      if (!this.drag) return {};
      return {
        transform: `translate(${this.drag.dx}px, ${this.drag.dy}px) scale(1.15)`,
      };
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
        this.drag = null;
      },
      immediate: true,
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    this.stopListen();
  },
  methods: {
    imageOf(file) {
      return getGameAssets("MA41A3", file);
    },
    mark(key) {
      return { "is-wrong": this.wrong.includes(key), "is-ok": this.answered };
    },
    pickClass(name) {
      const on = this.ans.pick === name;
      return {
        "shape--on": on,
        "shape--wrong": on && this.wrong.includes("pick"),
        "shape--ok": on && this.answered,
      };
    },
    changed(key) {
      this.wrong = this.wrong.filter((k) => k !== key);
      this.feedback = "";
    },
    choose(name) {
      if (this.answered) return;
      this.ans.pick = name;
      this.changed("pick");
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
      this.changed(k);
    },
    // 拖曳 ★ 到形體或代號上也算選擇（滑鼠與觸控都用 pointer 事件）
    startDrag(event) {
      if (this.answered) return;
      event.preventDefault();
      this.closePad();
      this.drag = { x: event.clientX, y: event.clientY, dx: 0, dy: 0 };
      window.addEventListener("pointermove", this.moveDrag);
      window.addEventListener("pointerup", this.endDrag);
      window.addEventListener("pointercancel", this.endDrag);
    },
    moveDrag(event) {
      if (!this.drag) return;
      this.drag.dx = event.clientX - this.drag.x;
      this.drag.dy = event.clientY - this.drag.y;
    },
    endDrag(event) {
      this.stopListen();
      if (!this.drag) return;
      this.drag = null;
      const hit = document
        .elementsFromPoint(event.clientX, event.clientY)
        .map((el) => el.closest && el.closest("[data-shape], [data-opt]"))
        .find(Boolean);
      if (hit && this.$el.contains(hit))
        this.choose(hit.dataset.shape || hit.dataset.opt);
    },
    stopListen() {
      window.removeEventListener("pointermove", this.moveDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.endDrag);
    },
    checkAnswer() {
      if (this.answered) return;
      const exp = this.expected;
      const keys = Object.keys(exp);
      const empty = keys.filter((k) => !this.ans[k]);
      if (empty.length) {
        this.wrong = empty;
        this.feedback = `還有 ${empty.length} 格沒有作答喔！`;
        return;
      }
      this.wrong = keys.filter((k) => this.ans[k] !== exp[k]);
      const isCorrect = !this.wrong.length;
      const q = this.gameData;
      const [a, b] = q.shapes;
      this.$emit("add-record", [
        `${q.code}. ${a.name}、${b.name}各用了幾個積木？體積比較${q.ask}的是？（${a.count}、${b.count}、${q.answer}）`,
        `${this.ans.count0}、${this.ans.count1}、${this.ans.pick}`,
        isCorrect ? "正確" : "錯誤",
      ]);
      this.closePad();
      if (isCorrect) {
        this.answered = true;
        this.feedback = `答對了！用的積木越${q.ask === "大" ? "多" : "少"}，體積越${q.ask}。`;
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
  flex-direction: column;
  gap: 0.5rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.shapes {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.shape {
  position: relative;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.4rem 0.6rem;
  background-color: #ffffff;
  border: 5px solid #b3e5fc;
  border-radius: 22px;
  cursor: pointer;
  touch-action: manipulation;

  &__pic {
    flex: 1;
    min-height: 0;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;

    img {
      max-width: 100%;
      max-height: 100%;
      aspect-ratio: 3 / 2;
      object-fit: contain;
      pointer-events: none;
      user-select: none;
    }
  }

  &__count {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 1.4rem;
    font-weight: $font-bold;
    color: #263238;
    cursor: default;
  }

  &__badge {
    position: absolute;
    top: 0.5rem;
    right: 0.7rem;
    width: 2.8rem;
    height: 2.8rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.6rem;
    color: #ffffff;
    background-color: #1e88e5;
    border-radius: 50%;
  }

  &--on {
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px #90caf9;
  }

  &--wrong {
    border-color: #e53935;
    box-shadow: 0 0 0 4px #ef9a9a;

    .shape__badge {
      background-color: #e53935;
    }
  }

  &--ok {
    border-color: #43a047;
    box-shadow: 0 0 0 4px #a5d6a7;

    .shape__badge {
      background-color: #43a047;
    }
  }
}

.ask {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.4rem 0.8rem;
  background-color: #ffffff;
  border-radius: 18px;

  &__text {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.1rem 0.4rem;
    font-size: 1.5rem;
    font-weight: $font-bold;
    color: #0d47a1;
    border: 3px solid transparent;
    border-radius: 12px;

    b {
      color: #e65100;
      font-size: 1.8rem;
    }

    &.is-wrong {
      border-color: #e53935;
      background-color: #ffebee;
    }
  }
}

.opt {
  min-width: 3.6rem;
  min-height: 3rem;
  padding: 0 0.8rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #37474f;
  background-color: #fffde7;
  border: 4px solid #ffcc80;
  border-radius: 14px;
  touch-action: manipulation;

  &--on {
    color: #ffffff;
    background-color: #1e88e5;
    border-color: #1565c0;
  }
}

.num {
  min-width: 3.6rem;
  height: 2.8rem;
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

.token {
  flex: none;
  position: relative;
  z-index: 5;
  width: 3.4rem;
  height: 3.4rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  color: #ffffff;
  background-color: #fb8c00;
  border: 4px solid #ffffff;
  border-radius: 50%;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.25);
  cursor: grab;
  touch-action: none;
  user-select: none;

  &--dragging {
    z-index: 50;
    cursor: grabbing;
  }

  &--hidden {
    visibility: hidden;
  }
}

.feedback {
  margin: 0 0 0 auto;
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
  .ask {
    flex-wrap: wrap;
    gap: 0.3rem 0.6rem;
  }

  .ask__text {
    font-size: 1.3rem;
  }

  .shape__count {
    font-size: 1.2rem;
  }

  .feedback {
    font-size: 1rem;
  }
}
</style>
