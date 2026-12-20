<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="question" data-question>{{ gameData.text }}</p>
      <p class="tip" data-hint>💡 {{ hintText }}</p>

      <div class="main">
        <!-- 左：材料（還沒裝的物品）與可重複拿取的容器 -->
        <div class="supply">
          <template v-if="isPack">
            <div
              class="pool"
              :class="{ 'pool--hover': hover === 'pool' }"
              data-drop="pool"
            >
              <button
                v-for="id in pool"
                :key="id"
                type="button"
                class="item"
                :class="[`item--${gameData.item}`, dragClass('item', id)]"
                :style="dragStyle('item', id)"
                :data-item="id"
                @pointerdown="startDrag($event, 'item', id)"
              >
                <img :src="img(gameData.item)" alt="" draggable="false" />
              </button>
              <span v-if="!pool.length" class="pool__empty">都裝好了！</span>
            </div>
            <span class="pool__count" data-pool-count
              >還有 {{ pool.length }} 顆</span
            >
          </template>
          <div class="source-row">
            <button
              type="button"
              class="source"
              :class="[dragClass('source', 0), { 'source--group': !isPack }]"
              :style="dragStyle('source', 0)"
              data-source
              @pointerdown="startDrag($event, 'source', 0)"
            >
              <img
                :src="img(isPack ? gameData.container : gameData.item)"
                alt=""
                draggable="false"
                :class="{ source__group: !isPack }"
              />
              <span>{{ sourceLabel }}</span>
            </button>
          </div>
          <button type="button" class="reset" data-reset @click="reset">
            ↺ 全部重來
          </button>
        </div>

        <!-- 右：工作區 -->
        <div
          class="work"
          :class="{ 'work--hover': hover === 'work', 'work--tray': !isPack }"
          data-drop="work"
        >
          <template v-if="isPack">
            <span v-if="!containers.length" class="work__empty"
              >先拿{{ gameData.containerName }}放到這裡</span
            >
            <div
              v-for="c in containers"
              :key="c.id"
              class="box"
              :class="[
                `box--${containerKind}`,
                {
                  'box--hover': hover === `c${c.id}`,
                  'box--full': c.items.length === gameData.cap,
                  'box--bad': badIds.includes(c.id),
                },
              ]"
              :style="boxStyle"
              :data-drop="`c${c.id}`"
              :data-container="c.id"
              :data-count="c.items.length"
            >
              <img
                class="box__bg"
                :src="img(gameData.container)"
                alt=""
                draggable="false"
              />
              <div class="box__slots" :style="slotGrid">
                <button
                  v-for="id in c.items"
                  :key="id"
                  type="button"
                  class="item item--in"
                  :class="dragClass('placed', id)"
                  :style="dragStyle('placed', id)"
                  :data-placed="id"
                  @pointerdown.stop="startDrag($event, 'placed', id, c.id)"
                >
                  <img :src="img(gameData.item)" alt="" draggable="false" />
                </button>
              </div>
              <span class="box__count"
                >{{ c.items.length }}/{{ gameData.cap }}</span
              >
              <button
                type="button"
                class="box__remove"
                :aria-label="`拿走這個${gameData.containerName}`"
                data-remove
                @pointerdown.stop
                @click.stop="removeContainer(c.id)"
              >
                ✕
              </button>
            </div>
          </template>
          <template v-else>
            <img class="tray-bg" :src="img('tray')" alt="" draggable="false" />
            <div class="tray-groups" data-tray>
              <button
                v-for="id in groups"
                :key="id"
                type="button"
                class="group"
                :data-group="id"
                @click="removeGroup(id)"
              >
                <img :src="img(gameData.item)" alt="" draggable="false" />
              </button>
            </div>
            <span v-if="!groups.length" class="work__empty work__empty--tray"
              >把一{{ gameData.unit }}拖到托盤上（最多 {{ gameData.maxGroups }}
              {{ gameData.unit }}）</span
            >
          </template>
        </div>
      </div>

      <div class="bottom">
        <p class="status" data-status>{{ statusText }}</p>
        <p class="answer-line" data-answer-line>
          {{ answerPrefix }}
          <button
            type="button"
            class="ans"
            :class="{
              'ans--active': active && !answered,
              'ans--wrong': wrongAnswer,
              'ans--correct': answered,
            }"
            data-key="ans"
            data-pad-field
            @click="activate"
          >
            {{ value }}
          </button>
          {{ gameData.unit }}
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
import FieldPad from "../Grade4/games/Common/FieldPad.vue";

