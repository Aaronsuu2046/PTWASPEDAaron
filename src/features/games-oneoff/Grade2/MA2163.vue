<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="question" data-question>{{ stepData.text }}</p>

      <div class="scene-wrap">
        <svg
          ref="svg"
          class="scene"
          :viewBox="`0 0 ${W} ${H}`"
          :data-axis="group.axis"
        >
          <!-- 比較區 -->
          <rect
            x="10"
            y="10"
            :width="SPLIT - 20"
            :height="H - 20"
            rx="18"
            class="panel"
            :class="{ 'panel--over': overDrop === 'compare' }"
            data-drop="compare"
          />
          <line
            v-if="group.axis === 'h'"
            x1="20"
            :x2="SPLIT - 20"
            :y1="GROUND"
            :y2="GROUND"
            class="ground"
          />
          <line
            v-else
            :x1="X0"
            :x2="X0"
            y1="24"
            :y2="H - 24"
            class="start-line"
          />

          <g v-for="slot in visibleSlots" :key="slot.key" :data-slot="slot.key">
            <!-- 還沒放的空位 -->
            <rect
              v-if="slot.empty"
              :x="slot.box.x"
              :y="slot.box.y"
              :width="slot.box.w"
              :height="slot.box.h"
              rx="10"
              class="slot-empty"
              data-drop="compare"
            />
            <text
              v-if="slot.empty"
              :x="slot.box.x + slot.box.w / 2"
              :y="slot.box.y + slot.box.h / 2 + 10"
              text-anchor="middle"
              class="slot-q"
              data-drop="compare"
            >
              ?
            </text>
            <g
              v-else
              :class="{
                pick: step === 3 && !answered,
                'pick--chosen': step === 3 && chosen === slot.key,
                'obj--wrong': slot.wrong,
                'obj--ok': slot.ok,
              }"
              :data-obj="slot.key"
              :data-version="slot.version"
              @pointerdown="step === 3 && startDrag($event, slot.key)"
            >
              <rect
                :x="slot.img.x - 4"
                :y="slot.img.y - 4"
                :width="slot.img.w + 8"
                :height="slot.img.h + 8"
                rx="8"
                class="obj-frame"
              />
              <image
                :href="img(slot.key)"
                :x="slot.img.x"
                :y="slot.img.y"
                :width="slot.img.w"
                :height="slot.img.h"
                preserveAspectRatio="none"
              />
            </g>
            <text
              :x="slot.label.x"
              :y="slot.label.y"
              :text-anchor="slot.label.anchor"
              class="name"
              :class="{ 'name--ref': slot.key === group.ref }"
            >
              {{ group.objects[slot.key].name }}
            </text>
          </g>

          <!-- 操作區 -->
          <rect
            :x="SPLIT"
            y="10"
            :width="W - SPLIT - 10"
            :height="H - 20"
            rx="18"
            class="panel panel--ops"
            :class="{ 'panel--over': overDrop === 'answer' }"
            :data-drop="step === 3 ? 'answer' : null"
          />
          <template v-if="step < 3">
            <text
              :x="(SPLIT + W) / 2"
              y="44"
              text-anchor="middle"
              class="ops-title"
            >
              把對的那一個拖到左邊
            </text>
            <g
              v-for="opt in options"
              :key="opt.version"
              class="pick"
              :class="{ 'pick--used': placedVersion === opt.version }"
              :data-option="opt.version"
              @pointerdown="startDrag($event, opt.version)"
            >
              <rect
                :x="opt.img.x - 6"
                :y="opt.img.y - 6"
                :width="opt.img.w + 12"
                :height="opt.img.h + 12"
                rx="10"
                class="opt-frame"
              />
              <image
                :href="img(stepData.target)"
                :x="opt.img.x"
                :y="opt.img.y"
                :width="opt.img.w"
                :height="opt.img.h"
                preserveAspectRatio="none"
              />
              <text
                :x="opt.img.x + opt.img.w / 2"
                :y="opt.img.y + opt.img.h + 30"
                text-anchor="middle"
                class="name"
              >
                {{ group.objects[stepData.target].name }}
              </text>
            </g>
          </template>
          <template v-else>
            <text
              :x="(SPLIT + W) / 2"
              y="44"
              text-anchor="middle"
              class="ops-title"
            >
              從左邊選一個拖到這裡
            </text>
            <rect
              :x="SPLIT + 30"
              y="70"
              :width="W - SPLIT - 70"
              :height="H - 110"
              rx="16"
              class="answer-box"
              :class="{
                'answer-box--wrong': wrongAnswer,
                'answer-box--ok': answered,
              }"
              data-drop="answer"
              data-answer-box
            />
            <template v-if="chosen">
              <image
                :href="img(chosen)"
                v-bind="answerImg"
                preserveAspectRatio="xMidYMid meet"
                data-answer-img
                data-drop="answer"
              />
              <text
                :x="(SPLIT + W) / 2 - 20"
                :y="H - 66"
                text-anchor="middle"
                class="name name--big"
                data-answer-name
              >
                {{ group.objects[chosen].name }}
              </text>
            </template>
            <text
              v-else
              :x="(SPLIT + W) / 2 - 20"
              :y="H / 2"
              text-anchor="middle"
              class="slot-q"
              data-drop="answer"
            >
              答案區
            </text>
          </template>

          <!-- 拖曳中的圖 -->
          <image
            v-if="drag && drag.moved"
            :href="img(drag.objKey)"
            :x="drag.x - drag.w / 2"
            :y="drag.y - drag.h / 2"
            :width="drag.w"
            :height="drag.h"
            preserveAspectRatio="none"
            class="ghost"
          />
        </svg>
      </div>

      <p class="tip">可以拖曳，也可以點一下選擇</p>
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
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets } from "@/lib/get-assets.js";

