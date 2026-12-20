<template>
  <!-- 配對題（比照 MA3181）：左邊每列一個題目卡＋空格，右邊是洗牌後的答案卡；
       點答案卡再點空格（或直接拖過去）放進去，點已放好的空格可以拿回來 -->
  <div class="slot-pairs">
    <div class="slot-pairs__rows">
      <div v-for="item in left" :key="item.id" class="slot-pairs__row">
        <div
          class="slot-pairs__prompt"
          :class="`slot-pairs__prompt--${item.kind}`"
        >
          <QuadShape
            v-if="item.kind === 'shape'"
            :shape="item.shape"
            :diagonal="item.diagonal"
          />
          <span v-else>{{ item.text }}</span>
        </div>
        <span class="slot-pairs__eq">→</span>
        <button
          type="button"
          class="slot-pairs__slot"
          :class="{
            'slot-pairs__slot--filled': pairs[item.id],
            'slot-pairs__slot--target': selected !== null && !pairs[item.id],
            'slot-pairs__slot--wrong': wrongLefts.includes(item.id),
            'slot-pairs__slot--correct': correct,
          }"
          :data-slot="item.id"
          :aria-label="`放到「${label(item)}」旁邊的空格`"
          @click="tapSlot(item.id)"
        >
          <template v-if="pairs[item.id]">
            <QuadShape
              v-if="rightById[pairs[item.id]].kind === 'shape'"
              :shape="rightById[pairs[item.id]].shape"
              :diagonal="rightById[pairs[item.id]].diagonal"
            />
            <span v-else>{{ rightById[pairs[item.id]].text }}</span>
          </template>
        </button>
      </div>
    </div>

    <div class="slot-pairs__bank">
      <button
        v-for="item in bank"
        :key="item.id"
        type="button"
        class="slot-pairs__card"
        :class="[
          `slot-pairs__card--${item.kind}`,
          { 'slot-pairs__card--selected': selected === item.id },
        ]"
        @pointerdown="startDrag($event, item.id)"
        @pointermove="moveDrag"
        @pointerup="endDrag"
        @pointercancel="drag = null"
      >
        <QuadShape
          v-if="item.kind === 'shape'"
          :shape="item.shape"
          :diagonal="item.diagonal"
        />
        <span v-else>{{ item.text }}</span>
      </button>
      <p v-if="!bank.length" class="slot-pairs__empty">答案卡都放好了</p>
    </div>

    <div
      v-if="drag && drag.moved"
      class="slot-pairs__card slot-pairs__card--ghost"
      :class="`slot-pairs__card--${rightById[drag.id].kind}`"
      :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
    >
      <QuadShape
        v-if="rightById[drag.id].kind === 'shape'"
        :shape="rightById[drag.id].shape"
      />
      <span v-else>{{ rightById[drag.id].text }}</span>
    </div>
  </div>
</template>

<script>
import QuadShape from "./QuadShape.vue";

