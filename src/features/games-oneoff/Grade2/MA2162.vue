<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="top">
        <span v-if="gameData.question" class="question" data-question>{{
          gameData.question
        }}</span>
        <span class="tip" data-hint>💡 {{ hintText }}</span>
      </p>

      <div class="scene-wrap" data-pad-avoid>
        <!-- 第 1、2 關：小樹、竹掃把與 10 公分方塊（同一比例，10 塊＝小樹高） -->
        <svg
          v-if="isStack"
          ref="svg"
          class="scene"
          :viewBox="`0 0 ${S.W} ${S.H}`"
          data-scene="stack"
        >
          <line
            :x1="0"
            :x2="S.W"
            :y1="S.GROUND"
            :y2="S.GROUND"
            class="ground"
          />

          <!-- 方塊來源：點一下或拖到中間的框就疊一塊 -->
          <g
            class="source"
            data-cube-source
            @pointerdown="startCubeDrag($event, 'source')"
          >
            <rect
              :x="S.SRC_X - 24"
              :y="S.GROUND - 120"
              width="200"
              height="116"
              rx="14"
              class="hit"
            />
            <image
              :href="img('cube')"
              :x="S.SRC_X"
              :y="S.GROUND - S.K * 10"
              :width="S.K * 10"
              :height="S.K * 10"
            />
            <g class="dim">
              <line
                :x1="S.SRC_X + S.K * 10 + 10"
                :x2="S.SRC_X + S.K * 10 + 10"
                :y1="S.GROUND - S.K * 10"
                :y2="S.GROUND"
              />
              <line
                v-for="y in [S.GROUND - S.K * 10, S.GROUND]"
                :key="y"
                :x1="S.SRC_X + S.K * 10 + 4"
                :x2="S.SRC_X + S.K * 10 + 16"
                :y1="y"
                :y2="y"
              />
            </g>
            <text
              :x="S.SRC_X + S.K * 10 + 22"
              :y="S.GROUND - S.K * 5 + 9"
              class="label label--small"
            >
              10公分
            </text>
            <text
              :x="S.SRC_X + S.K * 5"
              :y="S.GROUND - S.K * 10 - 40"
              text-anchor="start"
              class="label label--hint"
            >
              👆 拿方塊
            </text>
          </g>

          <!-- 小樹與 1 公尺標示 -->
          <image
            :href="img('tree')"
            :x="S.TREE_X"
            :y="S.GROUND - S.K * 100"
            :width="(S.K * 100 * 289) / 309"
            :height="S.K * 100"
          />
          <g class="dim">
            <line
              :x1="S.TREE_X - 10"
              :x2="S.TREE_X - 10"
              :y1="S.GROUND - S.K * 100"
              :y2="S.GROUND"
            />
            <line
              v-for="y in [S.GROUND - S.K * 100, S.GROUND]"
              :key="y"
              :x1="S.TREE_X - 16"
              :x2="S.TREE_X - 4"
              :y1="y"
              :y2="y"
            />
          </g>
          <text
            :x="S.TREE_X - 18"
            :y="S.GROUND - S.K * 50"
            text-anchor="end"
            class="label"
          >
            1公尺
          </text>

          <!-- 疊方塊的框 -->
          <rect
            :x="S.STACK_X - 26"
            :y="S.GROUND - S.K * 170"
            :width="S.K * 10 + 52"
            :height="S.K * 170"
            rx="10"
            class="stack-zone"
            :class="{ 'stack-zone--over': overStack }"
            data-stack-zone
          />
          <image
            v-for="i in cubes"
            :key="i"
            :href="img('cube')"
            :x="S.STACK_X"
            :y="S.GROUND - S.K * 10 * i"
            :width="S.K * 10"
            :height="S.K * 10"
            :class="{ 'cube--top': i === cubes }"
            :data-cube="i"
            @pointerdown="i === cubes && startCubeDrag($event, 'stack')"
          />
          <text
            :x="S.STACK_X + S.K * 5"
            :y="S.GROUND + 34"
            text-anchor="middle"
            class="label label--small"
            data-cube-count
          >
            {{ cubes }} 塊
          </text>

          <!-- 竹掃把與題目高度 -->
          <image
            :href="img('broom')"
            :x="S.BROOM_X"
            :y="S.GROUND - S.K * gameData.height"
            :width="broomW"
            :height="S.K * gameData.height"
          />
          <g class="dim">
            <line
              :x1="S.BROOM_X + broomW + 10"
              :x2="S.BROOM_X + broomW + 10"
              :y1="S.GROUND - S.K * gameData.height"
              :y2="S.GROUND"
            />
            <line
              v-for="y in [S.GROUND - S.K * gameData.height, S.GROUND]"
              :key="y"
              :x1="S.BROOM_X + broomW + 4"
              :x2="S.BROOM_X + broomW + 16"
              :y1="y"
              :y2="y"
            />
          </g>
          <text
            :x="S.BROOM_X + broomW / 2"
            :y="S.GROUND - S.K * gameData.height - 14"
            text-anchor="middle"
            class="label"
            data-broom-label
          >
            {{ gameData.label }}
          </text>

          <!-- 拖曳中的方塊 -->
          <image
            v-if="cubeDrag && cubeDrag.moved"
            :href="img('cube')"
            :x="cubeDrag.x - S.K * 5"
            :y="cubeDrag.y - S.K * 5"
            :width="S.K * 10"
            :height="S.K * 10"
            class="ghost"
          />
        </svg>

        <!-- 第 3～5 關：實物、捲尺與可拖曳的粉紅放大框 -->
        <svg
          v-else
          ref="svg"
          class="scene"
          :viewBox="`0 0 ${T.W} ${T.H}`"
          data-scene="tape"
        >
          <image
            :href="img(gameData.item)"
            :x="T.X0"
            :y="T.OBJ_BOTTOM - objH"
            :width="gameData.length * T.K"
            :height="objH"
            preserveAspectRatio="none"
            data-object
          />
          <!-- 左端對齊 0、右端紅虛線指到尺上 -->
          <line
            :x1="T.X0"
            :x2="T.X0"
            :y1="T.OBJ_BOTTOM - objH"
            :y2="T.BLADE_Y"
            class="zero-line"
          />
          <line
            :x1="xOf(gameData.length)"
            :x2="xOf(gameData.length)"
            :y1="T.OBJ_BOTTOM - objH"
            :y2="T.BLADE_Y + T.BLADE_H"
            class="red-dash"
            data-red-line
          />

          <!-- 捲尺外殼與尺帶 -->
          <image
            :href="img('tape')"
            :x="T.X0 - 108"
            :y="T.BLADE_Y - 34"
            width="112"
            :height="(112 * 235) / 297"
          />
          <rect
            :x="T.X0"
            :y="T.BLADE_Y"
            :width="T.MAX * T.K + 6"
            :height="T.BLADE_H"
            class="blade"
            data-blade
            @pointerdown="jumpFrame"
          />
          <line
            v-for="c in T.MAX + 1"
            :key="`t${c}`"
            :x1="xOf(c - 1)"
            :x2="xOf(c - 1)"
            :y1="T.BLADE_Y"
            :y2="T.BLADE_Y + tickLen(c - 1, 5, 9, 15)"
            class="tick"
            :class="{ 'tick--bold': (c - 1) % 10 === 0 }"
          />
          <text
            v-for="c in T.MAX / 10 + 1"
            :key="`n${c}`"
            :x="xOf((c - 1) * 10)"
            :y="T.BLADE_Y + T.BLADE_H - 4"
            text-anchor="middle"
            class="tick-num"
          >
            {{ (c - 1) * 10 }}
          </text>

          <!-- 放大框（只能在尺帶內水平移動） -->
          <rect
            :x="xOf(frame)"
            :y="T.BLADE_Y - 8"
            :width="T.WIN * T.K"
            :height="T.BLADE_H + 16"
            rx="4"
            class="frame"
            data-frame
            :data-frame-start="frame"
            @pointerdown="startFrameDrag"
          />
          <polyline
            :points="`${xOf(frame)},${T.BLADE_Y + T.BLADE_H + 8} ${T.MAG_X},${T.MAG_Y} `"
            class="zoom-link"
          />
          <polyline
            :points="`${xOf(frame + T.WIN)},${T.BLADE_Y + T.BLADE_H + 8} ${T.MAG_X + T.MAG_W},${T.MAG_Y}`"
            class="zoom-link"
          />

          <!-- 放大區：粉紅框內的 WIN 公分 -->
          <g data-magnifier>
            <rect
              :x="T.MAG_X"
              :y="T.MAG_Y"
              :width="T.MAG_W"
              :height="T.MAG_H"
              rx="12"
              class="mag"
            />
            <g
              v-for="c in magTicks"
              :key="`m${c}`"
              :data-mag-tick="c"
              :data-mag-num="c % 10 === 0 ? c : null"
            >
              <line
                :x1="magX(c)"
                :x2="magX(c)"
                :y1="T.MAG_Y"
                :y2="T.MAG_Y + tickLen(c, 22, 34, 50)"
                class="mag-tick"
                :class="{ 'mag-tick--bold': c % 10 === 0 }"
              />
              <text
                v-if="c % 10 === 0"
                :x="magX(c)"
                :y="T.MAG_Y + 82"
                text-anchor="middle"
                class="mag-num"
              >
                {{ c }}
              </text>
            </g>
            <line
              v-if="
                gameData.length >= frame && gameData.length <= frame + T.WIN
              "
              :x1="magX(gameData.length)"
              :x2="magX(gameData.length)"
              :y1="T.MAG_Y"
              :y2="T.MAG_Y + T.MAG_H"
              class="red-dash red-dash--big"
              data-mag-red
            />
          </g>
        </svg>
      </div>

      <div class="answer-row">
        <p class="equation" data-equation>
          <template v-for="(part, i) in gameData.parts" :key="i">
            <button
              v-if="'blank' in part"
              type="button"
              class="box"
              :class="{
                'box--active': active === blankOf[i] && !answered,
                'box--wrong': wrong.includes(blankOf[i]),
                'box--correct': answered,
              }"
              :data-key="`b${blankOf[i]}`"
              data-pad-field
              @click="activate($event, blankOf[i])"
            >
              {{ values[blankOf[i]] }}
            </button>
            <span v-else>{{ part.text }}</span>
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

