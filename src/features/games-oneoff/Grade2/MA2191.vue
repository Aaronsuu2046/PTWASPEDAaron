<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <p class="tip" data-hint>💡 {{ hintText }}</p>
      <p class="question" data-question>
        哪一條線可以把{{ gameData.name }}平分成 2 份？用菜刀選一條線。
      </p>

      <div class="scene-wrap">
        <svg
          ref="svg"
          class="scene"
          :viewBox="`${-PAD} ${-PAD} ${W + PAD * 2} ${H + PAD * 2}`"
          :data-item="gameData.item"
          @pointermove="onMove"
          @pointerleave="onLeave"
          @pointerdown="onDown"
        >
          <defs>
            <clipPath :id="`${uid}-a`">
              <polygon :points="halfPlane(1)" />
            </clipPath>
            <clipPath :id="`${uid}-b`">
              <polygon :points="halfPlane(-1)" />
            </clipPath>
          </defs>

          <!-- 完整的圖；切開時換成兩片 -->
          <image
            v-if="!cutting"
            :href="img(gameData.item)"
            x="0"
            y="0"
            :width="W"
            :height="H"
            data-whole
          />
          <template v-else>
            <g
              class="piece"
              :style="pieceStyle(1)"
              :clip-path="`url(#${uid}-a)`"
              data-piece="a"
            >
              <image
                :href="img(gameData.item)"
                x="0"
                y="0"
                :width="W"
                :height="H"
              />
            </g>
            <g
              class="piece"
              :style="pieceStyle(-1)"
              :clip-path="`url(#${uid}-b)`"
              data-piece="b"
            >
              <image
                :href="img(gameData.item)"
                x="0"
                y="0"
                :width="W"
                :height="H"
              />
            </g>
          </template>

          <!-- 兩條候選切線 -->
          <g v-if="!cutting">
            <line
              v-for="(opt, i) in options"
              :key="i"
              :x1="opt.line[0][0]"
              :y1="opt.line[0][1]"
              :x2="opt.line[1][0]"
              :y2="opt.line[1][1]"
              class="cut"
              :class="{ 'cut--hot': hot === i }"
              :data-line="i"
              :data-equal="opt.equal"
            />
          </g>

          <!-- 菜刀（選線工具）：吸附在最近的線上 -->
          <g
            v-if="hot !== null && !cutting"
            :transform="`translate(${knife.x - 120 * KS}, ${knife.y - 70 * KS}) scale(${KS})`"
            class="knife"
          >
            <image
              :href="img('cut-selector')"
              x="0"
              y="0"
              :width="W"
              :height="H"
            />
          </g>
          <g v-if="hot !== null && !cutting" class="pick-label">
            <rect
              :x="knife.x - 34"
              :y="knife.y + 10"
              width="68"
              height="20"
              rx="8"
            />
            <text :x="knife.x" :y="knife.y + 25" text-anchor="middle">
              我選這條
            </text>
          </g>
        </svg>
      </div>

      <p
        class="feedback"
        :class="{
          'feedback--ok': result === 'ok',
          'feedback--bad': result === 'bad',
        }"
        data-feedback
      >
        {{ feedbackText }}
      </p>
    </div>
  </div>
</template>

<script>
import { getGameAssets } from "@/lib/get-assets.js";

const W = 240;
const H = 180;
const PAD = 20;
// 靠近線多少（SVG 單位）就吸附
const SNAP = 16;
const KS = 0.32;
const SPLIT = 14;
const SHOW_MS = 1500;
let uidSeq = 0;

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 點到線段的距離
function distToSeg(px, py, [[x1, y1], [x2, y2]]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(
    0,
    Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy))
  );
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { d: Math.hypot(px - cx, py - cy), x: cx, y: cy };
}

