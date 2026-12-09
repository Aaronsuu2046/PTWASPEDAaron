<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="question" data-question>{{ gameData.text }}</p>

      <div class="stage">
        <svg
          ref="svg"
          class="scene"
          :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
          @pointermove="onDrag"
          @pointerup="endDrag"
          @pointercancel="cancelDrag"
        >
          <defs>
            <pattern
              id="mat-check"
              width="40"
              height="40"
              patternUnits="userSpaceOnUse"
            >
              <rect width="40" height="40" fill="#ffffff" />
              <rect width="20" height="20" fill="#ef9a9a" />
              <rect x="20" y="20" width="20" height="20" fill="#ef9a9a" />
            </pattern>
          </defs>

          <!-- 左邊：物品盒（拖出來或點一下再點場景；拖回來就收回） -->
          <rect
            x="6"
            y="10"
            :width="TRAY_W"
            :height="VIEW_H - 20"
            rx="16"
            :fill="dropTray ? '#fff3e0' : '#fffde7'"
            :stroke="dropTray ? '#fb8c00' : '#ffe082'"
            stroke-width="3"
            data-tray
            @click="tapTray"
          />
          <g
            v-for="(kind, k) in gameData.kinds"
            :key="kind"
            class="stack"
            :class="{
              'stack--selected': selected && selected.stack === kind,
              'stack--empty': left(kind) === 0,
            }"
            :data-stack="kind"
            @pointerdown="startDrag($event, { stack: kind })"
            @click="tapStack(kind)"
          >
            <rect
              x="20"
              :y="stackY(k) - 34"
              :width="TRAY_W - 28"
              height="68"
              rx="14"
              fill="#ffffff"
              :stroke="
                selected && selected.stack === kind ? '#e53935' : '#ffcc80'
              "
              stroke-width="3"
            />
            <FieldItem
              :kind="kind"
              :x="58"
              :y="stackY(k)"
              :scale="ICON_SCALE"
            />
            <text :x="100" :y="stackY(k) - 4" class="stack__name">
              {{ KINDS[kind].name }}
            </text>
            <text :x="100" :y="stackY(k) + 20" class="stack__left">
              剩 {{ left(kind) }}
            </text>
          </g>

          <!-- 右邊：場景 -->
          <rect
            :x="SCENE.x"
            :y="SCENE.y"
            :width="SCENE.w"
            :height="SCENE.h"
            rx="18"
            :fill="scene.ground"
            data-field
            @click="tapScene"
          />
          <polygon
            :points="scene.points.map((p) => p.join(',')).join(' ')"
            :fill="scene.fill"
            :stroke="scene.stroke"
            :stroke-width="scene.width"
            stroke-linejoin="round"
            data-boundary
            @click="tapScene"
          />

          <g
            v-for="item in placed"
            :key="item.uid"
            class="item"
            :class="{
              'item--lifted': drag && drag.uid === item.uid && drag.moved,
            }"
            :data-item="item.kind"
            :data-uid="item.uid"
            @pointerdown="startDrag($event, { uid: item.uid })"
            @click="tapItem(item)"
          >
            <circle
              :cx="item.x"
              :cy="item.y"
              :r="ITEM_R + 4"
              :fill="
                wrongIds.includes(item.uid)
                  ? 'rgba(229, 57, 53, 0.22)'
                  : 'rgba(255, 255, 255, 0.01)'
              "
              :stroke="ringColor(item)"
              stroke-width="3.5"
              :stroke-dasharray="ringColor(item) === 'none' ? null : '6 4'"
            />
            <FieldItem
              :kind="item.kind"
              :x="item.x"
              :y="item.y"
              :scale="ICON_SCALE"
            />
          </g>

          <g v-if="drag && drag.moved" class="ghost">
            <FieldItem
              :kind="drag.kind"
              :x="drag.x"
              :y="drag.y"
              :scale="ICON_SCALE"
            />
          </g>
        </svg>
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
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import FieldItem, { ITEM_KINDS } from "./components/FieldItem.vue";
import { ITEM_R, SCENE, SCENES, fitsArea } from "./lib/perimeterScenes.js";

const VIEW_W = SCENE.x + SCENE.w + 10;
const VIEW_H = SCENE.y + SCENE.h + 10;
const TRAY_W = 196;
const DRAG_THRESHOLD = 8;
const AREA_NAME = { inside: "內部", perimeter: "周界", outside: "外部" };

