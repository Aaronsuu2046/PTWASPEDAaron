<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="tip" data-hint>💡 {{ hintText }}</p>

      <div class="main">
        <!-- 左：洗衣籃，一次一件 -->
        <div class="basket-area">
          <div class="basket">
            <img
              :src="img(current ? 'basket-full.svg' : 'basket-empty.svg')"
              alt=""
              class="basket__img"
              draggable="false"
              :data-basket="current ? 'full' : 'empty'"
            />
            <button
              v-if="current"
              :key="current.id"
              type="button"
              class="cloth cloth--big"
              :class="clothClass(current)"
              :style="dragStyle(current.id)"
              :data-current="current.file"
              @pointerdown="startDrag($event, current.id)"
            >
              <img :src="img(current.file)" alt="" draggable="false" />
            </button>
          </div>
          <p class="basket__count" data-left>
            {{ current ? `籃子裡還有 ${queue.length} 件` : "籃子空了！" }}
          </p>
          <p class="basket__tip">拖到衣桿，或點一下衣桿</p>
        </div>

        <!-- 右：衣櫃與兩支衣桿 -->
        <div class="wardrobe">
          <img
            :src="img('wardrobe.svg')"
            alt=""
            class="wardrobe__bg"
            draggable="false"
          />
          <div
            v-for="(rail, r) in gameData.rails"
            :key="r"
            class="rail"
            :class="{
              'rail--hover': hover === r,
              'rail--target': !!selected || !!current,
            }"
            :data-rail="r"
            @click="clickRail(r)"
          >
            <span class="rail__label" data-rail-label>{{ rail.label }}</span>
            <img
              :src="img('clothes-rail.svg')"
              alt=""
              class="rail__bar"
              draggable="false"
            />
            <div class="rail__clothes">
              <button
                v-for="c in onRail(r)"
                :key="c.id"
                type="button"
                class="cloth"
                :class="clothClass(c)"
                :style="dragStyle(c.id)"
                :data-hung="c.file"
                @pointerdown.stop="startDrag($event, c.id)"
                @click.stop
              >
                <span class="hook" aria-hidden="true" />
                <img :src="img(c.file)" alt="" draggable="false" />
              </button>
            </div>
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