// 平分成 2 份－選取切線
// 題目 { code, item, name, lines: [{ line: [[x1,y1],[x2,y2]], equal }×2] }（座標用共用的 240×180，選項順序洗牌）
// 菜刀靠近時吸附到最近的線並高亮「我選這條」（交點附近只選距離最近的一條）；點選就沿同一條線用 clipPath 切成兩片、
// 沿法向分開。正確（等面積）進下一關；錯誤顯示兩片大小不同，之後組回原圖可立即重試
export default {
  name: "MA2191",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    uidSeq += 1;
    return {
      W,
      H,
      PAD,
      KS,
      uid: `ma2191-${uidSeq}`,
      options: shuffle(this.gameData.lines),
      hot: null,
      knife: { x: 0, y: 0 },
      chosen: null,
      cutting: false,
      apart: false,
      result: null,
      answered: false,
    };
  },
  computed: {
    gameIntroText() {
      return (
        this.introText?.Content ||
        "把一個物品分成2份，看看是不是每一份都一樣大。"
      );
    },
    hintText() {
      return this.gameConfig?.Hint || "平分就是每個人分到的一樣多。";
    },
    chosenLine() {
      return this.chosen === null ? null : this.options[this.chosen].line;
    },
    normal() {
      const l = this.chosenLine;
      if (!l) return [0, 0];
      const dx = l[1][0] - l[0][0];
      const dy = l[1][1] - l[0][1];
      const len = Math.hypot(dx, dy);
      return [-dy / len, dx / len];
    },
    feedbackText() {
      if (this.result === "ok") return "平分了！兩份一樣大。";
      if (this.result === "bad") return "兩份不一樣大，再選另一條線試試看。";
      return "把菜刀移到線上，點一下就切開。";
    },
  },
  beforeUnmount() {
    clearTimeout(this.timer);
    clearTimeout(this.timer2);
  },
  methods: {
    img(name) {
      return getGameAssets("MA2191", `${name}.svg`);
    },
    toSvg(e) {
      const svg = this.$refs.svg;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse());
    },
    // 最近的線（在吸附距離內）
    nearest(p) {
      let best = null;
      this.options.forEach((opt, i) => {
        const r = distToSeg(p.x, p.y, opt.line);
        if (r.d <= SNAP && (!best || r.d < best.d)) best = { i, ...r };
      });
      return best;
    },
    onMove(e) {
      if (this.cutting || this.answered) return;
      const best = this.nearest(this.toSvg(e));
      this.hot = best ? best.i : null;
      if (best) this.knife = { x: best.x, y: best.y };
    },
    onLeave() {
      if (!this.cutting) this.hot = null;
    },
    onDown(e) {
      if (this.cutting || this.answered) return;
      const best = this.nearest(this.toSvg(e));
      if (!best) return;
      this.hot = best.i;
      this.knife = { x: best.x, y: best.y };
      this.cut(best.i);
    },
    // 半平面多邊形：線的一側（side = ±1）
    halfPlane(side) {
      const l = this.chosenLine;
      if (!l) return "";
      const [[x1, y1], [x2, y2]] = l;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const ux = (dx / len) * 1000;
      const uy = (dy / len) * 1000;
      const nx = this.normal[0] * 1000 * side;
      const ny = this.normal[1] * 1000 * side;
      const pts = [
        [x1 - ux, y1 - uy],
        [x2 + ux, y2 + uy],
        [x2 + ux + nx, y2 + uy + ny],
        [x1 - ux + nx, y1 - uy + ny],
      ];
      return pts.map((q) => q.join(",")).join(" ");
    },
    pieceStyle(side) {
      if (!this.apart) return { transform: "translate(0px, 0px)" };
      const [nx, ny] = this.normal;
      return {
        transform: `translate(${nx * SPLIT * side}px, ${ny * SPLIT * side}px)`,
      };
    },
    cut(i) {
      this.chosen = i;
      this.cutting = true;
      this.apart = false;
      const opt = this.options[i];
      const isCorrect = opt.equal;
      this.$emit("add-record", [
        `${this.gameData.code} ${this.gameData.name}：選出平分的線`,
        isCorrect ? "平分的線（兩份一樣大）" : "沒有平分的線（兩份不一樣大）",
        isCorrect ? "正確" : "錯誤",
      ]);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          this.apart = true;
        })
      );
      this.result = isCorrect ? "ok" : "bad";
      this.$emit("play-effect", isCorrect ? "CorrectSound" : "WrongSound");
      if (isCorrect) {
        this.answered = true;
        this.timer = setTimeout(() => this.$emit("next-question"), SHOW_MS);
        return;
      }
      // 錯誤：顯示一下再組回原圖，可立即重試
      this.timer = setTimeout(() => {
        this.apart = false;
        this.timer2 = setTimeout(() => {
          this.cutting = false;
          this.chosen = null;
          this.hot = null;
          this.result = null;
        }, 450);
      }, SHOW_MS);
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
  padding: 0.4rem 0.8rem;
}

.tip {
  margin: 0;
  font-size: 1.15rem;
  font-weight: $font-bold;
  color: #5d4037;
  background: #fff59d;
  border-radius: 999px;
  padding: 0.05rem 0.9rem;
}

.question {
  margin: 0;
  font-size: 1.6rem;
  font-weight: $font-bold;
  color: #4e342e;
}

.scene-wrap {
  flex: 1;
  min-height: 0;
  width: 100%;
  background: #ffffff;
  border-radius: 18px;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.08);
}

.scene {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  user-select: none;
  cursor: pointer;
}

.cut {
  stroke: #546e7a;
  stroke-width: 3;
  stroke-dasharray: 8 6;
  stroke-linecap: round;

  &--hot {
    stroke: #e53935;
    stroke-width: 5;
    stroke-dasharray: none;
  }
}

.piece {
  transition: transform 0.45s ease;
}

.knife {
  pointer-events: none;
}

.pick-label {
  pointer-events: none;

  rect {
    fill: #fff59d;
    stroke: #f9a825;
    stroke-width: 1.5;
  }

  text {
    font-size: 11px;
    font-weight: 800;
    fill: #4e342e;
  }
}

.feedback {
  margin: 0;
  padding: 0.2rem 1rem;
  font-size: 1.3rem;
  font-weight: $font-bold;
  color: #5d4037;
  background-color: #fff8e1;
  border-radius: 12px;

  &--ok {
    color: #2e7d32;
    background-color: #e8f5e9;
  }

  &--bad {
    color: #c62828;
    background-color: #ffebee;
  }
}
</style>