const DRAG_THRESHOLD = 8;

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 用法和 MatchPairs 相同：父元件用 ref 呼叫 check(answer) 判分；answer 為 { leftId: rightId }
// 回傳 { complete, wrong: [leftId], pairs: { leftId: rightId } }
export default {
  name: "SlotPairs",
  components: { QuadShape },
  props: {
    left: { type: Array, required: true },
    right: { type: Array, required: true },
  },
  emits: ["change"],
  data() {
    return {
      order: shuffle(this.right.map((item) => item.id)),
      pairs: {},
      selected: null,
      drag: null,
      wrongLefts: [],
      correct: false,
    };
  },
  computed: {
    rightById() {
      return Object.fromEntries(this.right.map((item) => [item.id, item]));
    },
    // 還沒放進空格的答案卡
    bank() {
      const used = Object.values(this.pairs);
      return this.order
        .filter((id) => !used.includes(id))
        .map((id) => this.rightById[id]);
    },
  },
  methods: {
    label(item) {
      return item.kind === "shape" ? "圖形" : item.text;
    },
    changed(leftId) {
      this.wrongLefts = this.wrongLefts.filter((id) => id !== leftId);
      this.$emit("change");
    },
    put(rightId, leftId) {
      if (this.correct) return;
      const pairs = { ...this.pairs };
      Object.keys(pairs).forEach((k) => {
        if (pairs[k] === rightId) delete pairs[k];
      });
      pairs[leftId] = rightId;
      this.pairs = pairs;
      this.selected = null;
      this.changed(leftId);
    },
    tapSlot(leftId) {
      if (this.correct) return;
      if (this.selected !== null) {
        this.put(this.selected, leftId);
        return;
      }
      if (this.pairs[leftId]) {
        const pairs = { ...this.pairs };
        delete pairs[leftId];
        this.pairs = pairs;
        this.changed(leftId);
      }
    },
    startDrag(event, id) {
      if (this.correct) return;
      if (event.button !== undefined && event.button !== 0) return;
      this.drag = {
        id,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        moved: false,
      };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    moveDrag(event) {
      if (!this.drag) return;
      this.drag.x = event.clientX;
      this.drag.y = event.clientY;
      if (
        Math.hypot(
          event.clientX - this.drag.startX,
          event.clientY - this.drag.startY
        ) > DRAG_THRESHOLD
      )
        this.drag.moved = true;
    },
    endDrag(event) {
      if (!this.drag) return;
      const { id, moved } = this.drag;
      this.drag = null;
      if (!moved) {
        this.selected = this.selected === id ? null : id;
        return;
      }
      const slot = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest("[data-slot]");
      if (slot && this.$el.contains(slot)) this.put(id, slot.dataset.slot);
    },
    check(answer) {
      const complete = this.left.every((l) => this.pairs[l.id]);
      // 沒放的格子也標出來，讓學生知道還有哪裡要放
      const wrong = this.left
        .filter((l) => this.pairs[l.id] !== answer[l.id])
        .map((l) => l.id);
      this.wrongLefts = wrong;
      this.correct = complete && wrong.length === 0;
      return {
        complete,
        wrong: wrong.filter((id) => this.pairs[id]),
        pairs: { ...this.pairs },
      };
    },
  },
};
</script>

<style scoped lang="scss">
.slot-pairs {
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-columns: 1fr 15rem;
  gap: 1.2rem;

  &__rows {
    min-height: 0;
    display: grid;
    grid-auto-rows: minmax(0, 1fr);
    gap: 0.6rem;
  }

  &__row {
    min-height: 0;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0.4rem 0.8rem;
    background-color: #ffffff;
    border: 3px solid #c5e1a5;
    border-radius: 16px;
  }

  &__prompt {
    flex: 1;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
    font-weight: $font-bold;
    color: #3e2723;
    text-align: center;

    :deep(.quad-shape) {
      width: 9rem;
      height: 100%;
      max-height: 6.5rem;
    }
  }

  &__eq {
    font-size: 1.8rem;
    font-weight: $font-bold;
    color: #607d8b;
  }

  &__slot {
    flex-shrink: 0;
    width: 15rem;
    min-height: 4.4rem;
    height: 90%;
    padding: 0.3rem 0.6rem;
    font-size: 1.4rem;
    font-weight: $font-bold;
    color: #0d47a1;
    background-color: #fafafa;
    border: 3px dashed #90a4ae;
    border-radius: 14px;
    cursor: pointer;

    :deep(.quad-shape) {
      width: 8rem;
      height: 100%;
    }

    &--filled {
      border-style: solid;
      border-color: #1e88e5;
      background-color: #e3f2fd;
    }

    &--target {
      border-color: #1e88e5;
      box-shadow: 0 0 0 3px #bbdefb;
    }

    &--wrong {
      border-style: solid;
      border-color: #e53935;
      background-color: #ffebee;
    }

    &--correct {
      border-style: solid;
      border-color: #43a047;
      background-color: #e8f5e9;
      color: #2e7d32;
    }
  }

  &__bank {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.8rem;
    padding: 0.6rem;
    background-color: #fff8e1;
    border: 3px dashed #ffcc80;
    border-radius: 16px;
  }

  &__card {
    width: 13.5rem;
    min-height: 4rem;
    padding: 0.4rem 0.6rem;
    font-size: 1.3rem;
    font-weight: $font-bold;
    color: #0d47a1;
    background-color: #ffffff;
    border: 3px solid #66bb6a;
    border-radius: 14px;
    box-shadow: 0 3px 0 rgba(0, 0, 0, 0.12);
    cursor: grab;
    touch-action: none;
    user-select: none;

    &--shape {
      height: 5.5rem;

      :deep(.quad-shape) {
        width: 8rem;
        height: 100%;
      }
    }

    &--selected {
      border-color: #1e88e5;
      box-shadow: 0 0 0 4px #90caf9;
    }

    &--ghost {
      position: fixed;
      z-index: 50;
      display: flex;
      align-items: center;
      justify-content: center;
      transform: translate(-50%, -50%);
      pointer-events: none;
      opacity: 0.9;
    }
  }

  &__empty {
    margin: 0;
    text-align: center;
    font-size: 1rem;
    color: #8d6e63;
  }
}

@media (max-width: 1100px), (max-height: 760px) {
  .slot-pairs {
    grid-template-columns: 1fr 12rem;

    &__prompt {
      font-size: 1.2rem;
    }

    &__slot {
      width: 12rem;
      font-size: 1.15rem;
    }

    &__card {
      width: 11rem;
      font-size: 1.1rem;
    }
  }
}
</style>
