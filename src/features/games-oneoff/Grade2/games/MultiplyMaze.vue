<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 題目：a × b ＝ □，走到正確答案後填上 -->
      <div class="question">
        <!-- 選填 gameData.text：文字題（例如估算），答案框接在後面 -->
        <span v-if="gameData.text" class="question__text" data-question-text>
          {{ gameData.text }}
        </span>
        <template v-else>
          <span class="question__num">{{ gameData.a }}</span>
          <span class="question__sign">×</span>
          <span class="question__num">{{ gameData.b }}</span>
          <span class="question__sign">＝</span>
        </template>
        <span
          class="question__slot"
          :class="{ 'question__slot--done': status === 'correct' }"
          data-slot
        >
          {{ status === "correct" ? gameData.answer : "" }}
        </span>
        <!-- 愛心：碰到小幽靈扣一顆，遊戲照常進行 -->
        <span class="hearts" :class="{ 'hearts--hit': hitFlash }" data-hearts>
          <span
            v-for="k in MAX_HEARTS"
            :key="k"
            class="hearts__one"
            :class="{ 'hearts__one--lost': k > hearts }"
            >❤</span
          >
        </span>
      </div>
      <p v-if="hintText" class="tip">{{ hintText }}</p>

      <div class="play">
        <div class="board-wrap">
          <MazeBoard v-if="level" :tiles="level.tiles">
            <rect
              :x="level.start[0] + 0.12"
              :y="level.start[1] + 0.12"
              width="0.76"
              height="0.76"
              rx="0.2"
              fill="#b2ebf2"
            />
            <MazeAnswerZone
              v-for="zone in zones"
              :key="zone.id"
              :symbol="String(zone.value)"
              :x="zone.x"
              :y="zone.y"
              :fill="zone.color"
              :font-size="fontSizeOf(zone.value)"
              :state="zoneState(zone)"
            />
            <MazeEnemy
              v-for="(enemy, k) in enemies"
              :key="`enemy-${k}`"
              :x="enemy.x"
              :y="enemy.y"
              :facing="enemy.dir"
              :color="ENEMY_COLORS[k % ENEMY_COLORS.length]"
              :move-ms="ENEMY_MS - 60"
            />
            <MazePlayer
              :class="{ 'player--hurt': invincible }"
              :x="player[0]"
              :y="player[1]"
              :facing="facing"
              :move-ms="MOVE_MS"
            />
          </MazeBoard>

          <!-- 開始前的操作提示 -->
          <div v-if="status === 'ready'" class="overlay">
            <p class="overlay__text">
              用方向鍵（或右邊的按鈕）帶小精靈，走到正確的答案！<br />小心小幽靈，碰到會扣一顆愛心喔！
            </p>
            <button
              type="button"
              class="overlay__btn"
              data-start
              @click="begin"
            >
              開始
            </button>
          </div>
          <!-- 走錯：停止操作，可以再試一次 -->
          <div v-if="status === 'wrong'" class="overlay overlay--wrong">
            <p v-if="gameData.text" class="overlay__text">
              走錯了！{{ hitValue }} 不是最接近的數，<br />{{
                gameConfig.WrongHint || "再想一想，再試一次。"
              }}
            </p>
            <p v-else class="overlay__text">
              走錯了！{{ gameData.a }} × {{ gameData.b }} 不是
              {{ hitValue }}，<br />想一想 {{ gameData.a }} 的乘法再試一次。
            </p>
            <button
              type="button"
              class="overlay__btn"
              data-retry
              @click="retry"
            >
              再試一次
            </button>
          </div>
        </div>

        <!-- 平板／觸控用的方向鍵：按住會一直走 -->
        <div class="pad" aria-label="方向鍵">
          <button
            v-for="btn in PAD"
            :key="btn.dir"
            type="button"
            class="pad__btn"
            :class="`pad__btn--${btn.dir}`"
            :data-dir="btn.dir"
            :aria-label="btn.label"
            @pointerdown.prevent="padDown(btn.dir, $event)"
            @pointerup="padUp(btn.dir)"
            @pointercancel="padUp(btn.dir)"
            @pointerleave="padUp(btn.dir)"
          >
            {{ btn.icon }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import MazeBoard from "../../Grade4/games/Maze/MazeBoard.vue";
import MazeAnswerZone from "../../Grade4/games/Maze/MazeAnswerZone.vue";
import MazePlayer from "../../Grade4/games/Maze/MazePlayer.vue";
import MazeEnemy from "../../Grade4/games/Maze/MazeEnemy.vue";
import {
  DIRS,
  walkable,
  distances,
  makeLevel,
  reshuffleZones,
} from "../../Grade4/games/Maze/maze.js";

const KEYS = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};
const PAD = [
  { dir: "up", icon: "▲", label: "往上" },
  { dir: "left", icon: "◀", label: "往左" },
  { dir: "right", icon: "▶", label: "往右" },
  { dir: "down", icon: "▼", label: "往下" },
];
// 迷宮大小：7 × 5 個房間（15 × 11 格），四個答案區
const ROOMS = [7, 5];
const ZONE_COUNT = 4;
const MOVE_MS = 130;
const SHOW_MS = 900;
// 小幽靈：兩隻，比小精靈慢，在通道上隨機遊走（盡量不回頭），不會走進答案區
const ENEMY_COUNT = 2;
const ENEMY_MS = 420;
const ENEMY_COLORS = ["#f48fb1", "#80cbc4"];
const ENEMY_MIN_DIST = 6;
// 每題愛心數；被碰到後幾毫秒內不會再扣
const MAX_HEARTS = 3;
const INVINCIBLE_MS = 1500;
// 四個答案區各一個顏色（不代表對錯）
const ZONE_COLORS = ["#ef6c00", "#2e7d32", "#c2185b", "#1565c0"];

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 迷宮選答共用版型（MA2056、MA2065、MA2066 乘法；MA2123 估算）
// 題目 { code, a, b, answer, distractors[3] }；選填 text：改顯示文字題（不顯示 a × b），
// 走錯的提示可用 GameConfig.WrongHint；正解與 3 個干擾項隨機放在 4 個不同的死路盡頭
// 方向鍵／WASD／畫面方向鈕移動，碰到牆走不過去；走進答案區才判定：
// 對了填上答案並換題，錯了停下來顯示提示，按「再試一次」回起點、答案區重新洗牌
// 沿用四年級迷宮（MA4076）的地圖、角色、小幽靈與答案區元件：
// 兩隻小幽靈在通道上遊走，碰到扣一顆愛心（每題 3 顆），遊戲不暫停、不結束
export default {
  name: "MultiplyMaze",
  components: { MazeBoard, MazeAnswerZone, MazePlayer, MazeEnemy },
  props: {
    gameData: { type: Object, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      PAD,
      MOVE_MS,
      ENEMY_MS,
      ENEMY_COLORS,
      MAX_HEARTS,
      enemies: [],
      enemyTimer: null,
      hearts: MAX_HEARTS,
      invincible: false,
      invincibleTimer: null,
      hitFlash: false,
      level: null,
      zones: [],
      player: [0, 0],
      facing: "down",
      // ready：還沒開始；playing：走迷宮中；correct／wrong：已判定，停止操作
      status: "ready",
      hitValue: null,
      // 走到的答案區（用位置編號辨識，干擾項數字重複時也分得開）
      hitZone: null,
      held: [],
      moving: false,
      timer: null,
      advanceTimer: null,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "帶小精靈到正確的乘法答案";
    },
    hintText() {
      return this.gameConfig?.Hint || "";
    },
    options() {
      return [this.gameData.answer, ...this.gameData.distractors];
    },
  },
  created() {
    this.newLevel();
    emitter.on("submitAnswer", this.onSubmit);
  },
  mounted() {
    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.releaseAll);
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.onSubmit);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.releaseAll);
    this.releaseAll();
    this.stopEnemies();
    clearTimeout(this.advanceTimer);
    clearTimeout(this.invincibleTimer);
  },
  methods: {
    newLevel() {
      this.level = makeLevel(ROOMS[0], ROOMS[1], ZONE_COUNT);
      this.placeZones(this.level.zones);
      this.player = [...this.level.start];
      this.spawnEnemies();
    },
    // 小幽靈放在離起點夠遠、不是答案區的通道上
    spawnEnemies() {
      const { tiles, start } = this.level;
      const dist = distances(tiles, start[0], start[1]);
      const cells = Object.entries(dist)
        .filter(([, d]) => d >= ENEMY_MIN_DIST)
        .map(([k]) => k.split(",").map(Number))
        .filter(([x, y]) => !this.isZone(x, y));
      this.enemies = shuffle(cells)
        .slice(0, ENEMY_COUNT)
        .map(([x, y]) => ({ x, y, dir: "down" }));
    },
    isZone(x, y) {
      return this.zones.some((z) => z.x === x && z.y === y);
    },
    startEnemies() {
      this.stopEnemies();
      this.enemyTimer = setInterval(this.moveEnemies, ENEMY_MS);
    },
    stopEnemies() {
      clearInterval(this.enemyTimer);
      this.enemyTimer = null;
    },
    moveEnemies() {
      if (this.status !== "playing") return;
      const { tiles } = this.level;
      const back = { up: "down", down: "up", left: "right", right: "left" };
      this.enemies = this.enemies.map((e) => {
        const options = Object.keys(DIRS).filter((d) => {
          const nx = e.x + DIRS[d][0];
          const ny = e.y + DIRS[d][1];
          return walkable(tiles, nx, ny) && !this.isZone(nx, ny);
        });
        if (!options.length) return e;
        const forward = options.filter((d) => d !== back[e.dir]);
        const pool = forward.length ? forward : options;
        const dir = pool[Math.floor(Math.random() * pool.length)];
        return {
          x: e.x + DIRS[dir][0],
          y: e.y + DIRS[dir][1],
          dir,
          px: e.x,
          py: e.y,
        };
      });
      this.checkHit();
    },
    // 碰到（同一格，或和小精靈互換位置）就扣一顆愛心；不暫停、不結束
    checkHit(prev = null) {
      if (this.invincible || this.status !== "playing") return;
      const [x, y] = this.player;
      const hit = this.enemies.some(
        (e) =>
          (e.x === x && e.y === y) ||
          (e.px === x &&
            e.py === y &&
            prev &&
            e.x === prev[0] &&
            e.y === prev[1])
      );
      if (!hit) return;
      if (this.hearts > 0) this.hearts -= 1;
      this.invincible = true;
      this.hitFlash = true;
      clearTimeout(this.invincibleTimer);
      this.invincibleTimer = setTimeout(() => {
        this.invincible = false;
        this.hitFlash = false;
      }, INVINCIBLE_MS);
    },
    placeZones(cells) {
      const values = shuffle(this.options);
      this.zones = cells.map(([x, y], k) => ({
        id: k,
        x,
        y,
        value: values[k],
        color: ZONE_COLORS[k],
      }));
    },
    fontSizeOf(value) {
      const len = String(value).length;
      if (len >= 4) return 0.36;
      return len === 3 ? 0.46 : len === 2 ? 0.66 : 0.72;
    },
    zoneState(zone) {
      if (zone.id !== this.hitZone) return "";
      return this.status === "correct" ? "hit" : "wrong";
    },
    begin() {
      if (this.status !== "ready") return;
      this.status = "playing";
      this.startEnemies();
    },
    // 再試一次：回起點，答案區換位置（正解一定換到別的地方）
    retry() {
      this.releaseAll();
      const before = this.zones.find((z) => z.value === this.gameData.answer);
      let cells = null;
      let tries = 0;
      do {
        cells = reshuffleZones(this.level.tiles, this.level.start, ZONE_COUNT);
        if (cells) this.placeZones(cells);
        tries += 1;
      } while (
        cells &&
        tries < 20 &&
        this.zones.some(
          (z) =>
            z.value === this.gameData.answer &&
            z.x === before.x &&
            z.y === before.y
        )
      );
      if (!cells || tries >= 20) this.newLevel();
      this.player = [...this.level.start];
      this.spawnEnemies();
      this.facing = "down";
      this.hitValue = null;
      this.hitZone = null;
      this.status = "playing";
      this.startEnemies();
    },
    onSubmit() {
      // 這個單元用走的作答；按送出答案時就開始
      if (this.status === "ready") this.begin();
    },
    onKeyDown(event) {
      if (event.target?.closest?.("input, textarea, [contenteditable]")) return;
      const dir = KEYS[event.key] || KEYS[event.key?.toLowerCase?.()];
      if (!dir) return;
      // 方向鍵不要捲動頁面
      event.preventDefault();
      if (event.repeat) return;
      if (this.status === "ready") this.begin();
      this.hold(dir);
    },
    onKeyUp(event) {
      const dir = KEYS[event.key] || KEYS[event.key?.toLowerCase?.()];
      if (dir) this.release(dir);
    },
    padDown(dir, event) {
      event.currentTarget.setPointerCapture?.(event.pointerId);
      if (this.status === "ready") this.begin();
      this.hold(dir);
    },
    padUp(dir) {
      this.release(dir);
    },
    hold(dir) {
      this.held = [...this.held.filter((d) => d !== dir), dir];
      this.step();
    },
    release(dir) {
      this.held = this.held.filter((d) => d !== dir);
    },
    releaseAll() {
      this.held = [];
      clearTimeout(this.timer);
      this.timer = null;
      this.moving = false;
    },
    // 走一格；方向鍵還按著就繼續走
    step() {
      if (this.status !== "playing" || this.moving || !this.held.length) return;
      const dir = this.held[this.held.length - 1];
      const [dx, dy] = DIRS[dir];
      this.facing = dir;
      const nx = this.player[0] + dx;
      const ny = this.player[1] + dy;
      if (!walkable(this.level.tiles, nx, ny)) return;
      const prev = this.player;
      this.player = [nx, ny];
      this.checkHit(prev);
      this.moving = true;
      this.timer = setTimeout(() => {
        this.moving = false;
        this.timer = null;
        // 角色完全走進格子後才判定
        const zone = this.zones.find((z) => z.x === nx && z.y === ny);
        if (zone) this.judge(zone);
        else this.step();
      }, MOVE_MS);
    },
    judge(zone) {
      if (this.status !== "playing") return;
      this.releaseAll();
      this.hitValue = zone.value;
      this.hitZone = zone.id;
      const { code, a, b, answer, text } = this.gameData;
      const isCorrect = zone.value === answer;
      const question = text
        ? `${text}（正解 ${answer}`
        : `${a}×${b}＝${answer}（`;
      this.$emit("add-record", [
        `${code} ${question}${text ? "；" : ""}選項：${this.options.join("、")}）`,
        `走到 ${zone.value}`,
        isCorrect ? "正確" : "錯誤",
      ]);
      this.stopEnemies();
      if (isCorrect) {
        this.status = "correct";
        this.$emit("play-effect", "CorrectSound");
        this.advanceTimer = setTimeout(
          () => this.$emit("next-question"),
          SHOW_MS
        );
      } else {
        this.status = "wrong";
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
  gap: 0.4rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small $padding--medium;
}

.question {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.2rem 2rem;
  background-color: #ffffff;
  border-radius: 18px;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.1);

  &__num {
    font-size: 2.6rem;
    font-weight: $font-bold;
    color: #0d47a1;
  }

  &__sign {
    font-size: 2.4rem;
    font-weight: $font-bold;
    color: #333333;
  }

  &__text {
    font-size: 2.1rem;
    font-weight: $font-bold;
    color: #0d47a1;
  }

  &__slot {
    min-width: 4rem;
    height: 3.4rem;
    padding: 0 0.3rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2.4rem;
    font-weight: $font-bold;
    color: #2e7d32;
    border: 4px dashed #ab47bc;
    border-radius: 12px;

    &--done {
      border-style: solid;
      border-color: #43a047;
      background-color: #e8f5e9;
    }
  }
}

.hearts {
  margin-left: 1rem;
  display: flex;
  gap: 0.15rem;
  font-size: 1.8rem;

  &__one {
    color: #e53935;
    transition:
      color 0.2s,
      transform 0.2s;

    &--lost {
      color: #cfd8dc;
      transform: scale(0.85);
    }
  }

  &--hit {
    animation: hearts-shake 0.4s;
  }
}

@keyframes hearts-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-6px);
  }
  75% {
    transform: translateX(6px);
  }
}

