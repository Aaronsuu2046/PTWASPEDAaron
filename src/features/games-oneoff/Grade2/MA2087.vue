<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p v-if="hintText" class="tip">{{ hintText }}</p>

      <div class="play">
        <!-- 秤重區 -->
        <div class="stage">
          <svg
            ref="svg"
            class="scene"
            viewBox="0 0 700 478"
            @pointermove="onDrag"
            @pointerup="endDrag"
            @pointercancel="cancelDrag"
          >
            <rect x="0" y="462" width="700" height="10" rx="5" fill="#d7ccc8" />
            <rect
              x="4"
              y="454"
              width="232"
              height="12"
              rx="6"
              :fill="dropTarget === 'tray' ? '#ffcc80' : '#bcaaa4'"
            />

            <BalanceScale
              :x="SCALE_X"
              :y="SCALE_Y"
              :tilt="tilt"
              :highlight="dropTarget === 'L' ? 'L' : null"
            >
              <template #L>
                <g
                  v-if="onPan"
                  class="item"
                  :class="{ 'item--lifted': isDragging(onPan) }"
                  :data-item="onPan"
                  data-at="L"
                  @pointerdown="startDrag($event, onPan)"
                  @click="tapItem(onPan)"
                >
                  <rect
                    x="-95"
                    :y="-panSlot.h"
                    width="190"
                    :height="panSlot.h"
                    fill="transparent"
                  />
                  <WeighItem :kind="onPan" :scale="panSlot.scale" />
                </g>
              </template>
              <template #R>
                <g data-fixed-item :data-item="middle">
                  <WeighItem
                    :kind="middle"
                    :scale="fitScale(middle, 180, 150)"
                  />
                </g>
              </template>
            </BalanceScale>

            <!-- 還沒放上秤的物品 -->
            <g
              v-for="slot in traySlots"
              :key="slot.id"
              class="item item--ready"
              :class="{ 'item--lifted': isDragging(slot.id) }"
              :data-item="slot.id"
              data-at="tray"
              @pointerdown="startDrag($event, slot.id)"
              @click="tapItem(slot.id)"
            >
              <rect
                :x="slot.x - 58"
                :y="456 - slot.h"
                width="116"
                :height="slot.h"
                fill="transparent"
              />
              <WeighItem
                :kind="slot.id"
                :x="slot.x"
                :y="456"
                :scale="slot.scale"
              />
            </g>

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

        <!-- 排序區：由輕排到重 -->
        <div class="sorter">
          <p class="sorter__title">由輕排到重</p>
          <div
            class="pool"
            :class="{ 'pool--target': cardDrop === 'pool' }"
            data-pool
          >
            <button
              v-for="id in poolCards"
              :key="id"
              type="button"
              class="card"
              :class="{
                'card--selected': selected === id,
                'card--lifted':
                  cardDrag && cardDrag.id === id && cardDrag.moved,
              }"
              :data-card="id"
              :disabled="answered"
              @pointerdown="startCardDrag($event, id)"
              @click="tapCard(id)"
            >
              <svg class="card__pic" viewBox="-80 -165 160 170">
                <WeighItem :kind="id" :scale="fitScale(id, 150, 160)" />
              </svg>
              <span class="card__name">{{ nameOf(id) }}</span>
            </button>
            <span v-if="!poolCards.length" class="pool__empty">
              圖卡都排好了
            </span>
          </div>

          <div class="slots">
            <template v-for="(pos, k) in POSITIONS" :key="pos.key">
              <span v-if="k > 0" class="lt">＜</span>
              <div
                class="slot"
                :class="{
                  'slot--fixed': pos.key === 'mid',
                  'slot--target': cardDrop === pos.key,
                  'slot--ready': selected && pos.key !== 'mid',
                  'slot--wrong': wrongSlots.includes(pos.key),
                  'slot--right': answered && pos.key !== 'mid',
                }"
                :data-slot="pos.key"
                @click="tapSlot(pos.key)"
              >
                <component
                  :is="pos.key === 'mid' ? 'div' : 'button'"
                  v-if="slotItem(pos.key)"
                  :type="pos.key === 'mid' ? null : 'button'"
                  class="card card--in-slot"
                  :class="{
                    'card--fixed': pos.key === 'mid',
                    'card--lifted':
                      cardDrag &&
                      cardDrag.id === slotItem(pos.key) &&
                      cardDrag.moved,
                  }"
                  :data-card="slotItem(pos.key)"
                  :data-fixed="pos.key === 'mid' || null"
                  :disabled="pos.key === 'mid' ? null : answered"
                  @pointerdown="
                    pos.key !== 'mid' &&
                    startCardDrag($event, slotItem(pos.key))
                  "
                  @click.stop="tapSlotCard(pos.key)"
                >
                  <svg class="card__pic" viewBox="-80 -165 160 170">
                    <WeighItem
                      :kind="slotItem(pos.key)"
                      :scale="fitScale(slotItem(pos.key), 150, 160)"
                    />
                  </svg>
                  <span class="card__name">{{
                    nameOf(slotItem(pos.key))
                  }}</span>
                </component>
                <span v-else class="slot__empty">?</span>
                <span class="slot__label">{{ pos.label }}</span>
              </div>
            </template>
          </div>
        </div>
      </div>

      <p
        class="feedback"
        :class="{
          'feedback--ok': answered,
          'feedback--info': feedbackInfo && !answered,
          'feedback--hidden': !feedback,
        }"
      >
        {{ feedback || "-" }}
      </p>
    </div>

    <!-- 拖曳中的圖卡 -->
    <div
      v-if="cardDrag && cardDrag.moved"
      class="card card--ghost"
      :style="{ left: `${cardDrag.x}px`, top: `${cardDrag.y}px` }"
    >
      <svg class="card__pic" viewBox="-80 -165 160 170">
        <WeighItem
          :kind="cardDrag.id"
          :scale="fitScale(cardDrag.id, 150, 160)"
        />
      </svg>
      <span class="card__name">{{ nameOf(cardDrag.id) }}</span>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import BalanceScale, { ARM } from "./components/BalanceScale.vue";