const MOVE_PX = 6;
const MAX_LENGTH = 2;

// 裝一裝剛剛好－按指定數量分裝
// 題目 { code, text, mode: pack|group, total, cap, answer, unit, containerName, item, container, grid?, maxGroups? }
// pack（第 1～3 關）：左邊有 total 個物品，容器（叉子、盤子、蛋盒）可重複拿取；物品拖到容器（或點一下放進第一個沒滿的容器），
//   容器裡的物品點一下或拖出去就移回；容器可拿走（物品移回）。每份滿 cap 個、全部分完後填份數
// group（第 4、5 關）：一次拖一整串（或點一下）到托盤，最多 maxGroups 串；自動補「cap × 份數 ＝ 目前總數」，點托盤上的一串可拿走
//   目前總數＝題目總數且填的份數正確才過關
export default {
  name: "MA2181",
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
      pool: Array.from({ length: this.gameData.total }, (_, i) => i),
      containers: [],
      groups: [],
      nextId: 1,
      drag: null,
      hover: null,
      badIds: [],
      value: "",
      active: false,
      activeEl: null,
      wrongAnswer: false,
      answered: false,
      feedback: "",
    };
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content || "將物品按照規定的數量進行分裝，再回答問題。"
      );
    },
    hintText() {
      return (
        this.gameConfig?.Hint || "數一數，一份要幾個？看看全部可以裝成幾份。"
      );
    },
    isPack() {
      return this.gameData.mode === "pack";
    },
    containerKind() {
      return this.gameData.container.replace(/\d+$/, "");
    },
    maxContainers() {
      return Math.min(8, this.gameData.answer + 2);
    },
    sourceLabel() {
      return this.isPack
        ? `拿一個${this.gameData.containerName}`
        : `拿一${this.gameData.unit}（${this.gameData.cap} 顆）`;
    },
    // 容器的大小與格子排法
    boxStyle() {
      const { cap } = this.gameData;
      if (this.containerKind === "fork")
        return { width: `${cap * 2.6 + 4.5}rem`, height: "4rem" };
      if (this.containerKind === "plate")
        return { width: "8rem", height: "8rem" };
      const [cols, rows] = this.gameData.grid;
      return {
        width: `${cols * 2.6 + 0.6}rem`,
        height: `${rows * 2.6 + 0.6}rem`,
      };
    },
    slotGrid() {
      const { cap } = this.gameData;
      if (this.containerKind === "fork")
        return { gridTemplateColumns: `repeat(${cap}, 2.4rem)` };
      if (this.containerKind === "plate")
        return { gridTemplateColumns: `repeat(${cap > 2 ? 2 : cap}, 2.3rem)` };
      const [cols, rows] = this.gameData.grid;
      return {
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gridTemplateRows: `repeat(${rows}, 1fr)`,
      };
    },
    fullCount() {
      return this.containers.filter((c) => c.items.length === this.gameData.cap)
        .length;
    },
    statusText() {
      const { cap, total, containerName } = this.gameData;
      if (!this.isPack) {
        const n = this.groups.length;
        return `${cap} × ${n} ＝ ${cap * n}（目標 ${total} 顆）`;
      }
      const notFull = this.containers.length - this.fullCount;
      return `每個${containerName}裝 ${cap} 顆：裝滿 ${this.fullCount} 個${
        notFull ? `，還沒裝滿 ${notFull} 個` : ""
      }，還剩 ${this.pool.length} 顆沒裝`;
    },
    answerPrefix() {
      const m = /(可以[^幾]*)幾/.exec(this.gameData.text);
      return m ? m[1] : "答案是";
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
      return getGameAssets("MA2181", `${name}.png`);
    },
    changed() {
      this.badIds = [];
      this.feedback = "";
      this.wrongAnswer = false;
    },
    // ---- 操作 ----
    addContainer() {
      if (this.containers.length >= this.maxContainers) {
        this.feedback = `${this.gameData.containerName}已經夠多了喔！`;
        return null;
      }
      const c = { id: this.nextId, items: [] };
      this.nextId += 1;
      this.containers = [...this.containers, c];
      this.changed();
      return c;
    },
    removeContainer(id) {
      if (this.answered) return;
      const c = this.containers.find((x) => x.id === id);
      this.pool = [...this.pool, ...c.items].sort((a, b) => a - b);
      this.containers = this.containers.filter((x) => x.id !== id);
      this.changed();
    },
    putItem(itemId, containerId) {
      const c = this.containers.find((x) => x.id === containerId);
      if (!c || c.items.length >= this.gameData.cap) {
        this.feedback = "這個已經裝滿了！";
        return false;
      }
      this.pool = this.pool.filter((x) => x !== itemId);
      this.containers = this.containers.map((x) =>
        x.id === containerId ? { ...x, items: [...x.items, itemId] } : x
      );
      this.changed();
      return true;
    },
    takeOut(itemId, fromId) {
      this.containers = this.containers.map((x) =>
        x.id === fromId
          ? { ...x, items: x.items.filter((i) => i !== itemId) }
          : x
      );
    },
    backToPool(itemId, fromId) {
      this.takeOut(itemId, fromId);
      this.pool = [...this.pool, itemId].sort((a, b) => a - b);
      this.changed();
    },
    // 點一下物品：放進第一個沒滿的容器
    autoPut(itemId) {
      const c = this.containers.find((x) => x.items.length < this.gameData.cap);
      if (!c) {
        this.feedback = `先拿一個${this.gameData.containerName}喔！`;
        return;
      }
      this.putItem(itemId, c.id);
    },
    addGroup() {
      if (this.groups.length >= this.gameData.maxGroups) {
        this.feedback = `最多只能放 ${this.gameData.maxGroups} ${this.gameData.unit}喔！`;
        return;
      }
      this.groups = [...this.groups, this.nextId];
      this.nextId += 1;
      this.changed();
    },
    removeGroup(id) {
      if (this.answered) return;
      this.groups = this.groups.filter((g) => g !== id);
      this.changed();
    },
    reset() {
      if (this.answered) return;
      this.pool = Array.from({ length: this.gameData.total }, (_, i) => i);
      this.containers = [];
      this.groups = [];
      this.changed();
    },
    // ---- 拖曳 ----
    dragClass(kind, id) {
      const d = this.drag;
      return { dragging: d && d.moved && d.kind === kind && d.id === id };
    },
    dragStyle(kind, id) {
      const d = this.drag;
      if (!d || !d.moved || d.kind !== kind || d.id !== id) return null;
      return { transform: `translate(${d.dx}px, ${d.dy}px)` };
    },
    dropAt(x, y) {
      const el = document.elementFromPoint(x, y);
      return el?.closest?.("[data-drop]")?.dataset.drop || null;
    },
    startDrag(e, kind, id, from = null) {
      if (this.answered) return;
      e.preventDefault();
      this.drag = {
        kind,
        id,
        from,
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
      this.hover = moved ? this.dropAt(e.clientX, e.clientY) : null;
    },
    endDrag(e) {
      if (!this.drag) return;
      const { kind, id, from, moved } = this.drag;
      const drop = moved ? this.dropAt(e.clientX, e.clientY) : null;
      this.cancelDrag();
      const toC = drop && drop.startsWith("c") ? Number(drop.slice(1)) : null;
      if (kind === "source") {
        if (!moved || drop === "work" || (drop && drop.startsWith("c"))) {
          if (this.isPack) this.addContainer();
          else this.addGroup();
        }
        return;
      }
      if (kind === "item") {
        if (!moved) this.autoPut(id);
        else if (toC) this.putItem(id, toC);
        return;
      }
      if (kind === "placed") {
        if (!moved || drop === "pool") this.backToPool(id, from);
        else if (toC && toC !== from) {
          const c = this.containers.find((x) => x.id === toC);
          if (c.items.length >= this.gameData.cap) {
            this.feedback = "這個已經裝滿了！";
            return;
          }
          this.takeOut(id, from);
          this.containers = this.containers.map((x) =>
            x.id === toC ? { ...x, items: [...x.items, id] } : x
          );
          this.changed();
        }
      }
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
    // ---- 作答 ----
    activate(event) {
      if (this.answered) return;
      this.active = true;
      this.activeEl = event.currentTarget;
    },
    closePad() {
      this.active = false;
      this.activeEl = null;
    },
    press(key) {
      if (this.answered || !this.active) return;
      let next = this.value;
      if (key === "clear") next = "";
      else if (key === "←") next = next.slice(0, -1);
      else if (/^\d$/.test(key) && next.length < MAX_LENGTH)
        next = next === "0" ? key : next + key;
      this.value = next;
      this.wrongAnswer = false;
      this.feedback = "";
    },
    opText() {
      if (!this.isPack) {
        const n = this.groups.length;
        return `放 ${n} ${this.gameData.unit}（${this.gameData.cap}×${n}＝${this.gameData.cap * n}）`;
      }
      return `裝滿 ${this.fullCount} 份、剩 ${this.pool.length} 顆`;
    },
    checkAnswer() {
      if (this.answered) return;
      const { code, text, cap, total, answer, unit, containerName } =
        this.gameData;
      // 先確認操作做完
      if (this.isPack) {
        const bad = this.containers
          .filter((c) => c.items.length !== cap)
          .map((c) => c.id);
        if (this.pool.length || bad.length || !this.containers.length) {
          this.badIds = bad;
          this.feedback = this.pool.length
            ? `還有 ${this.pool.length} 顆沒裝喔！`
            : `每個${containerName}都要剛好裝 ${cap} 顆，紅框的不對喔！`;
          return;
        }
      } else if (this.groups.length * cap !== total) {
        this.feedback = `現在是 ${this.groups.length * cap} 顆，題目是 ${total} 顆，再調整一下。`;
        return;
      }
      if (this.value === "") {
        this.wrongAnswer = true;
        this.feedback = "最後把答案填進括號喔！";
        return;
      }
      const isCorrect = Number(this.value) === answer;
      this.$emit("add-record", [
        `${code} ${text}（正解：${answer}${unit}）`,
        `${this.value}${unit}；${this.opText()}`,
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
      this.wrongAnswer = true;
      this.feedback = `數一數裝好的有幾${unit}？`;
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

.question {
  margin: 0;
  text-align: center;
  font-size: 1.5rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.tip {
  margin: 0;
  align-self: center;
  font-size: 1rem;
  font-weight: $font-bold;
  color: #6d4c41;
  background: #fff59d;
  border-radius: 999px;
  padding: 0 0.8rem;
}

.main {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 0.7rem;
}

.supply {
  flex: 0 0 34%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}

.pool {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.4rem;
  background: #ffffff;
  border: 3px dashed #bcaaa4;
  border-radius: 14px;

  &--hover {
    border-color: #0288d1;
    background: #e1f5fe;
  }

  &__empty {
    font-weight: $font-bold;
    color: #2e7d32;
  }

  &__count {
    font-size: 1.05rem;
    font-weight: $font-bold;
    color: #6d4c41;
  }
}

.item {
  position: relative;
  z-index: 1;
  width: 2.5rem;
  height: 2.5rem;
  padding: 0.1rem;
  border: none;
  background: none;
  cursor: grab;
  touch-action: none;
  user-select: none;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }

  &--in {
    width: 2.2rem;
    height: 2.2rem;
    justify-self: center;
    align-self: center;
  }
}

.dragging {
  z-index: 80 !important;
  pointer-events: none;
  opacity: 0.9;
}

.source-row {
  display: flex;
  justify-content: center;
}

.source {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.3rem 0.8rem;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #4e342e;
  background: #fff8e1;
  border: 3px solid #ffb74d;
  border-radius: 14px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.12);
  cursor: grab;
  touch-action: none;
  user-select: none;

  img {
    height: 2.6rem;
    max-width: 6rem;
    object-fit: contain;
    pointer-events: none;
  }

  .source__group {
    height: 1.8rem;
    max-width: 14rem;
  }

  &--group {
    flex-direction: column;
    gap: 0.2rem;
    padding: 0.5rem 1rem;
  }
}

.reset {
  border: none;
  border-radius: 12px;
  padding: 0.2rem 0.9rem;
  font-size: 1rem;
  font-weight: $font-bold;
  color: #ffffff;
  background: #90a4ae;
}

.work {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.6rem;
  background: #ffffff;
  border: 3px solid #a5d6a7;
  border-radius: 16px;
  overflow: hidden;

  &--hover {
    border-color: #0288d1;
    background: #f1faff;
  }

  &__empty {
    align-self: center;
    margin: auto;
    font-size: 1.2rem;
    font-weight: $font-bold;
    color: #8d6e63;

    &--tray {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      background: rgba(255, 255, 255, 0.85);
      border-radius: 10px;
      padding: 0.2rem 0.6rem;
    }
  }

  &--tray {
    align-content: center;
  }
}

.box {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  outline: 3px solid transparent;

  &__bg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: fill;
    pointer-events: none;
  }

  &__slots {
    position: relative;
    display: grid;
    gap: 0.1rem;
    width: 100%;
    height: 100%;
    align-content: center;
    justify-content: center;
  }

  &--fork .box__slots {
    width: auto;
    margin-right: 2.6rem;
  }

  &--carton .box__slots {
    padding: 0.3rem;
    justify-content: stretch;
    align-content: stretch;
  }

  &__count {
    position: absolute;
    left: -0.4rem;
    top: -0.6rem;
    font-size: 0.85rem;
    font-weight: $font-bold;
    background: #fff59d;
    border-radius: 999px;
    padding: 0 0.4rem;
  }

  &__remove {
    position: absolute;
    right: -0.5rem;
    top: -0.6rem;
    width: 1.6rem;
    height: 1.6rem;
    border: none;
    border-radius: 50%;
    font-size: 0.85rem;
    color: #ffffff;
    background: #ef5350;
  }

  &--hover {
    outline-color: #29b6f6;
  }

  &--full .box__count {
    background: #a5d6a7;
  }

  &--bad {
    outline-color: #e53935;
  }
}

.tray-bg {
  position: absolute;
  inset: 0.4rem;
  width: calc(100% - 0.8rem);
  height: calc(100% - 0.8rem);
  object-fit: fill;
  pointer-events: none;
}

.tray-groups {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, auto);
  grid-auto-rows: 2.3rem;
  gap: 0.35rem 1rem;
  padding: 1.6rem 2rem;
}

.group {
  border: none;
  background: none;
  padding: 0;
  height: 2.2rem;
  cursor: pointer;

  img {
    height: 100%;
    pointer-events: none;
  }
}

.bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
}

.status {
  margin: 0;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #1565c0;
}

.answer-line {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.ans {
  min-width: 4rem;
  height: 2.8rem;
  font-size: 1.7rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background: #ffffff;
  border: 3px dashed #90a4ae;
  border-radius: 999px;

  &--active {
    border-style: solid;
    border-color: #1e88e5;
    box-shadow: 0 0 0 4px #90caf9;
  }

  &--wrong {
    border-style: solid;
    border-color: #e53935;
    background: #ffebee;
    color: #e53935;
  }

  &--correct {
    border-style: solid;
    border-color: #43a047;
    background: #e8f5e9;
  }
}

.feedback {
  margin: 0;
  padding: 0.1rem 1rem;
  font-size: 1.05rem;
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
  .item {
    width: 2.1rem;
    height: 2.1rem;
  }

  .question {
    font-size: 1.3rem;
  }
}
</style>