// 被碰到後閃爍（無敵時間）
.player--hurt {
  animation: player-blink 0.25s steps(2) infinite;
}

@keyframes player-blink {
  50% {
    opacity: 0.25;
  }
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
  align-items: center;
  justify-content: center;
  gap: 1.2rem;
}

.board-wrap {
  position: relative;
  height: 100%;
  aspect-ratio: 15 / 11;
  max-width: calc(100% - 11rem);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 4px 0 rgba(0, 0, 0, 0.12);
}

.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  background-color: rgba(255, 255, 255, 0.82);

  &--wrong {
    background-color: rgba(255, 235, 238, 0.9);
  }

  &__text {
    max-width: 85%;
    margin: 0;
    text-align: center;
    font-size: 1.6rem;
    font-weight: $font-bold;
    line-height: 1.5;
    color: #4e342e;
  }

  &__btn {
    padding: 0.5rem 2rem;
    font-size: 1.6rem;
    font-weight: $font-bold;
    color: #ffffff;
    background-color: #43a047;
    border: none;
    border-radius: 14px;
    box-shadow: 0 4px 0 #2e7d32;
    cursor: pointer;
  }
}

.pad {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(3, 3.4rem);
  grid-template-rows: repeat(3, 3.4rem);
  gap: 0.3rem;

  &__btn {
    font-size: 1.5rem;
    color: #ffffff;
    background-color: #7e57c2;
    border: none;
    border-radius: 12px;
    box-shadow: 0 3px 0 #512da8;
    cursor: pointer;
    touch-action: none;
    user-select: none;

    &:active {
      background-color: #5e35b1;
    }

    &--up {
      grid-column: 2;
      grid-row: 1;
    }

    &--left {
      grid-column: 1;
      grid-row: 2;
    }

    &--right {
      grid-column: 3;
      grid-row: 2;
    }

    &--down {
      grid-column: 2;
      grid-row: 3;
    }
  }
}

@media (max-width: 1100px), (max-height: 760px) {
  .question {
    &__num {
      font-size: 2.2rem;
    }

    &__text {
      font-size: 1.7rem;
    }

    &__slot {
      height: 2.9rem;
      font-size: 2rem;
    }
  }

  .pad {
    grid-template-columns: repeat(3, 2.9rem);
    grid-template-rows: repeat(3, 2.9rem);
  }

  .overlay__text {
    font-size: 1.35rem;
  }
}
</style>
