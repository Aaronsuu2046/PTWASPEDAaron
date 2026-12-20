<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="tip" data-hint>💡 {{ hintText }}</p>

      <div class="main">
        <!-- 左：立體／展開／透視，以及可註記的畫筆 -->
        <div class="viewer">
          <div class="viewer__bar">
            <button
              v-if="step === 1"
              type="button"
              class="tool"
              :disabled="busy"
              data-unfold
              @click="toggleNet"
            >
              {{ view === "net" ? "📦 折回" : "📐 展開" }}
            </button>
            <button
              v-else
              type="button"
              class="tool"
              :class="{ 'tool--on': view === 'xray' }"
              :disabled="busy"
              data-xray
              @click="toggleXray"
            >
              🔍 透視{{ view === "xray" ? "（開）" : "" }}
            </button>
            <template v-if="step === 2">
              <button
                type="button"
                class="tool"
                :class="{ 'tool--on': pen }"
                data-pen
                @click="pen = !pen"
              >
                ✏️ 畫筆
              </button>
              <button type="button" class="tool" data-clear @click="clearInk">
                🧽 清除
              </button>
            </template>
          </div>
          <div ref="stage" class="viewer__stage" :data-view="view">
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div ref="svgBox" class="svg-box" v-html="svgMarkup" />
            <canvas
              v-show="step === 2"
              ref="ink"
              class="ink"
              :class="{ 'ink--on': pen }"
              data-ink
              @pointerdown="inkDown"
            />
          </div>
        </div>

        <!-- 右：題目 -->
        <div class="side">
          <p class="question" data-question>
            左邊的立體圖，
            <template v-if="step === 1">
              有
              <button
                v-bind="boxAttrs('faces')"
                @click="activate($event, 'faces')"
              >
                {{ values.faces }}
              </button>
              個面、有
              <button
                v-bind="boxAttrs('squares')"
                @click="activate($event, 'squares')"
              >
                {{ values.squares }}
              </button>
              個面是正方形，這是
              <span class="kinds">
                <button
                  v-for="k in KINDS"
                  :key="k"
                  type="button"
                  class="kind"
                  :class="{
                    'kind--on': kind === k,
                    'kind--wrong': wrong.includes('kind') && kind === k,
                    'kind--correct': answered && kind === k,
                  }"
                  :data-kind="k"
                  @click="pickKind(k)"
                >
                  {{ k }}
                </button>
              </span>
              。
            </template>
            <template v-else>
              有
              <button
                v-bind="boxAttrs('edges')"
                @click="activate($event, 'edges')"
              >
                {{ values.edges }}
              </button>
              條邊、有
              <button
                v-bind="boxAttrs('vertices')"
                @click="activate($event, 'vertices')"
              >
                {{ values.vertices }}
              </button>
              個頂點。
            </template>
          </p>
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
        :field="active && !answered ? activeEl : null"
        @press="press"
        @close="closePad"
      />
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import FieldPad from "../Grade4/games/Common/FieldPad.vue";

const SVGS = import.meta.glob("@/assets/games/MA2173/*.svg", {
  as: "raw",
  eager: true,
});
const KINDS = ["正方體", "長方體"];
const ANIM_MS = 900;
const MAX_LENGTH = 2;

function svgOf(name) {
  const key = Object.keys(SVGS).find((k) => k.endsWith(`/${name}.svg`));
  return key ? SVGS[key] : "";
}

// 同一局兩關共用題組；記住第 1 關結束時是否還攤開，第 2 關開始先折回
const session = { group: null, unfolded: false };