// 周界的裡裡外外－區域拖曳
// 題目 { code, text, kind, count, area: "inside"｜"perimeter"｜"outside", scene, kinds }
// 左邊物品盒每種物品 GameConfig.Supply 個，可以拖到右邊場景、在場景裡移動、拖回盒子收回；
// 也可以點物品再點場景（或點盒子收回）。物品以半徑 ITEM_R 的圓為輪廓，在 SVG 座標判定：
// 周界要碰到外圍線；內部可碰到周界但不能進入外部；外部可碰到周界但不能進入內部。
// 送出時場景裡只能有題目的物品、而且剛好 count 個都在指定區域
export default {
  name: "MA2134",
  components: { FieldItem },
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      VIEW_W,
      VIEW_H,
      TRAY_W,
      SCENE,
      ITEM_R,
      ICON_SCALE: ITEM_R / 22,
      KINDS: ITEM_KINDS,
      placed: [],
      uidSeq: 0,
      selected: null,
      drag: null,
      dropTray: false,
      suppressClick: false,
      wrongIds: [],
      answered: false,
      feedback: "",
      feedbackInfo: false,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "按照題目，將對應的物品放到指定的區域";
    },
    supply() {
      return this.gameConfig?.Supply ?? 6;
    },
    scene() {
      return SCENES[this.gameData.scene];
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
      this.placed = [];
      this.selected = null;
      this.drag = null;
      this.dropTray = false;
      this.wrongIds = [];
      this.answered = false;
      this.feedback = "";
      this.feedbackInfo = false;
    },
    stackY(k) {
      const n = this.gameData.kinds.length;
      const gap = Math.min(100, (VIEW_H - 40) / n);
      return 20 + gap * (k + 0.5) + (VIEW_H - 40 - gap * n) / 2;
    },
    left(kind) {
      return this.supply - this.placed.filter((p) => p.kind === kind).length;
    },
    ringColor(item) {
      if (this.wrongIds.includes(item.uid)) return "#e53935";
      if (this.selected?.uid === item.uid) return "#ff9800";
      return "none";
    },
    clampToScene(x, y) {
      return [
        Math.max(SCENE.x + ITEM_R, Math.min(SCENE.x + SCENE.w - ITEM_R, x)),
        Math.max(SCENE.y + ITEM_R, Math.min(SCENE.y + SCENE.h - ITEM_R, y)),
      ];
    },
    inScene(x, y) {
      return (
        x >= SCENE.x &&
        x <= SCENE.x + SCENE.w &&
        y >= SCENE.y &&
        y <= SCENE.y + SCENE.h
      );
    },
    changed() {
      this.wrongIds = [];
      if (!this.feedbackInfo) this.feedback = "";
    },
    addItem(kind, x, y) {
      if (this.left(kind) <= 0) {
        this.feedbackInfo = true;
        this.feedback = `${ITEM_KINDS[kind].name}都拿完了！`;
        return;
      }
      const [cx, cy] = this.clampToScene(x, y);
      this.uidSeq += 1;
      this.placed = [...this.placed, { uid: this.uidSeq, kind, x: cx, y: cy }];
      this.changed();
    },
    moveItem(uid, x, y) {
      const [cx, cy] = this.clampToScene(x, y);
      this.placed = this.placed.map((p) =>
        p.uid === uid ? { ...p, x: cx, y: cy } : p
      );
      this.changed();
    },
    removeItem(uid) {
      this.placed = this.placed.filter((p) => p.uid !== uid);
      this.changed();
    },

    // ── 點選 ──
    consumeClick() {
      if (this.suppressClick) {
        this.suppressClick = false;
        return true;
      }
      return this.answered;
    },
    tapStack(kind) {
      if (this.consumeClick()) return;
      this.selected = this.selected?.stack === kind ? null : { stack: kind };
      this.feedbackInfo = !!this.selected;
      this.feedback = this.selected
        ? `再點右邊的場景，放一個${ITEM_KINDS[kind].name}。`
        : "";
    },
    tapItem(item) {
      if (this.consumeClick()) return;
      this.selected =
        this.selected?.uid === item.uid ? null : { uid: item.uid };
      this.feedbackInfo = !!this.selected;
      this.feedback = this.selected
        ? "再點場景換位置，或點左邊的盒子收回。"
        : "";
    },
    tapScene(event) {
      if (this.consumeClick() || !this.selected) return;
      const p = this.toSvg(event);
      if (this.selected.stack) this.addItem(this.selected.stack, p.x, p.y);
      else this.moveItem(this.selected.uid, p.x, p.y);
      // 從盒子拿：維持選取，可以連續放；移動：放好就取消
      if (this.selected.uid) {
        this.selected = null;
        this.feedbackInfo = false;
        this.feedback = "";
      }
    },
    tapTray() {
      if (this.consumeClick() || !this.selected?.uid) return;
      this.removeItem(this.selected.uid);
      this.selected = null;
      this.feedbackInfo = false;
      this.feedback = "";
    },

    // ── 拖曳 ──
    toSvg(event) {
      const pt = this.$refs.svg.createSVGPoint();
      pt.x = event.clientX;
      pt.y = event.clientY;
      return pt.matrixTransform(this.$refs.svg.getScreenCTM().inverse());
    },
    startDrag(event, source) {
      if (this.answered) return;
      if (event.button !== undefined && event.button !== 0) return;
      const kind =
        source.stack ?? this.placed.find((p) => p.uid === source.uid)?.kind;
      if (source.stack && this.left(kind) <= 0) return;
      const p = this.toSvg(event);
      this.drag = {
        ...source,
        kind,
        startX: event.clientX,
        startY: event.clientY,
        x: p.x,
        y: p.y,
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
      ) {
        this.drag.moved = true;
        this.selected = null;
        this.$refs.svg.setPointerCapture?.(event.pointerId);
      }
      if (!this.drag.moved) return;
      const p = this.toSvg(event);
      this.drag.x = p.x;
      this.drag.y = p.y;
      this.dropTray = p.x < SCENE.x - 4;
    },
    endDrag(event) {
      if (!this.drag) return;
      const { stack, uid, kind, moved } = this.drag;
      this.drag = null;
      this.dropTray = false;
      if (!moved) return;
      this.suppressClick = true;
      setTimeout(() => {
        this.suppressClick = false;
      }, 0);
      const p = this.toSvg(event);
      if (this.inScene(p.x, p.y)) {
        if (stack) this.addItem(kind, p.x, p.y);
        else this.moveItem(uid, p.x, p.y);
      } else if (uid && p.x < SCENE.x) {
        this.removeItem(uid);
      }
    },
    cancelDrag() {
      this.drag = null;
      this.dropTray = false;
    },

    // ── 作答 ──
    checkAnswer() {
      if (this.answered) return;
      const { code, text, kind, count, area } = this.gameData;
      if (!this.placed.length) {
        this.feedbackInfo = false;
        this.feedback = "先把物品拖到右邊的場景裡喔！";
        return;
      }
      const points = this.scene.points;
      const good = this.placed.filter(
        (p) => p.kind === kind && fitsArea(points, [p.x, p.y], area)
      );
      const bad = this.placed.filter((p) => !good.includes(p));
      const isCorrect = !bad.length && good.length === count;
      const summary = Object.entries(
        this.placed.reduce((acc, p) => {
          acc[p.kind] = (acc[p.kind] || 0) + 1;
          return acc;
        }, {})
      )
        .map(([k, n]) => `${ITEM_KINDS[k].name}${n}`)
        .join("、");
      this.$emit("add-record", [
        `${code} ${text}`,
        `放了 ${summary}（符合 ${good.length}，放錯 ${bad.length}）`,
        isCorrect ? "正確" : "錯誤",
      ]);
      this.selected = null;
      if (isCorrect) {
        this.answered = true;
        this.wrongIds = [];
        this.feedbackInfo = false;
        this.feedback = "答對了！";
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
        return;
      }
      this.wrongIds = bad.map((p) => p.uid);
      const unit = ITEM_KINDS[kind].unit;
      const name = ITEM_KINDS[kind].name;
      const where = `${this.scene.name}的${AREA_NAME[area]}`;
      const tips = [];
      if (bad.length)
        tips.push(`紅色圈起來的物品放錯了（要把${name}放在${where}）`);
      if (good.length < count)
        tips.push(
          `${where}要有 ${count} ${unit}${name}，現在只有 ${good.length} ${unit}`
        );
      else if (good.length > count)
        tips.push(`多放了 ${good.length - count} ${unit}${name}`);
      this.feedbackInfo = false;
      this.feedback = `${tips.join("；")}。`;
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
  align-items: center;
  gap: 0.35rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.question {
  margin: 0;
  padding: 0.2rem 1.4rem;
  font-size: 1.7rem;
  font-weight: $font-bold;
  color: #0d47a1;
  background-color: #ffffff;
  border-radius: 14px;
}

.stage {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  justify-content: center;
}

.scene {
  height: 100%;
  max-width: 100%;
  touch-action: none;
  user-select: none;
}

.stack {
  cursor: grab;

  &--empty {
    opacity: 0.4;
    cursor: default;
  }

  &__name {
    font-size: 20px;
    font-weight: 700;
    fill: #3e2723;
  }

  &__left {
    font-size: 16px;
    font-weight: 700;
    fill: #8d6e63;
  }
}

.item {
  cursor: grab;

  &--lifted {
    opacity: 0.3;
  }
}

.ghost {
  pointer-events: none;
  filter: drop-shadow(0 4px 4px rgba(0, 0, 0, 0.35));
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
