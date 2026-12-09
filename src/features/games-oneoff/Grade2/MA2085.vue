<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>
      <p class="question" data-question>{{ questionText }}</p>

      <div class="play">
        <div class="stage">
          <svg
            ref="svg"
            class="scene"
            viewBox="0 0 900 490"
            @pointermove="onDrag"
            @pointerup="endDrag"
            @pointercancel="cancelDrag"
          >
            <!-- 地面與兩個放物品的桌墊 -->
            <rect
              x="10"
              y="472"
              width="880"
              height="10"
              rx="5"
              fill="#d7ccc8"
            />
            <rect
              v-for="(hx, k) in HOME_X"
              :key="`mat-${k}`"
              :x="hx - 80"
              y="464"
              width="160"
              height="12"
              rx="6"
              :fill="dropTarget === 'home' ? '#ffcc80' : '#bcaaa4'"
            />

            <BalanceScale
              :x="SCALE_X"
              :y="SCALE_Y"
              :tilt="tilt"
              :highlight="
                dropTarget === 'L' || dropTarget === 'R' ? dropTarget : null
              "
            >
              <template v-for="side in ['L', 'R']" #[side] :key="side">
                <g
                  v-for="slot in panSlots(side)"
                  :key="slot.id"
                  class="item"
                  :class="{ 'item--lifted': isDragging(slot.id) }"
                  :data-item="slot.id"
                  :data-at="side"
                  @pointerdown="startDrag($event, slot.id)"
                  @click="tapItem(slot.id)"
                >
                  <rect
                    :x="slot.x - slot.boxW / 2"
                    :y="-slot.h"
                    :width="slot.boxW"
                    :height="slot.h"
                    fill="transparent"
                  />
                  <WeighItem :kind="slot.id" :x="slot.x" :scale="slot.scale" />
                </g>
              </template>
            </BalanceScale>

            <!-- 還沒放上秤的物品 -->
            <g
              v-for="slot in homeSlots"
              :key="slot.id"
              class="item item--ready"
              :class="{ 'item--lifted': isDragging(slot.id) }"
              :data-item="slot.id"
              data-at="home"
              @pointerdown="startDrag($event, slot.id)"
              @click="tapItem(slot.id)"
            >
              <rect
                :x="slot.x - 80"
                :y="466 - slot.h"
                width="160"
                :height="slot.h"
                fill="transparent"
              />
              <WeighItem
                :kind="slot.id"
                :x="slot.x"
                :y="466"
                :scale="slot.scale"
              />
            </g>

            <!-- 拖曳中的物品 -->
            <g v-if="drag && drag.moved" class="item item--dragging">
              <WeighItem
                :kind="drag.id"
                :x="drag.x"
                :y="drag.y"
                :scale="drag.scale"
              />
            </g>
          </svg>
        </div>

        <!-- 選項：右側兩個物品的圖 -->
        <div class="options">
          <button
            v-for="it in options"
            :key="it.id"
            type="button"
            class="option"
            :class="{
              'option--picked': picked === it.id,
              'option--wrong': wrongPick === it.id,
              'option--right': answered && it.id === gameData.answer,
            }"
            :data-option="it.id"
            :disabled="answered"
            @click="pick(it.id)"
          >
            <svg class="option__pic" viewBox="-85 -178 170 182">
              <WeighItem :kind="it.id" :scale="it.scale" />
            </svg>
            <span class="option__name">{{ it.name }}</span>
          </button>
        </div>
      </div>

      <p
        class="feedback"
        :class="{
          'feedback--ok': answered,
          'feedback--hidden': !feedback,
        }"
      >
        {{ feedback || "-" }}
      </p>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import BalanceScale, { ARM } from "./components/BalanceScale.vue";
import WeighItem from "./components/WeighItem.vue";
import { weighItem, fitScale } from "./lib/weighItems.js";

const SCALE_X = 450;
const SCALE_Y = 262;
const HOME_X = [92, 808];
const DRAG_THRESHOLD = 8;
const ASK = { heavy: "哪一個比較重？", light: "哪一個比較輕？" };