const W = 1000;
const H = 600;
const SPLIT = 620;
const GROUND = 500;
const X0 = 150;
// 參考物的目標寬（w 組）；h 組的目標高依題組自動算（見 base），小、大版本為 75%、125%
const BASE_W = 200;
const OPS_W = W - SPLIT - 50;
const FACTOR = { s: 0.75, m: 1, l: 1.25 };
const MOVE_PX = 6;
const WORDS = {
  h: { s: "矮", l: "高" },
  w: { s: "短", l: "長" },
};

// 同一局三關共用題組：第 1 關開始時抽新題組，第 2、3 關沿用並保留前面正確的擺放
const session = { group: null, placed: {} };

// 比一比長度－三物比較與拖曳推理（一局 3 關、同一題組）
// 題目 { code, step: 1～3, groups: [{ group, axis: h|w, ref, objects: { key: { name, w, h, size } }, steps }] }
// 第 1、2 關：右邊有指定物件的大、小兩個版本（同一張圖等比縮放），拖到左邊（或點一下）放到參考物旁；送出判定
// 第 3 關：從左邊前兩關放好的兩個物件選一個拖到答案區（或點一下）
// h 組底部對齊、w 組左端對齊；各物件顯示中文名，所有圖用同一比例
export default {
  name: "MA2163",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const step = this.gameData.step;
    const groups = this.gameData.groups;
    if (step === 1 || !session.group) {
      session.group = groups[Math.floor(Math.random() * groups.length)];
      session.placed = {};
    }
    // 直接跳到後面的關卡時，前面的物件以正確版本顯示
    const g = session.group;
    for (let k = 0; k < step - 1; k += 1) {
      const s = g.steps[k];
      if (!session.placed[s.target]) session.placed[s.target] = s.answer;
    }
    return {
      W,
      H,
      SPLIT,
      GROUND,
      X0,
      step,
      placedVersion: null,
      chosen: null,
      drag: null,
      overDrop: null,
      wrong: false,
      wrongAnswer: false,
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "想一想，比較長度。";
    },
    group() {
      return session.group;
    },
    stepData() {
      return this.group.steps[this.step - 1];
    },
    // 參考物的目標大小（同一題組三關固定）：h 組在比較區與操作區都放得下的前提下盡量放大
    base() {
      const g = this.group;
      if (g.axis === "w") return BASE_W;
      const ratio = (k) => g.objects[k].w / g.objects[k].h;
      const order = [g.steps[1].target, g.ref, g.steps[0].target];
      const sum = order.reduce(
        (t, k) => t + ratio(k) * (k === g.ref ? 1 : FACTOR.l),
        0
      );
      let b = Math.min((SPLIT - 70) / sum, (GROUND - 50) / FACTOR.l);
      [g.steps[0].target, g.steps[1].target].forEach((k) => {
        b = Math.min(b, this.optCap(ratio(k)));
      });
      return Math.floor(b);
    },
    // 每個物件目前的版本：參考物 m；前幾關放好的；本關正在放的
    versions() {
      const g = this.group;
      const v = { [g.ref]: "m", ...session.placed };
      if (this.step < 3 && this.placedVersion)
        v[this.stepData.target] = this.placedVersion;
      return v;
    },
    // 左邊比較區的三個位置：h 組 [第 2 關物件, 參考物, 第 1 關物件] 由左到右；w 組由上到下
    slots() {
      const g = this.group;
      const order = [g.steps[1].target, g.ref, g.steps[0].target];
      const ax = g.axis;
      const size = (key, ver) => {
        const o = g.objects[key];
        const main = this.base * FACTOR[ver];
        return ax === "h"
          ? { w: (main * o.w) / o.h, h: main }
          : { w: main, h: (main * o.h) / o.w };
      };
      // 預留的空間：用大版本計算，放大、放小都放得下
      const room = order.map((k) => size(k, k === g.ref ? "m" : "l"));
      const res = [];
      if (ax === "h") {
        const gap = 24;
        const total = room.reduce((s, r) => s + r.w, 0) + gap * 2;
        let x = (SPLIT - total) / 2;
        order.forEach((k, i) => {
          const ver = this.versions[k];
          const cx = x + room[i].w / 2;
          const sz = ver ? size(k, ver) : null;
          res.push({
            key: k,
            empty: !ver,
            version: ver || "",
            box: {
              x,
              y: GROUND - room[i].h,
              w: room[i].w,
              h: room[i].h,
            },
            img: sz && { x: cx - sz.w / 2, y: GROUND - sz.h, w: sz.w, h: sz.h },
            label: { x: cx, y: GROUND + 34, anchor: "middle" },
            wrong: this.wrong && k === this.stepData.target,
            ok: this.answered && k === this.stepData.target,
          });
          x += room[i].w + gap;
        });
      } else {
        const gap = 26;
        const total = room.reduce((s, r) => s + r.h, 0) + gap * 2;
        let y = Math.max(24, (H - total) / 2);
        order.forEach((k, i) => {
          const ver = this.versions[k];
          const sz = ver ? size(k, ver) : null;
          const cy = y + room[i].h / 2;
          res.push({
            key: k,
            empty: !ver,
            version: ver || "",
            box: { x: X0, y, w: room[i].w, h: room[i].h },
            img: sz && { x: X0, y: cy - sz.h / 2, w: sz.w, h: sz.h },
            label: { x: X0 - 14, y: cy + 10, anchor: "end" },
            wrong: this.wrong && k === this.stepData.target,
            ok: this.answered && k === this.stepData.target,
          });
          y += room[i].h + gap;
        });
      }
      return res;
    },
    // 第 1 關還不出現第 2 關的物件（位置保留，避免換關時跳動）
    visibleSlots() {
      const later = this.group.steps.slice(this.step, 2).map((s) => s.target);
      return this.slots.filter((s) => !later.includes(s.key));
    },
    // 右邊的兩個版本（同一比例）：並排放得下就底部對齊並排，否則上下兩排
    options() {
      if (this.step >= 3) return [];
      const g = this.group;
      const key = this.stepData.target;
      const o = g.objects[key];
      const ax = g.axis;
      const mid = (SPLIT + W) / 2;
      const dims = ["l", "s"].map((ver) => {
        const main = this.base * FACTOR[ver];
        return ax === "h"
          ? { ver, w: (main * o.w) / o.h, h: main }
          : { ver, w: main, h: (main * o.h) / o.w };
      });
      if (ax === "h" && this.sideBySide(o.w / o.h)) {
        const gap = 30;
        let x = mid - (dims[0].w + dims[1].w + gap) / 2;
        return dims.map((d) => {
          const res = {
            version: d.ver,
            img: { x, y: 530 - d.h, w: d.w, h: d.h },
          };
          x += d.w + gap;
          return res;
        });
      }
      const baselines = [270, 530];
      return dims.map((d, i) => ({
        version: d.ver,
        img: { x: mid - d.w / 2, y: baselines[i] - d.h, w: d.w, h: d.h },
      }));
    },
    answerImg() {
      const boxW = W - SPLIT - 110;
      const boxH = H - 200;
      return {
        x: SPLIT + 50,
        y: 90,
        width: boxW,
        height: boxH,
      };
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
    img(key) {
      return getGameAssets("MA2163", `${key}.png`);
    },
    // 操作區兩個版本並排時（底部對齊）的目標高上限
    sideCap(r) {
      return Math.min(
        (OPS_W - 30) / (r * (FACTOR.l + FACTOR.s)),
        440 / FACTOR.l
      );
    },
    sideBySide(r) {
      return this.base <= this.sideCap(r);
    },
    // 這個物件的兩個版本在操作區放得下時，h 組目標高的上限（並排或上下兩排取較大者）
    optCap(r) {
      const stacked = Math.min(200 / FACTOR.l, (OPS_W - 10) / (r * FACTOR.l));
      return Math.max(this.sideCap(r), stacked);
    },
    toSvg(e) {
      const svg = this.$refs.svg;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse());
    },
    // 依位置判斷放在哪一區：左邊是比較區、右邊是操作區（第 3 關的答案區）
    dropAt(e) {
      const p = this.toSvg(e);
      if (p.y < 0 || p.y > H || p.x < 0 || p.x > W) return null;
      if (p.x < SPLIT) return "compare";
      return this.step === 3 ? "answer" : null;
    },
    // what：第 1、2 關是版本 l／s，第 3 關是物件 key
    startDrag(e, what) {
      if (this.answered) return;
      e.preventDefault();
      const p = this.toSvg(e);
      const objKey = this.step < 3 ? this.stepData.target : what;
      const src = e.currentTarget.querySelector("image");
      const w = Number(src.getAttribute("width"));
      const h = Number(src.getAttribute("height"));
      const scale = this.step < 3 ? 1 : Math.min(1, 160 / Math.max(w, h));
      this.drag = {
        what,
        objKey,
        sx: e.clientX,
        sy: e.clientY,
        x: p.x,
        y: p.y,
        w: w * scale,
        h: h * scale,
        moved: false,
      };
      window.addEventListener("pointermove", this.onDrag);
      window.addEventListener("pointerup", this.endDrag);
      window.addEventListener("pointercancel", this.cancelDrag);
    },
    onDrag(e) {
      if (!this.drag) return;
      const p = this.toSvg(e);
      const moved =
        this.drag.moved ||
        Math.hypot(e.clientX - this.drag.sx, e.clientY - this.drag.sy) >
          MOVE_PX;
      this.drag = { ...this.drag, x: p.x, y: p.y, moved };
      this.overDrop = moved ? this.dropAt(e) : null;
    },
    endDrag(e) {
      if (!this.drag) return;
      const { what, moved } = this.drag;
      const drop = moved ? this.dropAt(e) : null;
      this.cancelDrag();
      const want = this.step < 3 ? "compare" : "answer";
      if (!moved || drop === want) this.choose(what);
    },
    cancelDrag() {
      this.drag = null;
      this.overDrop = null;
      this.stopListen();
    },
    stopListen() {
      window.removeEventListener("pointermove", this.onDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.cancelDrag);
    },
    choose(what) {
      if (this.answered) return;
      if (this.step < 3) this.placedVersion = what;
      else this.chosen = what;
      this.wrong = false;
      this.wrongAnswer = false;
      this.feedback = "";
    },
    verName(key, ver) {
      return `${this.group.objects[key].name}（${WORDS[this.group.axis][ver]}）`;
    },
    checkAnswer() {
      if (this.answered) return;
      const s = this.stepData;
      const g = this.group;
      if (this.step < 3 && !this.placedVersion) {
        this.feedback = "先把一個拖到左邊喔！";
        return;
      }
      if (this.step === 3 && !this.chosen) {
        this.feedback = "先選一個放到答案區喔！";
        return;
      }
      const isCorrect =
        this.step < 3
          ? this.placedVersion === s.answer
          : this.chosen === s.answer;
      const [right, typed] =
        this.step < 3
          ? [
              this.verName(s.target, s.answer),
              this.verName(s.target, this.placedVersion),
            ]
          : [g.objects[s.answer].name, g.objects[this.chosen].name];
      this.$emit("add-record", [
        `${s.code} ${s.text}（正解：${right}）`,
        typed,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        if (this.step < 3) session.placed[s.target] = s.answer;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      if (this.step < 3) this.wrong = true;
      else this.wrongAnswer = true;
      const ref = g.objects[g.ref].name;
      this.feedback =
        this.step < 3
          ? `再看一次題目，和${ref}比一比，換另一個試試看。`
          : "看看左邊的圖，再比一比。";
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
  gap: 0.3rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.4rem 0.8rem;
}

.question {
  margin: 0;
  text-align: center;
  font-size: 1.7rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.scene-wrap {
  flex: 1;
  min-height: 0;
}

.scene {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  user-select: none;
}

.panel {
  fill: #ffffff;
  stroke: #ffcc80;
  stroke-width: 3;

  &--ops {
    fill: #fff8e1;
  }

  &--over {
    stroke: #29b6f6;
    stroke-width: 6;
  }
}

.ground {
  stroke: #8d6e63;
  stroke-width: 4;
}

.start-line {
  stroke: #e53935;
  stroke-width: 3;
  stroke-dasharray: 8 6;
}

.slot-empty {
  fill: #e3f2fd;
  stroke: #64b5f6;
  stroke-width: 3;
  stroke-dasharray: 10 6;
}

.slot-q {
  font-size: 34px;
  font-weight: 800;
  fill: #64b5f6;
}

.name {
  font-size: 26px;
  font-weight: 800;
  fill: #4e342e;

  &--ref {
    fill: #bf360c;
  }

  &--big {
    font-size: 34px;
  }
}

.ops-title {
  font-size: 24px;
  font-weight: 700;
  fill: #6d4c41;
}

.obj-frame {
  fill: transparent;
  stroke: transparent;
  stroke-width: 4;
}

.obj--wrong .obj-frame {
  stroke: #e53935;
  fill: rgba(229, 57, 53, 0.1);
}

.obj--ok .obj-frame {
  stroke: #43a047;
}

.opt-frame {
  fill: #ffffff;
  stroke: #ffb74d;
  stroke-width: 3;
}

.pick {
  cursor: grab;

  &--used {
    opacity: 0.4;
  }

  &--chosen .obj-frame {
    stroke: #29b6f6;
  }
}

.answer-box {
  fill: #ffffff;
  stroke: #ab47bc;
  stroke-width: 4;
  stroke-dasharray: 12 6;

  &--wrong {
    stroke: #e53935;
    stroke-dasharray: none;
    fill: #ffebee;
  }

  &--ok {
    stroke: #43a047;
    stroke-dasharray: none;
    fill: #e8f5e9;
  }
}

.ghost {
  pointer-events: none;
  opacity: 0.85;
}

.tip {
  margin: 0;
  text-align: center;
  font-size: 1rem;
  font-weight: $font-bold;
  color: #8d6e63;
}

.feedback {
  margin: 0;
  align-self: center;
  padding: 0.15rem 1rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #c62828;
  background-color: #fff8e1;
  border-radius: 12px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }
}
</style>
