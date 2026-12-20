<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="tip" data-hint>💡 {{ hintText }}</p>

      <!-- 卡片區：還沒分類的卡片 -->
      <div
        class="pool"
        :class="{
          'pool--hover': overZone === 'pool',
          'pool--empty': !poolCards.length,
        }"
        data-zone="pool"
        @click.self="placeSelected('pool')"
      >
        <span v-if="!poolCards.length" class="pool__empty"
          >卡片都分好了，按「送出答案」檢查</span
        >
        <button
          v-for="c in poolCards"
          :key="c.id"
          type="button"
          class="card"
          :class="cardClass(c)"
          :style="dragStyle(c)"
          :data-card="c.id"
          @pointerdown="startDrag($event, c)"
        >
          <img :src="imageOf(c)" :alt="c.name" draggable="false" />
          <span class="card__name">{{ c.name }}</span>
        </button>
      </div>

      <p class="tip tip--small">
        把卡片拖到下面的框，或點一下卡片再點框；放錯可以再移動
      </p>

      <!-- 兩個分類區 -->
      <div class="zones">
        <div
          v-for="z in ZONES"
          :key="z.key"
          class="zone"
          :class="[`zone--${z.key}`, { 'zone--hover': overZone === z.key }]"
          :data-zone="z.key"
          @click="placeSelected(z.key)"
        >
          <p class="zone__title">{{ z.label }}</p>
          <div class="zone__cards">
            <button
              v-for="c in cardsIn(z.key)"
              :key="c.id"
              type="button"
              class="card card--small"
              :class="cardClass(c)"
              :style="dragStyle(c)"
              :data-card="c.id"
              @pointerdown.stop="startDrag($event, c)"
              @click.stop
            >
              <img :src="imageOf(c)" :alt="c.name" draggable="false" />
              <span class="card__name">{{ c.name }}</span>
            </button>
          </div>
        </div>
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
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets } from "@/lib/get-assets.js";

const ZONES = [
  { key: "over", label: "會超過1公尺" },
  { key: "under", label: "不會超過1公尺" },
];
const MOVE_PX = 6;

function sample(list, n) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