import WeighItem from "./components/WeighItem.vue";
import { weighItem, fitScale } from "./lib/weighItems.js";

const SCALE_X = 410;
const SCALE_Y = 250;
const TRAY_X = [62, 178];
const DRAG_THRESHOLD = 8;
const POSITIONS = [
  { key: "light", label: "最輕" },
  { key: "mid", label: "中間" },
  { key: "heavy", label: "最重" },
];

// 秤一秤，哪個輕？哪個重？－三物排序
// 題目 { code, items: [物件一, 物件二, 物件三], order: [由輕到重], middle }
// 中間重量的物件固定在右盤，也固定在排序的中間格。另外兩件可以拖到（或點一下放到）左盤和它比，
// 秤只是輔助；右下方把兩張圖卡排進「最輕」「最重」格，送出時只判排序
export default {
  name: "MA2087",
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
      POSITIONS,
      // 秤重區：左盤上的物品（一次一件）、桌上的順序
      onPan: null,
      trayOrder: [],
      drag: null,
      dropTarget: null,
      suppressClick: false,
      // 排序區
      slots: { light: null, heavy: null },
      poolOrder: [],
      selected: null,
      cardDrag: null,
      cardDrop: null,
      suppressCardClick: false,
      wrongSlots: [],
      answered: false,
      feedback: "",
      feedbackInfo: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "秤一秤，比較看看三個物品的重量";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    middle() {
      return this.gameData.middle;
    },
    movable() {
      return this.gameData.items.filter((id) => id !== this.middle);
    },
    // 重量由該題的排序決定：最輕 1、中間 2、最重 3
    weights() {
      return Object.fromEntries(
        this.gameData.order.map((id, k) => [id, k + 1])
      );
    },
    tilt() {
      const left = this.onPan ? this.weights[this.onPan] : 0;
      return Math.sign(this.weights[this.middle] - left);
    },
    traySlots() {
      return this.trayOrder
        .map((id, k) => ({ id, k }))
        .filter(({ id }) => id !== this.onPan)
        .map(({ id, k }) => {
          const scale = fitScale(id, 112, 130);
          return { id, x: TRAY_X[k], scale, h: weighItem(id).h * scale };
        });
    },
    panSlot() {
      const scale = fitScale(this.onPan, 180, 150);
      return { scale, h: weighItem(this.onPan).h * scale };
    },
    poolCards() {
      return this.poolOrder.filter(
        (id) => this.slots.light !== id && this.slots.heavy !== id
      );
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
    this.removeCardListeners();
  },
  methods: {
    fitScale,
    nameOf(id) {
      return weighItem(id).name;
    },
    shuffled(list) {
      return Math.random() < 0.5 ? [...list] : [...list].reverse();
    },
    reset() {
      this.onPan = null;
      this.trayOrder = this.shuffled(this.movable);
      this.drag = null;
      this.dropTarget = null;
      this.slots = { light: null, heavy: null };
      this.poolOrder = this.shuffled(this.movable);
      this.selected = null;
      this.cardDrag = null;
      this.cardDrop = null;
      this.removeCardListeners();
      this.wrongSlots = [];
      this.answered = false;
      this.feedback = "";
      this.feedbackInfo = false;
    },

    // ── 秤重區 ──
    isDragging(id) {
      return this.drag?.id === id && this.drag.moved;
    },
    tapItem(id) {
      if (this.suppressClick) {
        this.suppressClick = false;
        return;
      }
      if (this.answered) return;
      this.onPan = this.onPan === id ? null : id;
    },
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    targetAt(x, y) {
      if (y < 400 && Math.abs(x - (SCALE_X - ARM)) <= 135) return "L";
      return "tray";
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
      if (this.targetAt(p.x, p.y) === "L") this.onPan = id;
      else if (this.onPan === id) this.onPan = null;
    },
    cancelDrag() {
      this.drag = null;
      this.dropTarget = null;
    },

    // ── 排序區 ──
    slotItem(key) {
      return key === "mid" ? this.middle : this.slots[key];
    },
    slotOf(id) {
      if (this.slots.light === id) return "light";
      if (this.slots.heavy === id) return "heavy";
      return null;
    },
    // 把圖卡放到 light／heavy 格或放回 pool；格子裡原本的圖卡換到它原來的位置
    placeCard(id, target) {
      const from = this.slotOf(id);
      if (from === target) return;
      const next = { ...this.slots };
      if (target === "pool") {
        next[from] = null;
      } else {
        const other = next[target];
        next[target] = id;
        if (from) next[from] = other;
      }
      this.slots = next;
      this.selected = null;
      this.wrongSlots = [];
      if (!this.answered && this.feedback && !this.feedbackInfo)
        this.feedback = "";
    },
    tapCard(id) {
      if (this.suppressCardClick) {
        this.suppressCardClick = false;
        return;
      }
      if (this.answered) return;
      this.selected = this.selected === id ? null : id;
      if (this.selected) {
        this.feedbackInfo = true;
        this.feedback = "再點「最輕」或「最重」的格子，把圖卡放進去。";
      } else if (this.feedbackInfo) {
        this.feedback = "";
      }
    },
    // 點格子裡的圖卡：已經選了另一張就把它放進這一格（互換），否則選這張
    tapSlotCard(key) {
      if (key === "mid") return;
      if (this.suppressCardClick) {
        this.suppressCardClick = false;
        return;
      }
      if (this.selected && this.selected !== this.slots[key]) {
        this.tapSlot(key);
        return;
      }
      this.tapCard(this.slots[key]);
    },
    tapSlot(key) {
      if (this.answered || key === "mid") return;
      if (this.selected) {
        this.placeCard(this.selected, key);
        if (this.feedbackInfo) this.feedback = "";
        return;
      }
      if (!this.slots[key]) {
        this.feedbackInfo = true;
        this.feedback = "先點上面的圖卡，再點格子。";
      }
    },
    cardTargetAt(x, y) {
      const hit = document
        .elementsFromPoint(x, y)
        .find((el) => el.closest?.("[data-slot], [data-pool]"));
      if (!hit) return null;
      const slot = hit.closest("[data-slot]");
      if (slot) return slot.dataset.slot === "mid" ? null : slot.dataset.slot;
      return "pool";
    },
    startCardDrag(event, id) {
      if (this.answered) return;
      if (event.button !== undefined && event.button !== 0) return;
      this.cardDrag = {
        id,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        moved: false,
      };
      this.suppressCardClick = false;
      window.addEventListener("pointermove", this.onCardDrag);
      window.addEventListener("pointerup", this.endCardDrag);
      window.addEventListener("pointercancel", this.cancelCardDrag);
    },
    onCardDrag(event) {
      if (!this.cardDrag) return;
      if (
        !this.cardDrag.moved &&
        Math.hypot(
          event.clientX - this.cardDrag.startX,
          event.clientY - this.cardDrag.startY
        ) > DRAG_THRESHOLD
      ) {
        this.cardDrag.moved = true;
        this.selected = null;
      }
      if (!this.cardDrag.moved) return;
      event.preventDefault();
      this.cardDrag.x = event.clientX;
      this.cardDrag.y = event.clientY;
      this.cardDrop = this.cardTargetAt(event.clientX, event.clientY);
    },
    endCardDrag(event) {
      if (!this.cardDrag) return;
      const { id, moved } = this.cardDrag;
      this.cancelCardDrag();
      if (!moved) return;
      this.suppressCardClick = true;
      // 放開後不一定會有 click，下一個事件循環就解除
      setTimeout(() => {
        this.suppressCardClick = false;
      }, 0);
      const target = this.cardTargetAt(event.clientX, event.clientY);
      if (target) this.placeCard(id, target);
    },
    cancelCardDrag() {
      this.cardDrag = null;
      this.cardDrop = null;
      this.removeCardListeners();
    },
    removeCardListeners() {
      window.removeEventListener("pointermove", this.onCardDrag);
      window.removeEventListener("pointerup", this.endCardDrag);
      window.removeEventListener("pointercancel", this.cancelCardDrag);
    },

    // ── 作答 ──
    checkAnswer() {
      if (this.answered) return;
      const { light, heavy } = this.slots;
      if (!light || !heavy) {
        this.feedbackInfo = false;
        this.feedback = "先把兩張圖卡排進「最輕」和「最重」的格子喔！";
        return;
      }
      const { code, order } = this.gameData;
      const isCorrect = light === order[0] && heavy === order[2];
      const line = (ids) => ids.map((id) => this.nameOf(id)).join("＜");
      this.$emit("add-record", [
        `${code} 由輕排到重（正解：${line(order)}）`,
        line([light, this.middle, heavy]),
        isCorrect ? "正確" : "錯誤",
      ]);
      if (isCorrect) {
        this.answered = true;
        this.selected = null;
        this.feedback = `答對了！${line(order)}。`;
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.wrongSlots = ["light", "heavy"].filter(
          (k) => this.slots[k] !== order[k === "light" ? 0 : 2]
        );
        this.feedbackInfo = false;
        this.feedback =
          "再秤秤看：比較輕的那一端會比較高，比較重的那一端會比較低。";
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

.play {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  gap: 0.8rem;
}

.stage {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: #ffffff;
  border-radius: 18px;
}

.scene {
  width: 100%;
  max-height: 100%;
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

.sorter {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem;
  background-color: #ffffff;
  border-radius: 18px;

  &__title {
    margin: 0;
    text-align: center;
    font-size: 1.5rem;
    font-weight: $font-bold;
    color: #0d47a1;
  }
}

.pool {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.6rem;
  min-height: 8.6rem;
  padding: 0.4rem;
  background-color: #fff8e1;
  border: 3px dashed #ffcc80;
  border-radius: 14px;

  &--target {
    border-color: #ffa000;
    background-color: #ffecb3;
  }

  &__empty {
    font-size: 1.1rem;
    font-weight: $font-bold;
    color: #8d6e63;
  }
}

.slots {
  display: flex;
  align-items: flex-start;
  gap: 0.25rem;
}

.lt {
  align-self: center;
  font-size: 1.8rem;
  font-weight: $font-bold;
  color: #5d4037;
}

.slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  width: 6.6rem;
  padding: 0.3rem;
  background-color: #e3f2fd;
  border: 3px dashed #64b5f6;
  border-radius: 14px;
  cursor: pointer;
  touch-action: manipulation;

  &__empty {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 7.4rem;
    font-size: 2.4rem;
    font-weight: $font-bold;
    color: #90caf9;
  }

  &__label {
    font-size: 1.25rem;
    font-weight: $font-bold;
    color: #0d47a1;
  }

  &--fixed {
    border-style: solid;
    border-color: #bdbdbd;
    background-color: #f5f5f5;
    cursor: default;
  }

  &--ready:not(&--fixed) {
    border-color: #ff9800;
    background-color: #fff3e0;
  }

  &--target {
    border-style: solid;
    border-color: #ffa000;
    background-color: #ffecb3;
  }

  &--wrong {
    border-style: solid;
    border-color: #e53935;
    background-color: #ffebee;
  }

  &--right {
    border-style: solid;
    border-color: #43a047;
    background-color: #e8f5e9;
  }
}

.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 6.2rem;
  padding: 0.2rem;
  color: #3e2723;
  background-color: #ffffff;
  border: 3px solid #ffcc80;
  border-radius: 12px;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &__pic {
    width: 100%;
    height: 5.4rem;
    pointer-events: none;
  }

  &__name {
    font-size: 1rem;
    font-weight: $font-bold;
    white-space: nowrap;
    pointer-events: none;
  }

  &--in-slot {
    width: 100%;
    border-color: transparent;
  }

  &--fixed {
    cursor: default;
    background-color: transparent;
  }

  &--selected {
    border-color: #e53935;
    box-shadow: 0 0 0 4px rgba(229, 57, 53, 0.3);
  }

  &--lifted {
    opacity: 0.3;
  }

  &--ghost {
    position: fixed;
    z-index: 2000;
    transform: translate(-50%, -50%);
    pointer-events: none;
    box-shadow: 0 8px 14px rgba(0, 0, 0, 0.25);
  }
}

// 1024 寬時排序區縮小，讓秤重區大一點
@media (max-width: 1100px) {
  .slot {
    width: 5.5rem;

    &__empty {
      height: 6.4rem;
    }
  }

  .card {
    width: 5.3rem;

    &__pic {
      height: 4.4rem;
    }

    &__name {
      font-size: 0.85rem;
      white-space: normal;
      text-align: center;
      line-height: 1.6;
    }
  }

  .lt {
    font-size: 1.4rem;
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

  &--info {
    color: #1565c0;
    background-color: #e3f2fd;
  }

  &--hidden {
    visibility: hidden;
  }
}
</style>