// 秤一秤，比一比－比較兩件物品
// 題目 { code, ask: "heavy"｜"light", items: [{ id, weight }, { id, weight }], answer }
// 把物品拖到（或點一下放到）雙盤天平上，可以移回桌上或換到另一個盤子；同一盤兩件就合計重量。
// 秤只是輔助，送出時只判右邊選的物品
export default {
  name: "MA2085",
  components: { BalanceScale, WeighItem },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      SCALE_X,
      SCALE_Y,
      HOME_X,
      // 每個物品在哪裡：{ id: "home"｜"L"｜"R" }
      place: {},
      // 物品在桌上的左右位置（每題隨機）
      homeOrder: [],
      // 放上秤盤的先後
      order: [],
      drag: null,
      dropTarget: null,
      suppressClick: false,
      picked: null,
      wrongPick: null,
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "拖動物品到秤子上，比比重量。";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    questionText() {
      return ASK[this.gameData.ask] || ASK.heavy;
    },
    weights() {
      return Object.fromEntries(
        this.gameData.items.map((it) => [it.id, it.weight])
      );
    },
    tilt() {
      const sum = (side) =>
        this.order
          .filter((id) => this.place[id] === side)
          .reduce((s, id) => s + this.weights[id], 0);
      return Math.sign(sum("R") - sum("L"));
    },
    homeSlots() {
      return this.homeOrder
        .map((id, k) => ({ id, k }))
        .filter(({ id }) => this.place[id] === "home")
        .map(({ id, k }) => {
          const scale = fitScale(id, 150, 175);
          return { id, x: HOME_X[k], scale, h: weighItem(id).h * scale };
        });
    },
    options() {
      return this.gameData.items.map(({ id }) => ({
        id,
        name: weighItem(id).name,
        scale: fitScale(id, 160, 172),
      }));
    },
  },
  watch: {
    gameData: {
      handler() {
        this.reset();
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
    reset() {
      const ids = this.gameData.items.map((it) => it.id);
      this.place = Object.fromEntries(ids.map((id) => [id, "home"]));
      this.homeOrder = Math.random() < 0.5 ? ids : [...ids].reverse();
      this.order = [];
      this.drag = null;
      this.dropTarget = null;
      this.picked = null;
      this.wrongPick = null;
      this.answered = false;
      this.feedback = "";
    },
    panSlots(side) {
      const ids = this.order.filter((id) => this.place[id] === side);
      const boxW = ids.length > 1 ? 94 : 180;
      return ids.map((id, k) => {
        const scale = fitScale(id, boxW, 150);
        return {
          id,
          x: ids.length > 1 ? (k === 0 ? -48 : 48) : 0,
          boxW,
          scale,
          h: weighItem(id).h * scale,
        };
      });
    },
    isDragging(id) {
      return this.drag?.id === id && this.drag.moved;
    },
    moveTo(id, where) {
      if (this.place[id] === where) return;
      this.order = this.order.filter((x) => x !== id);
      if (where !== "home") this.order.push(id);
      this.place = { ...this.place, [id]: where };
      this.feedback = "";
    },

    // ── 點一下：桌上的放到空的秤盤（先左後右），秤盤上的拿回桌上 ──
    tapItem(id) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      if (this.answered) return;
      if (this.place[id] !== "home") {
        this.moveTo(id, "home");
        return;
      }
      const used = (side) =>
        Object.entries(this.place).some(([k, v]) => k !== id && v === side);
      this.moveTo(id, used("L") && !used("R") ? "R" : "L");
    },

    // ── 拖曳：放到左盤、右盤或桌上 ──
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    targetAt(x, y) {
      if (y < 400) {
        if (Math.abs(x - (SCALE_X - ARM)) <= 135) return "L";
        if (Math.abs(x - (SCALE_X + ARM)) <= 135) return "R";
      }
      return "home";
    },
    startDrag(event, id) {
      if (this.answered) return;
      if (event.button !== undefined && event.button !== 0) return;
      const p = this.toSvg(event);
      this.drag = {
        id,
        startX: event.clientX,
        startY: event.clientY,
        x: p.x,
        y: p.y + 40,
        scale: fitScale(id, 150, 150),
        moved: false,
      };
      this.suppressClick = false;
    },
    onDrag(event) {
      if (!this.drag) return;
      if (
        !this.drag.moved &&
        Math.hypot(
          event.clientX - this.drag.startX,
          event.clientY - this.drag.startY
        ) > DRAG_THRESHOLD
      )
        this.drag.moved = true;
      if (!this.drag.moved) return;
      const p = this.toSvg(event);
      this.drag.x = p.x;
      this.drag.y = p.y + 40;
      this.dropTarget = this.targetAt(p.x, p.y);
    },
    endDrag(event) {
      if (!this.drag) return;
      const { id, moved } = this.drag;
      this.drag = null;
      this.dropTarget = null;
      if (!moved) return;
      this.suppressClick = true;
      const p = this.toSvg(event);
      this.moveTo(id, this.targetAt(p.x, p.y));
    },
    cancelDrag() {
      this.drag = null;
      this.dropTarget = null;
    },

    // ── 作答 ──
    pick(id) {
      if (this.answered) return;
      this.picked = id;
      this.wrongPick = null;
      this.feedback = "";
    },
    checkAnswer() {
      if (this.answered) return;
      if (!this.picked) {
        this.feedback = "點右邊的圖，選出答案再送出喔！";
        return;
      }
      const { code, items, answer } = this.gameData;
      const isCorrect = this.picked === answer;
      const names = items.map((it) => weighItem(it.id).name).join("、");
      this.$emit("add-record", [
        `${code} ${this.questionText}（${names}；正解：${weighItem(answer).name}）`,
        `選「${weighItem(this.picked).name}」`,
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.feedback = `答對了！${weighItem(answer).name}比較${this.gameData.ask === "light" ? "輕" : "重"}。`;
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrongPick = this.picked;
        this.feedback =
          "再秤秤看：比較重的那一端會比較低，比較輕的那一端會比較高喔！";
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
  gap: 0.35rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.tip {
  margin: 0;
  font-size: 1.1rem;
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

.play {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  gap: 1rem;
}

.stage {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  justify-content: center;
  background-color: #ffffff;
  border-radius: 18px;
}

.scene {
  height: 100%;
  max-width: 100%;
  touch-action: none;
  user-select: none;
}

.item {
  cursor: grab;

  &--ready {
    filter: drop-shadow(0 0 5px rgba(255, 152, 0, 0.75));
  }

  &--lifted {
    opacity: 0.25;
  }

  &--dragging {
    pointer-events: none;
    filter: drop-shadow(0 6px 6px rgba(0, 0, 0, 0.3));
  }
}

.options {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.8rem;
  min-height: 0;
}

.option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  width: 12.5rem;
  min-height: 0;
  flex: 0 1 auto;
  padding: 0.4rem 0.5rem;
  color: #3e2723;
  background-color: #fffde7;
  border: 4px solid #ffcc80;
  border-radius: 20px;
  touch-action: manipulation;

  &__pic {
    width: 100%;
    height: min(8.5rem, 22vh);
    pointer-events: none;
  }

  &__name {
    font-size: 1.3rem;
    font-weight: $font-bold;
    white-space: nowrap;
  }

  &--picked {
    border-color: #e53935;
    box-shadow: 0 0 0 4px rgba(229, 57, 53, 0.25);
  }

  &--wrong {
    background-color: #ffebee;
    color: #b71c1c;
  }

  &--right {
    border-color: #43a047;
    background-color: #e8f5e9;
    box-shadow: 0 0 0 4px rgba(67, 160, 71, 0.25);
  }
}

.feedback {
  margin: 0;
  padding: 0.1rem 1rem;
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
</style>