// 第 1、2 關的場景（SVG 單位）：K 單位＝1 公分，10 塊方塊＝小樹 100 公分
const S = {
  W: 1000,
  H: 580,
  K: 3,
  GROUND: 540,
  SRC_X: 40,
  TREE_X: 250,
  STACK_X: 590,
  BROOM_X: 680,
  MAX_CUBES: 16,
};
// 第 3～5 關：K 單位＝1 公分，尺帶 0～MAX 公分；放大框寬 WIN 公分
const T = {
  W: 700,
  H: 600,
  K: 3.2,
  X0: 120,
  MAX: 160,
  OBJ_BOTTOM: 360,
  BLADE_Y: 384,
  BLADE_H: 34,
  WIN: 12,
  MAG_X: 20,
  MAG_Y: 470,
  MAG_W: 660,
  MAG_H: 110,
};
const RATIO = {
  aquarium: 221 / 305,
  cabinet: 181 / 333,
  tv: 219 / 309,
};
const MOVE_PX = 6;
const MAX_LENGTH = 3;

// 公尺和公分的換算－堆疊方塊與放大捲尺
// 題目 parts: [{ text } | { blank: 正解 }]（括號是學生填答，其餘固定顯示）
// stack 模式 { height, label }：小樹 1 公尺、竹掃把 height 公分、10 公分方塊可重複拖出（或點一下）由下往上疊，
//   點最上面那塊或把它拖出框就拿走；方塊只是輔助，不計分
// tape 模式 { item, question, length, frameAtAnswer }：實物左端對齊 0、右端紅虛線；粉紅放大框可在尺帶內水平拖曳
//   （點尺帶也會把框移過去），下方放大區即時畫出框內 WIN 公分的細刻度、每 10 公分粗刻度與數字
export default {
  name: "MA2162",
  components: { FieldPad },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const { length, frameAtAnswer, parts } = this.gameData;
    const startFrame = frameAtAnswer ? Math.round(length - T.WIN / 2) : 1;
    return {
      S,
      T,
      cubes: 0,
      cubeDrag: null,
      overStack: false,
      frame: Math.max(0, Math.min(T.MAX - T.WIN, startFrame)),
      frameDrag: null,
      values: parts.filter((p) => "blank" in p).map(() => ""),
      active: null,
      activeEl: null,
      wrong: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "移動物件，並完成公尺和公分的換算。";
    },
    hintText() {
      return this.gameConfig?.Hint || "1公尺=100公分";
    },
    isStack() {
      return this.gameData.mode === "stack";
    },
    broomW() {
      return (S.K * this.gameData.height * 139) / 339;
    },
    objH() {
      const r = RATIO[this.gameData.item] || 0.7;
      return this.gameData.length * T.K * r;
    },
    magTicks() {
      const from = Math.ceil(this.frame);
      const res = [];
      for (let c = from; c <= this.frame + T.WIN; c += 1) res.push(c);
      return res;
    },
    blankOf() {
      const map = {};
      let k = 0;
      this.gameData.parts.forEach((p, i) => {
        if ("blank" in p) {
          map[i] = k;
          k += 1;
        }
      });
      return map;
    },
    answers() {
      return this.gameData.parts
        .filter((p) => "blank" in p)
        .map((p) => p.blank);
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
    img(name) {
      return getGameAssets("MA2162", `${name}.png`);
    },
    xOf(cm) {
      return T.X0 + cm * T.K;
    },
    magX(cm) {
      return T.MAG_X + ((cm - this.frame) / T.WIN) * T.MAG_W;
    },
    tickLen(c, small, mid, big) {
      if (c % 10 === 0) return big;
      if (c % 5 === 0) return mid;
      return small;
    },
    toSvg(e) {
      const svg = this.$refs.svg;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse());
    },
    // ---- 方塊 ----
    inStack(p) {
      return (
        p.x >= S.STACK_X - 26 &&
        p.x <= S.STACK_X + S.K * 10 + 26 &&
        p.y >= S.GROUND - S.K * 170 &&
        p.y <= S.GROUND + 10
      );
    },
    startCubeDrag(e, from) {
      if (this.answered) return;
      e.preventDefault();
      const p = this.toSvg(e);
      this.cubeDrag = { from, sx: e.clientX, sy: e.clientY, x: p.x, y: p.y };
      this.listen(this.onCubeMove, this.endCubeDrag);
    },
    onCubeMove(e) {
      if (!this.cubeDrag) return;
      const p = this.toSvg(e);
      const moved =
        this.cubeDrag.moved ||
        Math.hypot(e.clientX - this.cubeDrag.sx, e.clientY - this.cubeDrag.sy) >
          MOVE_PX;
      this.cubeDrag = { ...this.cubeDrag, x: p.x, y: p.y, moved };
      this.overStack = moved && this.inStack(p);
    },
    endCubeDrag(e) {
      if (!this.cubeDrag) return;
      const { from, moved } = this.cubeDrag;
      const drop = this.inStack(this.toSvg(e));
      this.cubeDrag = null;
      this.overStack = false;
      this.stopListen();
      if (from === "source" && (!moved || drop)) this.addCube();
      // 最上面的方塊：點一下或拖出框就拿走
      if (from === "stack" && (!moved || !drop)) this.cubes -= 1;
    },
    addCube() {
      if (this.cubes >= S.MAX_CUBES) {
        this.feedback = "方塊已經疊得比竹掃把還高了喔！";
        return;
      }
      this.cubes += 1;
    },
    // ---- 放大框 ----
    setFrame(cm) {
      this.frame = Math.max(0, Math.min(T.MAX - T.WIN, Math.round(cm)));
    },
    startFrameDrag(e) {
      if (this.answered) return;
      e.preventDefault();
      e.stopPropagation();
      const p = this.toSvg(e);
      this.frameDrag = { offset: (p.x - this.xOf(this.frame)) / T.K };
      this.listen(this.onFrameMove, this.endFrameDrag);
    },
    onFrameMove(e) {
      if (!this.frameDrag) return;
      const p = this.toSvg(e);
      this.setFrame((p.x - T.X0) / T.K - this.frameDrag.offset);
    },
    endFrameDrag() {
      this.frameDrag = null;
      this.stopListen();
    },
    jumpFrame(e) {
      if (this.answered) return;
      const p = this.toSvg(e);
      this.setFrame((p.x - T.X0) / T.K - T.WIN / 2);
      this.startFrameDrag(e);
    },
    listen(move, up) {
      this.moveFn = move;
      this.upFn = up;
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    stopListen() {
      if (!this.moveFn) return;
      window.removeEventListener("pointermove", this.moveFn);
      window.removeEventListener("pointerup", this.upFn);
      window.removeEventListener("pointercancel", this.upFn);
      this.moveFn = null;
    },
    // ---- 作答 ----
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
      const cur = this.values[k];
      let next = cur;
      if (key === "clear") next = "";
      else if (key === "←") next = cur.slice(0, -1);
      else if (/^\d$/.test(key) && cur.length < MAX_LENGTH)
        next = cur === "0" ? key : cur + key;
      const values = [...this.values];
      values[k] = next;
      this.values = values;
      this.wrong = this.wrong.filter((w) => w !== k);
      this.feedback = "";
    },
    eqText(fill) {
      let k = 0;
      return this.gameData.parts
        .map((p) => {
          if (!("blank" in p)) return p.text;
          const v = fill[k];
          k += 1;
          return `(${v === "" ? " " : v})`;
        })
        .join("");
    },
    checkAnswer() {
      if (this.answered) return;
      const empty = this.values
        .map((v, k) => (v === "" ? k : -1))
        .filter((k) => k >= 0);
      if (empty.length) {
        this.wrong = empty;
        this.feedback = "括號都要填喔！";
        return;
      }
      this.wrong = this.values
        .map((v, k) => (Number(v) !== this.answers[k] ? k : -1))
        .filter((k) => k >= 0);
      const isCorrect = this.wrong.length === 0;
      this.$emit("add-record", [
        `${this.gameData.code} ${this.eqText(this.answers.map(String))}`,
        this.eqText(this.values),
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
      this.feedback = this.isStack
        ? "紅色的格子不對喔！1 公尺是 100 公分，可以疊方塊數數看。"
        : "紅色的格子不對喔！拖動粉紅框，看清楚紅線對到幾公分。";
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

.top {
  margin: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.question {
  font-size: 1.5rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.tip {
  background: #fff59d;
  color: #5d4037;
  font-size: 1.15rem;
  font-weight: $font-bold;
  border-radius: 999px;
  padding: 0.05rem 0.9rem;
}

.scene-wrap {
  flex: 1;
  min-height: 0;
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.08);
}

.scene {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  user-select: none;
}

.ground {
  stroke: #8d6e63;
  stroke-width: 4;
}

.hit {
  fill: #fff8e1;
  stroke: #ffb74d;
  stroke-width: 3;
  stroke-dasharray: 8 5;
}

.source {
  cursor: grab;
}

.dim line {
  stroke: #455a64;
  stroke-width: 3;
}

.label {
  font-size: 30px;
  font-weight: 800;
  fill: #bf360c;

  &--small {
    font-size: 24px;
    fill: #37474f;
  }

  &--hint {
    font-size: 26px;
    fill: #0277bd;
  }
}

.stack-zone {
  fill: #e3f2fd;
  stroke: #64b5f6;
  stroke-width: 3;
  stroke-dasharray: 10 6;

  &--over {
    fill: #fff9c4;
    stroke: #f9a825;
  }
}

.cube--top {
  cursor: pointer;
}

.ghost {
  pointer-events: none;
  opacity: 0.85;
}

.zero-line {
  stroke: #90a4ae;
  stroke-width: 2;
  stroke-dasharray: 4 4;
}

.red-dash {
  stroke: #e53935;
  stroke-width: 2.5;
  stroke-dasharray: 7 5;
  pointer-events: none;

  &--big {
    stroke-width: 4;
  }
}

.blade {
  fill: #fff176;
  stroke: #f9a825;
  stroke-width: 2;
  cursor: pointer;
}

.tick {
  stroke: #37474f;
  stroke-width: 0.8;
  pointer-events: none;

  &--bold {
    stroke-width: 1.8;
  }
}

.tick-num {
  font-size: 11px;
  font-weight: 700;
  fill: #263238;
  pointer-events: none;
}

.frame {
  fill: rgba(236, 64, 122, 0.15);
  stroke: #ec407a;
  stroke-width: 3;
  cursor: ew-resize;
}

.zoom-link {
  fill: none;
  stroke: #f48fb1;
  stroke-width: 2;
  stroke-dasharray: 4 3;
  pointer-events: none;
}

.mag {
  fill: #fffde7;
  stroke: #ec407a;
  stroke-width: 4;
}

.mag-tick {
  stroke: #37474f;
  stroke-width: 2;

  &--bold {
    stroke-width: 5;
  }
}

.mag-num {
  font-size: 30px;
  font-weight: 800;
  fill: #263238;
}

.answer-row {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.equation {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 1.8rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background: #ffffff;
  border-radius: 14px;
  padding: 0.25rem 0.9rem;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.08);
}

.box {
  min-width: 4.2rem;
  height: 3rem;
  margin: 0 0.15rem;
  font-size: 1.8rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 999px;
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
  padding: 0.15rem 1rem;
  font-size: 1.1rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 12px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }
}

@media (max-width: 1100px) {
  .equation,
  .box {
    font-size: 1.5rem;
  }

  .box {
    min-width: 3.6rem;
    height: 2.7rem;
  }
}
</style>