// 認識公尺－長度分分看：每關從「會超過」「不會超過」兩組各抽 pick 張（關內不重複），混洗後分類
// 題目 { code, pick, items: [{ id, name, measure, over }] }；圖在 src/assets/games/MA2161/（含紅色輔助線，等比顯示不裁切）
// 卡片可拖曳到框，也可點卡片再點框；已放的卡片可再拖到另一框或拖回卡片區。六張都正確才過關，錯的卡片標紅可再改
export default {
  name: "MA2161",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const { items, pick = 3 } = this.gameData;
    const cards = sample(
      [
        ...sample(
          items.filter((i) => i.over),
          pick
        ),
        ...sample(
          items.filter((i) => !i.over),
          pick
        ),
      ],
      pick * 2
    );
    return {
      ZONES,
      cards,
      place: Object.fromEntries(cards.map((c) => [c.id, "pool"])),
      selected: null,
      drag: null,
      overZone: null,
      wrongIds: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content ||
        "想想看，生活中這些物品的實際長度會不會超過1公尺？"
      );
    },
    hintText() {
      return this.gameConfig?.Hint || "1公尺(m)=100公分(cm)";
    },
    poolCards() {
      return this.cardsIn("pool");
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
    imageOf(c) {
      return getGameAssets("MA2161", `${c.id}.png`);
    },
    cardsIn(zone) {
      return this.cards.filter((c) => this.place[c.id] === zone);
    },
    cardClass(c) {
      return {
        "card--selected": this.selected === c.id,
        "card--wrong": this.wrongIds.includes(c.id),
        "card--correct": this.answered,
        "card--dragging": this.drag?.id === c.id && this.drag.moved,
      };
    },
    dragStyle(c) {
      if (this.drag?.id !== c.id || !this.drag.moved) return null;
      return {
        transform: `translate(${this.drag.dx}px, ${this.drag.dy}px)`,
      };
    },
    moveTo(id, zone) {
      if (this.answered || this.place[id] === zone) return;
      this.place = { ...this.place, [id]: zone };
      this.wrongIds = this.wrongIds.filter((w) => w !== id);
      this.feedback = "";
    },
    placeSelected(zone) {
      if (!this.selected) return;
      this.moveTo(this.selected, zone);
      this.selected = null;
    },
    zoneAt(x, y) {
      const el = document.elementFromPoint(x, y);
      return el?.closest?.("[data-zone]")?.dataset.zone || null;
    },
    startDrag(e, c) {
      if (this.answered) return;
      e.preventDefault();
      this.drag = {
        id: c.id,
        x: e.clientX,
        y: e.clientY,
        dx: 0,
        dy: 0,
        moved: false,
      };
      window.addEventListener("pointermove", this.onDrag);
      window.addEventListener("pointerup", this.endDrag);
      window.addEventListener("pointercancel", this.cancelDrag);
    },
    onDrag(e) {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      const moved = this.drag.moved || Math.hypot(dx, dy) > MOVE_PX;
      this.drag = { ...this.drag, dx, dy, moved };
      this.overZone = moved ? this.zoneAt(e.clientX, e.clientY) : null;
    },
    endDrag(e) {
      if (!this.drag) return;
      const { id, moved } = this.drag;
      const zone = moved ? this.zoneAt(e.clientX, e.clientY) : null;
      this.cancelDrag();
      if (!moved) {
        // 點一下：選取（再點一次取消）
        this.selected = this.selected === id ? null : id;
        return;
      }
      this.selected = null;
      if (zone) this.moveTo(id, zone);
    },
    cancelDrag() {
      this.drag = null;
      this.overZone = null;
      this.stopListen();
    },
    stopListen() {
      window.removeEventListener("pointermove", this.onDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.cancelDrag);
    },
    zoneText(pick) {
      return ZONES.map(
        (z) =>
          `${z.label}：${
            this.cards
              .filter((c) => pick(c) === z.key)
              .map((c) => c.name)
              .join("、") || "（無）"
          }`
      ).join("；");
    },
    checkAnswer() {
      if (this.answered) return;
      if (this.poolCards.length) {
        this.feedback = "還有卡片沒有分類喔！";
        return;
      }
      const want = (c) => (c.over ? "over" : "under");
      this.wrongIds = this.cards
        .filter((c) => this.place[c.id] !== want(c))
        .map((c) => c.id);
      const isCorrect = this.wrongIds.length === 0;
      this.$emit("add-record", [
        `第${this.gameData.code}關 ${this.zoneText(want)}`,
        this.zoneText((c) => this.place[c.id]),
        isCorrect ? "正確" : "錯誤",
      ]);
      this.selected = null;
      if (isCorrect) {
        this.answered = true;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.feedback =
        "紅色的卡片放錯了，想想看實際的東西有多長或多高，再移動看看。";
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
  gap: 0.4rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.5rem 0.8rem;
}

.tip {
  margin: 0;
  align-self: center;
  background: #fff59d;
  color: #5d4037;
  font-size: 1.25rem;
  font-weight: $font-bold;
  border-radius: 999px;
  padding: 0.1rem 1rem;

  &--small {
    background: none;
    font-size: 1rem;
    color: #8d6e63;
    padding: 0;
  }
}

.pool {
  flex: 0 0 auto;
  min-height: 9.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.4rem;
  background: #ffffff;
  border: 3px dashed #bcaaa4;
  border-radius: 16px;

  &--hover {
    border-color: #0288d1;
    background: #e1f5fe;
  }

  &--empty {
    min-height: 3rem;
  }

  &__empty {
    font-size: 1.1rem;
    font-weight: $font-bold;
    color: #8d6e63;
  }
}

.card {
  position: relative;
  z-index: 1;
  width: 8.4rem;
  height: 8.6rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.3rem 0.3rem 0.2rem;
  background: #ffffff;
  border: 3px solid #ffcc80;
  border-radius: 14px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.12);
  cursor: grab;
  touch-action: none;
  user-select: none;

  img {
    flex: 1;
    min-height: 0;
    width: 100%;
    object-fit: contain;
    pointer-events: none;
  }

  &__name {
    font-size: 1.15rem;
    font-weight: $font-bold;
    color: #4e342e;
    white-space: nowrap;
  }

  &--small {
    width: 7rem;
    height: 7.2rem;

    .card__name {
      font-size: 1rem;
    }
  }

  &--selected {
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px #90caf9;
  }

  &--dragging {
    z-index: 60;
    pointer-events: none;
    opacity: 0.9;
    cursor: grabbing;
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

.zones {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
}

.zone {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  border: 4px solid;
  border-radius: 18px;
  padding: 0.3rem 0.5rem 0.5rem;
  cursor: pointer;

  &--over {
    background: #e8f5e9;
    border-color: #66bb6a;
  }

  &--under {
    background: #e3f2fd;
    border-color: #42a5f5;
  }

  &--hover {
    box-shadow: 0 0 0 5px #ffca28;
  }

  &__title {
    margin: 0;
    text-align: center;
    font-size: 1.5rem;
    font-weight: 800;
    color: #37474f;
  }

  &__cards {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    justify-content: center;
    gap: 0.4rem;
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
  .card {
    width: 7.2rem;
    height: 7.6rem;

    &--small {
      width: 5.4rem;
      height: 6rem;
    }
  }

  .pool {
    min-height: 8.4rem;

    &--empty {
      min-height: 3rem;
    }
  }
}
</style>