const MOVE_PX = 6;

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 分分看，衣物要掛哪裡？
// 題目 { code, rails: [{ label, items: [檔名] }, { label, items }] }；衣物洗牌後從洗衣籃一次出一件
// 拖到衣桿（或點衣桿）就掛上並出下一件；已掛的衣物可拖到另一支衣桿（或點衣物再點衣桿），不能放回籃子
// 籃子空了才能送出，依每件的衣桿判定，掛錯的標紅可再移動
export default {
  name: "MA2171",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    const all = this.gameData.rails.flatMap((rail, r) =>
      rail.items.map((file) => ({ id: file, file, want: r }))
    );
    const [first, ...rest] = shuffle(all);
    return {
      current: first,
      queue: rest,
      hung: [],
      selected: null,
      drag: null,
      hover: null,
      wrongIds: [],
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "把衣物掛到指定的衣桿上";
    },
    hintText() {
      return this.gameConfig?.Hint || "把衣物掛到對應的標籤衣桿上";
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
    img(file) {
      return getGameAssets("MA2171", file);
    },
    onRail(r) {
      return this.hung.filter((c) => c.rail === r);
    },
    clothClass(c) {
      return {
        "cloth--selected": this.selected === c.id,
        "cloth--wrong": this.wrongIds.includes(c.id),
        "cloth--correct": this.answered,
        dragging: this.drag?.id === c.id && this.drag.moved,
      };
    },
    dragStyle(id) {
      const d = this.drag;
      if (!d || d.id !== id || !d.moved) return null;
      return { transform: `translate(${d.dx}px, ${d.dy}px)` };
    },
    // 掛上：籃子裡的那件掛上就出下一件；已掛的就換衣桿
    hang(id, r) {
      if (this.answered) return;
      if (this.current && this.current.id === id) {
        this.hung = [...this.hung, { ...this.current, rail: r }];
        this.current = this.queue[0] || null;
        this.queue = this.queue.slice(1);
      } else {
        this.hung = this.hung.map((c) => (c.id === id ? { ...c, rail: r } : c));
      }
      this.wrongIds = this.wrongIds.filter((w) => w !== id);
      this.feedback = "";
    },
    clickRail(r) {
      if (this.answered) return;
      if (this.selected) {
        this.hang(this.selected, r);
        this.selected = null;
      } else if (this.current) {
        this.hang(this.current.id, r);
      }
    },
    railAt(x, y) {
      const el = document.elementFromPoint(x, y);
      const rail = el?.closest?.("[data-rail]");
      return rail ? Number(rail.dataset.rail) : null;
    },
    startDrag(e, id) {
      if (this.answered) return;
      e.preventDefault();
      this.drag = {
        id,
        sx: e.clientX,
        sy: e.clientY,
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
      const dx = e.clientX - this.drag.sx;
      const dy = e.clientY - this.drag.sy;
      const moved = this.drag.moved || Math.hypot(dx, dy) > MOVE_PX;
      this.drag = { ...this.drag, dx, dy, moved };
      this.hover = moved ? this.railAt(e.clientX, e.clientY) : null;
    },
    endDrag(e) {
      if (!this.drag) return;
      const { id, moved } = this.drag;
      const r = moved ? this.railAt(e.clientX, e.clientY) : null;
      this.cancelDrag();
      if (!moved) {
        this.selected = this.selected === id ? null : id;
        return;
      }
      this.selected = null;
      if (r !== null) this.hang(id, r);
    },
    cancelDrag() {
      this.drag = null;
      this.hover = null;
      this.stopListen();
    },
    stopListen() {
      window.removeEventListener("pointermove", this.onDrag);
      window.removeEventListener("pointerup", this.endDrag);
      window.removeEventListener("pointercancel", this.cancelDrag);
    },
    railText(pick) {
      return this.gameData.rails
        .map((rail, r) => {
          const list = this.hung
            .filter((c) => pick(c) === r)
            .map((c) => c.file);
          return `${rail.label}：${list.join("、") || "（無）"}`;
        })
        .join("；");
    },
    checkAnswer() {
      if (this.answered) return;
      if (this.current) {
        this.feedback = "洗衣籃裡還有衣服喔！";
        return;
      }
      this.wrongIds = this.hung
        .filter((c) => c.rail !== c.want)
        .map((c) => c.id);
      const isCorrect = this.wrongIds.length === 0;
      this.$emit("add-record", [
        `${this.gameData.code} ${this.railText((c) => c.want)}`,
        this.railText((c) => c.rail),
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
      this.feedback = "紅色的衣服掛錯了，看看衣桿上的標籤，再移動看看。";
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
  gap: 0.35rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: 0.4rem 0.8rem;
}

.tip {
  margin: 0;
  align-self: center;
  font-size: 1.2rem;
  font-weight: $font-bold;
  color: #5d4037;
  background: #fff59d;
  border-radius: 999px;
  padding: 0.1rem 1rem;
}

.main {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 0.8rem;
}

.basket-area {
  flex: 0 0 28%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
}

.basket {
  position: relative;
  width: 100%;
  max-width: 16rem;
  aspect-ratio: 4 / 3;

  &__img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  &__count {
    margin: 0;
    font-size: 1.2rem;
    font-weight: $font-bold;
    color: #4e342e;
  }

  &__tip {
    margin: 0;
    font-size: 0.95rem;
    font-weight: $font-bold;
    color: #8d6e63;
  }
}

.cloth {
  position: relative;
  z-index: 2;
  width: 4.8rem;
  height: 5.2rem;
  padding: 0.15rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: rgba(255, 255, 255, 0.85);
  border: 3px solid transparent;
  border-radius: 12px;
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

  &--big {
    position: absolute;
    left: 50%;
    top: 4%;
    width: 7rem;
    height: 7rem;
    margin-left: -3.5rem;
    background: #ffffff;
    border-color: #ffb74d;
    box-shadow: 0 4px 0 rgba(0, 0, 0, 0.15);
    animation: pop 0.35s ease-out;
  }

  &--selected {
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px #90caf9;
  }

  &--wrong {
    border-color: #e53935;
    background: #ffebee;
  }

  &--correct {
    border-color: #43a047;
  }
}

@keyframes pop {
  from {
    transform: translateY(30px) scale(0.6);
    opacity: 0;
  }
  to {
    transform: none;
    opacity: 1;
  }
}

.dragging {
  z-index: 90 !important;
  pointer-events: none;
  opacity: 0.9;
  animation: none;
}

.hook {
  position: absolute;
  top: -0.65rem;
  left: 50%;
  width: 1rem;
  height: 0.8rem;
  margin-left: -0.5rem;
  border: 3px solid #607d8b;
  border-bottom: none;
  border-radius: 0.6rem 0.6rem 0 0;
}

.wardrobe {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  gap: 0.5rem;
  padding: 1.6rem 2.6rem 1.6rem;

  &__bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: fill;
    pointer-events: none;
  }
}

.rail {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  border: 3px solid transparent;
  border-radius: 14px;
  padding: 0.2rem 0.4rem 0.4rem;
  cursor: pointer;

  &--target {
    border-style: dashed;
    border-color: rgba(30, 136, 229, 0.45);
  }

  &--hover {
    border-style: solid;
    border-color: #29b6f6;
    background: rgba(225, 245, 254, 0.7);
  }

  &__label {
    align-self: center;
    font-size: 1.4rem;
    font-weight: 800;
    color: #ffffff;
    background: #ef6c00;
    border-radius: 10px;
    padding: 0 0.9rem;
    box-shadow: 0 3px 0 rgba(0, 0, 0, 0.2);
  }

  &__bar {
    width: 100%;
    height: 1.4rem;
    object-fit: fill;
    margin-top: 0.1rem;
    pointer-events: none;
  }

  &__clothes {
    flex: 1;
    display: flex;
    justify-content: center;
    gap: 0.35rem;
    margin-top: 0.3rem;
  }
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

@media (max-width: 1100px) {
  .cloth {
    width: 3.5rem;
    height: 4rem;

    &--big {
      width: 6rem;
      height: 6rem;
      margin-left: -3rem;
    }
  }

  .wardrobe {
    padding: 1.4rem 1.6rem;
  }
}
</style>
