<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="tip" data-hint>💡 {{ hintText }}</p>
      <p class="ask" data-ask>{{ askText }}</p>

      <div class="board">
        <!-- 左：灰色區（第一關的貼紙） -->
        <div
          class="zone zone--pool"
          :class="zoneClass('pool')"
          data-zone="pool"
          @click="clickZone('pool')"
        >
          <span class="zone__title">貼紙</span>
          <div class="zone__items">
            <button
              v-for="s in itemsIn('pool')"
              :key="s.id"
              v-bind="stickerAttrs(s)"
              @pointerdown.stop="startDrag($event, s.id)"
              @click.stop
            >
              <img :src="img(s.file)" alt="" draggable="false" />
            </button>
          </div>
        </div>

        <!-- 中：第一層兩類；右：第二層四格（每類兩格） -->
        <div
          v-for="(cat, c) in group.categories"
          :key="cat.value"
          class="row"
          :style="{ gridRow: c + 1 }"
        >
          <div
            class="zone zone--cat"
            :class="zoneClass(`c${c}`)"
            :data-zone="`c${c}`"
            @click="clickZone(`c${c}`)"
          >
            <span class="zone__title" data-cat-title>{{ cat.label }}</span>
            <div class="zone__items">
              <button
                v-for="s in itemsIn(`c${c}`)"
                :key="s.id"
                v-bind="stickerAttrs(s)"
                @pointerdown.stop="startDrag($event, s.id)"
                @click.stop
              >
                <img :src="img(s.file)" alt="" draggable="false" />
              </button>
            </div>
          </div>
          <span class="arrow" aria-hidden="true">➜</span>
          <div class="subs">
            <div
              v-for="(sub, si) in subsOf(c)"
              :key="sub.label"
              class="zone zone--sub"
              :class="[
                zoneClass(`s${sub.index}`),
                { 'zone--locked': step === 1 },
              ]"
              :data-zone="`s${sub.index}`"
              @click="clickZone(`s${sub.index}`)"
            >
              <span class="zone__title zone__title--small" data-sub-title>{{
                sub.label
              }}</span>
              <div class="zone__items">
                <button
                  v-for="s in itemsIn(`s${sub.index}`)"
                  :key="s.id"
                  v-bind="stickerAttrs(s)"
                  @pointerdown.stop="startDrag($event, s.id)"
                  @click.stop
                >
                  <img :src="img(s.file)" alt="" draggable="false" />
                </button>
              </div>
              <span v-if="step === 1 && si === 0" class="zone__lock"
                >第 2 關再用</span
              >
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

// 同一局兩關共用題組與貼紙位置：第 1 關開始時抽新題組，第 2 關保留第 1 關的正確位置
const session = { group: null, order: [], place: null };