// 立體形體觀察家（一局 2 關、同一個立體）
// 題目 { code, step: 1|2, groups: [{ group, asset, name, faces, squares, kind, edges, vertices }] }
// 圖：src/assets/games/MA2173/{asset}-solid|net|xray.svg（data-face 對應各面，xray 的虛線是看不到的邊）
// 第 1 關：按「展開」播放六面攤開動畫（各面從正面的位置移到展開位置），立體或展開都能作答；
//   填面數、正方形面數（數字小鍵盤），二選一圈選正方體／長方體
// 第 2 關：若仍攤開先折回；按「透視」顯示虛線；填邊數、頂點數。畫筆可在左邊註記（只供觀察），「清除」移除筆跡
export default {
  name: "MA2173",
  components: { FieldPad },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const step = this.gameData.step;
    if (step === 1 || !session.group) {
      const groups = this.gameData.groups;
      session.group = groups[Math.floor(Math.random() * groups.length)];
      session.unfolded = false;
    }
    const keys = step === 1 ? ["faces", "squares"] : ["edges", "vertices"];
    return {
      KINDS,
      step,
      view: step === 2 && session.unfolded ? "net" : "solid",
      busy: false,
      pen: false,
      values: Object.fromEntries(keys.map((k) => [k, ""])),
      kind: null,
      active: null,
      activeEl: null,
      wrong: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "觀察立體圖形，回答問題";
    },
    hintText() {
      return this.gameConfig?.Hint || "按照問題，算一算";
    },
    group() {
      return session.group;
    },
    svgMarkup() {
      return svgOf(`${this.group.asset}-${this.view}`);
    },
  },
  created() {
    emitter.on("submitAnswer", this.checkAnswer);
  },
  mounted() {
    this.sizeInk();
    this.observer = new ResizeObserver(() => this.sizeInk());
    this.observer.observe(this.$refs.stage);
    // 第 2 關開始時如果還攤開，先播放折回
    if (this.step === 2 && this.view === "net") this.fold();
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.checkAnswer);
    this.observer?.disconnect();
    clearTimeout(this.timer);
    window.removeEventListener("pointermove", this.inkMove);
    window.removeEventListener("pointerup", this.inkUp);
  },
  methods: {
    boxAttrs(k) {
      return {
        type: "button",
        class: [
          "box",
          {
            "box--active": this.active === k && !this.answered,
            "box--wrong": this.wrong.includes(k),
            "box--correct": this.answered,
          },
        ],
        "data-key": k,
        "data-pad-field": "",
      };
    },
    // ---- 展開／折回動畫：每個面從正面的位置移到展開後的位置 ----
    faceOffsets() {
      const faces = [...this.$refs.svgBox.querySelectorAll("[data-face]")];
      const front = faces.find((f) => f.dataset.face === "front");
      const fx = Number(front.getAttribute("x"));
      const fy = Number(front.getAttribute("y"));
      return faces.map((f) => ({
        el: f,
        dx: fx - Number(f.getAttribute("x")),
        dy: fy - Number(f.getAttribute("y")),
      }));
    },
    async unfold() {
      this.busy = true;
      this.view = "net";
      await this.$nextTick();
      const list = this.faceOffsets();
      list.forEach(({ el, dx, dy }) => {
        el.style.transition = "none";
        el.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      this.$refs.svgBox.getBoundingClientRect();
      list.forEach(({ el }, i) => {
        el.style.transition = `transform ${ANIM_MS}ms ease ${i * 60}ms`;
        el.style.transform = "";
      });
      session.unfolded = true;
      this.timer = setTimeout(() => (this.busy = false), ANIM_MS + 360);
    },
    async fold() {
      this.busy = true;
      await this.$nextTick();
      this.faceOffsets().forEach(({ el, dx, dy }, i) => {
        el.style.transition = `transform ${ANIM_MS}ms ease ${i * 60}ms`;
        el.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      this.timer = setTimeout(() => {
        this.view = "solid";
        session.unfolded = false;
        this.busy = false;
      }, ANIM_MS + 360);
    },
    toggleNet() {
      if (this.busy) return;
      if (this.view === "net") this.fold();
      else this.unfold();
    },
    toggleXray() {
      if (this.busy) return;
      this.view = this.view === "xray" ? "solid" : "xray";
    },
    // ---- 畫筆 ----
    sizeInk() {
      const c = this.$refs.ink;
      const st = this.$refs.stage;
      if (!c || !st) return;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      const old = c.width ? ctx.getImageData(0, 0, c.width, c.height) : null;
      c.width = st.clientWidth;
      c.height = st.clientHeight;
      if (old) ctx.putImageData(old, 0, 0);
    },
    inkPoint(e) {
      const r = this.$refs.ink.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    },
    inkDown(e) {
      if (!this.pen) return;
      e.preventDefault();
      const ctx = this.$refs.ink.getContext("2d");
      ctx.strokeStyle = "#e53935";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(...this.inkPoint(e));
      this.drawing = true;
      this.inked = true;
      window.addEventListener("pointermove", this.inkMove);
      window.addEventListener("pointerup", this.inkUp);
    },
    inkMove(e) {
      if (!this.drawing) return;
      const ctx = this.$refs.ink.getContext("2d");
      ctx.lineTo(...this.inkPoint(e));
      ctx.stroke();
    },
    inkUp() {
      this.drawing = false;
      window.removeEventListener("pointermove", this.inkMove);
      window.removeEventListener("pointerup", this.inkUp);
    },
    clearInk() {
      const c = this.$refs.ink;
      c.getContext("2d").clearRect(0, 0, c.width, c.height);
      this.inked = false;
    },
    // ---- 作答 ----
    pickKind(k) {
      if (this.answered) return;
      this.kind = k;
      this.wrong = this.wrong.filter((w) => w !== "kind");
      this.feedback = "";
    },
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
      if (this.answered || !this.active) return;
      const k = this.active;
      const cur = this.values[k];
      let next = cur;
      if (key === "clear") next = "";
      else if (key === "←") next = cur.slice(0, -1);
      else if (/^\d$/.test(key) && cur.length < MAX_LENGTH)
        next = cur === "0" ? key : cur + key;
      this.values = { ...this.values, [k]: next };
      this.wrong = this.wrong.filter((w) => w !== k);
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      const g = this.group;
      const keys = Object.keys(this.values);
      const empty = keys.filter((k) => this.values[k] === "");
      if (this.step === 1 && !this.kind) empty.push("kind");
      if (empty.length) {
        this.wrong = empty;
        this.feedback = "每一格都要填，也要圈出是哪一種立體喔！";
        return;
      }
      const wrong = keys.filter((k) => Number(this.values[k]) !== g[k]);
      if (this.step === 1 && this.kind !== g.kind) wrong.push("kind");
      this.wrong = wrong;
      const isCorrect = wrong.length === 0;
      const v = this.values;
      const [question, typed] =
        this.step === 1
          ? [
              `${g.group}-1 ${g.name}：${g.faces} 個面、${g.squares} 個正方形面、${g.kind}`,
              `${v.faces} 個面、${v.squares} 個正方形面、${this.kind}`,
            ]
          : [
              `${g.group}-2 ${g.name}：${g.edges} 條邊、${g.vertices} 個頂點`,
              `${v.edges} 條邊、${v.vertices} 個頂點`,
            ];
      this.$emit("add-record", [question, typed, isCorrect ? "正確" : "錯誤"]);
      this.closePad();
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.feedback =
        this.step === 1
          ? "紅色的地方不對喔！按「展開」數一數每個面。"
          : "紅色的地方不對喔！按「透視」看看後面的邊，也可以用畫筆做記號。";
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
  gap: 0.35rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.4rem 0.8rem;
}

.tip {
  margin: 0;
  align-self: center;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #5d4037;
  background: #fff59d;
  border-radius: 999px;
  padding: 0.05rem 0.9rem;
}

.main {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 1rem;
}

.viewer {
  flex: 1.1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  background: #ffffff;
  border: 3px solid #90caf9;
  border-radius: 18px;
  padding: 0.5rem;

  &__bar {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  &__stage {
    position: relative;
    flex: 1;
    min-height: 0;
  }
}

.tool {
  border: none;
  border-radius: 12px;
  padding: 0.3rem 0.9rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #01335a;
  background: #b3e5fc;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.12);

  &--on {
    background: #ffca28;
    color: #4e342e;
  }

  &:disabled {
    opacity: 0.6;
  }
}

.svg-box {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;

  :deep(svg) {
    width: 100%;
    height: 100%;
  }
}

.ink {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  touch-action: none;

  &--on {
    pointer-events: auto;
    cursor: crosshair;
  }
}

.side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.8rem;
}

.question {
  margin: 0;
  padding: 1rem 1.2rem;
  background: #ffffff;
  border-radius: 18px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.1);
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #4e342e;
  line-height: 2.4;
}

.box {
  display: inline-block;
  vertical-align: middle;
  min-width: 3.6rem;
  height: 2.8rem;
  margin: 0 0.2rem;
  font-size: 1.7rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 12px;
  line-height: 1;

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

.kinds {
  display: inline-flex;
  gap: 0.5rem;
  vertical-align: middle;
}

.kind {
  border: 3px solid #cfd8dc;
  border-radius: 999px;
  padding: 0 0.8rem;
  font-size: 1.5rem;
  font-weight: $font-bold;
  color: #37474f;
  background: #fafafa;
  line-height: 2.2rem;

  &--on {
    border-color: #ef6c00;
    background: #fff3e0;
    box-shadow: 0 0 0 3px #ffcc80;
  }

  &--wrong {
    border-color: #e53935;
    background: #ffebee;
  }

  &--correct {
    border-color: #43a047;
    background: #e8f5e9;
  }
}

.feedback {
  margin: 0;
  padding: 0.2rem 1rem;
  font-size: 1.15rem;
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
  .question {
    font-size: 1.35rem;
  }

  .box {
    min-width: 3rem;
    height: 2.5rem;
  }

  .kind {
    font-size: 1.25rem;
  }
}
</style>