// 貼紙可以怎麼分類呢？（一局 2 關、同一題組）
// 題目 { code, step: 1|2, groups: [{ group, by: color|shape, categories: [{label, value}×2],
//   subs: [{ label, parent, color, shape, count }×4], stickers: [{ id, color, shape, file }×10] }] }
// 第 1 關：左邊灰區 10 張貼紙拖到中間兩類；第 2 關：從中間拖到右邊四格，只能放進所屬第一層分類的兩格
// 可拖曳，也可點貼紙再點格子；答錯的貼紙標紅，可移回或改放
export default {
  name: "MA2172",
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
      session.order = shuffle(session.group.stickers.map((s) => s.id));
      session.place = null;
    }
    const g = session.group;
    let place;
    if (step === 1) {
      place = Object.fromEntries(g.stickers.map((s) => [s.id, "pool"]));
    } else {
      // 第 2 關：沿用第 1 關的正確位置（直接跳關時依正解放好）
      place =
        session.place ||
        Object.fromEntries(
          g.stickers.map((s) => [s.id, `c${this.catOfSticker(g, s)}`])
        );
    }
    return {
      step,
      place,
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
      return this.introText?.Content || "觀察物件，進行分類";
    },
    hintText() {
      return this.gameConfig?.Hint || "觀察貼紙，按照標籤分類";
    },
    group() {
      return session.group;
    },
    askText() {
      return this.step === 1
        ? "把左邊的貼紙拖到中間的兩個分類區"
        : "再把中間的貼紙拖到右邊的四個分類區";
    },
    stickers() {
      const byId = Object.fromEntries(
        this.group.stickers.map((s) => [s.id, s])
      );
      return session.order.map((id) => byId[id]);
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
      return getGameAssets("MA2172", file);
    },
    catOfSticker(g, s) {
      const v = g.by === "color" ? s.color : s.shape;
      return g.categories.findIndex((c) => c.value === v);
    },
    subOfSticker(s) {
      return this.group.subs.findIndex(
        (x) => x.color === s.color && x.shape === s.shape
      );
    },
    subsOf(c) {
      return this.group.subs
        .map((sub, index) => ({ ...sub, index }))
        .filter((sub) => sub.parent === c);
    },
    itemsIn(zone) {
      return this.stickers.filter((s) => this.place[s.id] === zone);
    },
    stickerAttrs(s) {
      const d = this.drag;
      const dragging = d && d.id === s.id && d.moved;
      return {
        type: "button",
        class: [
          "sticker",
          {
            "sticker--selected": this.selected === s.id,
            "sticker--wrong": this.wrongIds.includes(s.id),
            "sticker--correct": this.answered,
            dragging,
          },
        ],
        style: dragging
          ? { transform: `translate(${d.dx}px, ${d.dy}px)` }
          : null,
        "data-sticker": s.id,
        "data-kind": `${s.shape}-${s.color}`,
        "aria-label": `${s.color} ${s.shape}`,
      };
    },
    zoneClass(zone) {
      return {
        "zone--hover": this.hover === zone,
        "zone--target": !!this.selected && this.canDrop(this.selected, zone),
      };
    },
    // 這一關可以放到哪些區
    canDrop(id, zone) {
      if (this.step === 1) return zone === "pool" || zone.startsWith("c");
      const s = this.group.stickers.find((x) => x.id === id);
      const cat = this.catOfSticker(this.group, s);
      if (zone === `c${cat}`) return true;
      if (!zone.startsWith("s")) return false;
      return this.group.subs[Number(zone.slice(1))].parent === cat;
    },
    moveTo(id, zone) {
      if (this.answered) return;
      if (!this.canDrop(id, zone)) {
        this.feedback =
          this.step === 1
            ? "第 1 關先分到中間的兩個分類區喔！"
            : "只能放到它所屬分類旁邊的兩格喔！";
        return;
      }
      this.place = { ...this.place, [id]: zone };
      this.wrongIds = this.wrongIds.filter((w) => w !== id);
      this.feedback = "";
    },
    clickZone(zone) {
      if (!this.selected) return;
      this.moveTo(this.selected, zone);
      this.selected = null;
    },
    zoneAt(x, y) {
      const el = document.elementFromPoint(x, y);
      return el?.closest?.("[data-zone]")?.dataset.zone || null;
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
      this.hover = moved ? this.zoneAt(e.clientX, e.clientY) : null;
    },
    endDrag(e) {
      if (!this.drag) return;
      const { id, moved } = this.drag;
      const zone = moved ? this.zoneAt(e.clientX, e.clientY) : null;
      this.cancelDrag();
      if (!moved) {
        this.selected = this.selected === id ? null : id;
        return;
      }
      this.selected = null;
      if (zone) this.moveTo(id, zone);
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
    zoneName(zone) {
      if (zone.startsWith("c"))
        return this.group.categories[Number(zone.slice(1))].label;
      if (zone.startsWith("s"))
        return this.group.subs[Number(zone.slice(1))].label;
      return "未分類";
    },
    countText(pick) {
      const zones = this.step === 1 ? ["c0", "c1"] : ["s0", "s1", "s2", "s3"];
      return zones
        .map(
          (z) =>
            `${this.zoneName(z)} ${this.stickers.filter((s) => pick(s) === z).length}`
        )
        .join("、");
    },
    want(s) {
      return this.step === 1
        ? `c${this.catOfSticker(this.group, s)}`
        : `s${this.subOfSticker(s)}`;
    },
    checkAnswer() {
      if (this.answered) return;
      const left = this.stickers.filter((s) =>
        this.step === 1
          ? this.place[s.id] === "pool"
          : this.place[s.id].startsWith("c")
      );
      if (left.length) {
        this.feedback = `還有 ${left.length} 張貼紙沒有分類喔！`;
        return;
      }
      this.wrongIds = this.stickers
        .filter((s) => this.place[s.id] !== this.want(s))
        .map((s) => s.id);
      const isCorrect = this.wrongIds.length === 0;
      this.$emit("add-record", [
        `${this.group.group}-${this.step} ${this.countText((s) => this.want(s))}`,
        this.countText((s) => this.place[s.id]),
        isCorrect ? "正確" : "錯誤",
      ]);
      this.selected = null;
      if (isCorrect) {
        this.answered = true;
        if (this.step === 1) session.place = { ...this.place };
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.feedback = "紅色的貼紙放錯了，看看標籤再移動看看。";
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

.tip {
  margin: 0;
  align-self: center;
  font-size: 1.05rem;
  font-weight: $font-bold;
  color: #5d4037;
  background: #fff59d;
  border-radius: 999px;
  padding: 0 0.9rem;
}

.ask {
  margin: 0;
  text-align: center;
  font-size: 1.45rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.board {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 24% 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 0.6rem;
}

.row {
  grid-column: 2;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr auto 1.7fr;
  align-items: stretch;
  gap: 0.4rem;
}

.arrow {
  align-self: center;
  font-size: 1.6rem;
  color: #8d6e63;
}

.subs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
  min-height: 0;
}

.zone {
  position: relative;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.3rem;
  border: 3px solid;
  border-radius: 14px;
  cursor: pointer;

  &--pool {
    grid-column: 1;
    grid-row: 1 / span 2;
    background: #eceff1;
    border-color: #b0bec5;
  }

  &--cat {
    background: #fff8e1;
    border-color: #ffb74d;
  }

  &--sub {
    background: #f1f8e9;
    border-color: #aed581;
  }

  &--locked {
    opacity: 0.55;
    cursor: default;
  }

  &--target {
    border-style: dashed;
    border-color: #1e88e5;
  }

  &--hover {
    border-style: solid;
    border-color: #29b6f6;
    background: #e1f5fe;
  }

  &__title {
    align-self: center;
    font-size: 1.25rem;
    font-weight: 800;
    color: #4e342e;

    &--small {
      font-size: 1.05rem;
    }
  }

  &__items {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    justify-content: center;
    gap: 0.2rem;
  }

  &__lock {
    position: absolute;
    left: 50%;
    bottom: 0.4rem;
    transform: translateX(-50%);
    width: max-content;
    font-size: 0.85rem;
    font-weight: $font-bold;
    color: #689f38;
  }
}

.sticker {
  position: relative;
  z-index: 1;
  width: 3.2rem;
  height: 3.2rem;
  padding: 0.1rem;
  border: 3px solid transparent;
  border-radius: 10px;
  background: #ffffff;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.12);
  cursor: grab;
  touch-action: none;
  user-select: none;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }

  &--selected {
    border-color: #1e88e5;
    box-shadow: 0 0 0 3px #90caf9;
  }

  &--wrong {
    border-color: #e53935;
    background: #ffebee;
  }

  &--correct {
    border-color: #43a047;
  }
}

.dragging {
  z-index: 90 !important;
  pointer-events: none;
  opacity: 0.9;
}

.feedback {
  margin: 0;
  align-self: center;
  padding: 0.1rem 1rem;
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
  .sticker {
    width: 2.8rem;
    height: 2.8rem;
  }
}
</style>
