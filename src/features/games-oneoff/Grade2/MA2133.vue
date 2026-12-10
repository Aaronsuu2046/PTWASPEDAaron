<template>
  <div class="outer-container">
    <div class="title">
      <p>{{ gameIntroText }}</p>
    </div>

    <div class="game-area">
      <!-- 木牌：時間、分數、愛心 -->
      <div class="status" :style="{ backgroundImage: `url(${ASSETS.board})` }">
        <span class="status__item" data-score>
          有周界 <strong>{{ hits }}</strong> / {{ passScore }}
        </span>
      </div>

      <div
        class="field"
        :style="{ backgroundImage: `url(${ASSETS.background})` }"
      >
        <div
          v-for="(pos, i) in holePositions"
          :key="i"
          class="hole"
          :style="{ left: `${pos.x}%`, top: `${pos.y}%`, zIndex: pos.z }"
        >
          <!-- 洞口以上才看得到：地鼠頭頂著題卡一起升起、落下 -->
          <div class="hole__window">
            <button
              v-if="holes[i]"
              :key="holes[i].key"
              type="button"
              class="mole"
              :class="{
                'mole--up': holes[i].up,
                'mole--hit': holes[i].result === 'hit',
                'mole--miss': holes[i].result === 'miss',
              }"
              :data-hole="i"
              :data-closed="holes[i].item.closed"
              :aria-label="`題卡 ${i + 1}`"
              @pointerdown.prevent="whack(i)"
            >
              <span class="mole__card">
                <img
                  :src="imageOf(holes[i].item.file)"
                  :alt="holes[i].item.file"
                  class="mole__shape"
                  :data-file="holes[i].item.file"
                  draggable="false"
                />
                <span v-if="holes[i].result === 'hit'" class="mole__mark"
                  >✔</span
                >
                <span
                  v-if="holes[i].result === 'miss'"
                  class="mole__mark mole__mark--x"
                  >✘</span
                >
              </span>
              <img
                :src="ASSETS.mole"
                alt=""
                class="mole__body"
                draggable="false"
              />
            </button>
          </div>
          <img
            :src="ASSETS.hole"
            alt=""
            class="hole__mound"
            draggable="false"
          />
        </div>

        <!-- 開始／結束面板 -->
        <div v-if="phase === 'ready' || phase === 'done'" class="panel">
          <template v-if="phase === 'ready'">
            <p class="panel__title">打擊有周界的地鼠！</p>
            <p class="panel__text">
              {{ paceText }}。點一下外框沒有缺口的圖形，打到
              {{ passScore }} 個就過關。
            </p>
            <button type="button" class="panel__btn" @click="startRound">
              開始
            </button>
          </template>
          <template v-else>
            <p class="panel__title">過關了！</p>
            <p class="panel__text">
              打到 {{ hits }} 個有周界的圖形，點錯 {{ misses }} 次。
            </p>
          </template>
        </div>
      </div>
      <p class="hint" :class="{ 'hint--wrong': wrongMsg }" data-hint>
        {{ wrongMsg || hintText }}
      </p>
    </div>
  </div>
</template>

<script>
import { subComponentsVerifyAnswer as emitter } from "@/lib/mitt.js";
import { getGameAssets, getSystemEffectAssets } from "@/lib/get-assets.js";

const ASSETS = {
  background: getGameAssets("MA4062", "MA4062_background.png"),
  board: getGameAssets("MA4062", "MA4062_board.png"),
  hole: getGameAssets("MA4062", "MA4062_hole.png"),
  mole: getGameAssets("MA4062", "MA4062_mole.png"),
};
// 土堆左上角位置（%）：後排在上、前排在下且與後排交錯，前排蓋在後排前面
// 土堆寬是草地的 18%（高 27%），放大後兩排仍放得下
// 依該關的洞數選排法（3、4、6 個）
const LAYOUTS = {
  3: [
    { x: 9, y: 58, z: 1 },
    { x: 41, y: 58, z: 1 },
    { x: 73, y: 58, z: 1 },
  ],
  4: [
    { x: 17.7, y: 43, z: 1 },
    { x: 64.3, y: 43, z: 1 },
    { x: 1.5, y: 73, z: 2 },
    { x: 80.5, y: 73, z: 2 },
  ],
  6: [
    { x: 1.5, y: 43, z: 1 },
    { x: 33.9, y: 43, z: 1 },
    { x: 66.3, y: 43, z: 1 },
    { x: 17.7, y: 73, z: 2 },
    { x: 50.1, y: 73, z: 2 },
    { x: 82, y: 73, z: 2 },
  ],
};
const RISE_MS = 300;
// 沒有設定時的節奏（參考 MA3076）：同時最多 2 張，約 1.5～2.2 秒出一張，每張停留 3.5～5 秒
const DEFAULT_PACE = {
  holes: 6,
  maxVisible: 2,
  spawnMs: [1500, 2200],
  stayMs: [3500, 5000],
};
// 打中第 passScore 個有周界的圖形後，等勾勾回饋播完再結束
const FINISH_MS = 600;
const rand = (min, max) => min + Math.random() * (max - min);

// 哪些圖形有周界？－打地鼠（地鼠、土堆、草地沿用 MA4062 的圖與出題節奏）
// 題目 { items: [{ file, closed }] }：正式圖庫 src/assets/games/MA2133/（Y_*＝有周界、N_*＝沒有周界），
// closed＝外框完整閉合（有周界），依來源資料夾分類判分。
// 打中有周界的圖形才累計；打到有缺口的給答錯回饋、不加分；沒有時間限制、不扣愛心。
// 累計打中 passScore 個就停止出題並過關（之後的點擊不會再加分）。
// 每關可設定難度 { holes: 3｜4｜6, maxVisible, spawnMs: [最短, 最長], stayMs: [最短, 最長] }：
// 洞越多、同時出現越多、出現越快、停留越短就越難
export default {
  name: "MA2133",
  props: {
    gameData: { type: Object, required: true },
    gameId: { type: String, required: true },
    gameConfig: { type: Object, default: () => ({}) },
    introText: { type: Object, default: null },
  },
  emits: ["play-effect", "next-question", "add-record"],
  data() {
    return {
      ASSETS,
      holes: [],
      phase: "ready",
      hits: 0,
      misses: 0,
      passed: false,
      wrongMsg: "",
      openStreak: 0,
      keySeq: 0,
    };
  },
  computed: {
    gameIntroText() {
      return this.introText?.Content || "打擊有周界的地鼠";
    },
    hintText() {
      return this.gameConfig?.Hint || "沒有缺口的圖形，就有周界。";
    },
    pace() {
      return { ...DEFAULT_PACE, ...this.gameData };
    },
    holePositions() {
      return LAYOUTS[this.pace.holes] || LAYOUTS[6];
    },
    paceText() {
      const fast = this.pace.stayMs[1] <= 3000;
      return `這一關有 ${this.holePositions.length} 個洞${fast ? "，地鼠跑得比較快" : ""}`;
    },
    passScore() {
      return this.gameConfig?.PassScore ?? 5;
    },
    items() {
      return this.gameData.items;
    },
  },
  created() {
    emitter.on("submitAnswer", this.onSubmit);
    this.timers = new Set();
  },
  beforeUnmount() {
    emitter.off("submitAnswer", this.onSubmit);
    this.clearTimers();
  },
  methods: {
    later(fn, ms) {
      const id = setTimeout(() => {
        this.timers.delete(id);
        fn();
      }, ms);
      this.timers.add(id);
      return id;
    },
    clearTimers() {
      this.timers.forEach((id) => clearTimeout(id));
      this.timers.clear();
    },
    startRound() {
      this.clearTimers();
      this.holes = Array(this.holePositions.length).fill(null);
      this.hits = 0;
      this.misses = 0;
      this.passed = false;
      this.wrongMsg = "";
      this.openStreak = 0;
      this.phase = "playing";
      this.spawn();
    },
    // 隨機找空洞放題卡，隨機停留後縮回；同時最多 pace.maxVisible 張
    spawn() {
      if (this.phase !== "playing") return;
      const visible = this.holes.filter(Boolean).length;
      const empty = this.holes
        .map((h, i) => (h ? -1 : i))
        .filter((i) => i >= 0);
      if (visible < this.pace.maxVisible && empty.length) {
        const index = empty[Math.floor(Math.random() * empty.length)];
        // 稍微偏向有周界；連續 2 張沒有周界後，下一張一定有周界，避免等太久
        const want = this.openStreak >= 2 || Math.random() < 0.6;
        this.openStreak = want ? 0 : this.openStreak + 1;
        const pool = this.items.filter((it) => it.closed === want);
        const list = pool.length ? pool : this.items;
        const item = list[Math.floor(Math.random() * list.length)];
        this.keySeq += 1;
        const key = this.keySeq;
        this.setHole(index, { key, item, result: null, up: false });
        // 先放在洞裡，下一刻再升起，才會有動畫
        this.later(() => this.raise(index, key), 30);
        this.later(
          () => {
            if (!this.holes[index]?.result) this.lower(index, key);
          },
          rand(...this.pace.stayMs)
        );
      }
      this.later(this.spawn, rand(...this.pace.spawnMs));
    },
    raise(index, key) {
      const hole = this.holes[index];
      if (hole?.key === key) this.setHole(index, { ...hole, up: true });
    },
    // 地鼠連同題卡一起縮回洞裡，動畫結束後清空
    lower(index, key) {
      const hole = this.holes[index];
      if (hole?.key !== key) return;
      this.setHole(index, { ...hole, up: false });
      this.later(() => {
        if (this.holes[index]?.key === key) this.setHole(index, null);
      }, RISE_MS);
    },
    setHole(index, value) {
      const next = [...this.holes];
      next[index] = value;
      this.holes = next;
    },
    playSound(name) {
      try {
        const audio = new Audio(getSystemEffectAssets(name));
        audio.play().catch(() => {});
      } catch {
        // 無法播放音效時不影響遊戲
      }
    },
    imageOf(file) {
      return getGameAssets("MA2133", file);
    },
    whack(index) {
      const hole = this.holes[index];
      if (this.phase !== "playing" || !hole || !hole.up || hole.result) return;
      const ok = hole.item.closed;
      this.setHole(index, { ...hole, result: ok ? "hit" : "miss" });
      this.$emit("add-record", [
        `${hole.item.file}：${ok ? "有" : "沒有"}周界`,
        "點擊",
        ok ? "正確" : "錯誤",
      ]);
      if (ok) {
        this.hits += 1;
        this.wrongMsg = "";
        this.playSound("CorrectAnswer.mp3");
      } else {
        this.misses += 1;
        this.wrongMsg = "這個圖形的外框有缺口，沒有周界喔！";
        this.later(() => {
          this.wrongMsg = "";
        }, 2500);
        this.playSound("WrongAnswer.mp3");
      }
      if (ok && this.hits >= this.passScore) {
        // 達標：馬上停掉倒數與出題、鎖住點擊，等勾勾回饋播完就過關（只會觸發一次）
        this.clearTimers();
        this.phase = "finishing";
        this.later(() => this.endRound(), FINISH_MS);
        return;
      }
      this.later(() => this.lower(index, hole.key), 500);
    },
    endRound() {
      if (this.phase !== "playing" && this.phase !== "finishing") return;
      this.clearTimers();
      this.phase = "done";
      this.passed = this.hits >= this.passScore;
      this.later(() => {
        this.holes = Array(this.holePositions.length).fill(null);
      }, 600);
      if (this.passed) {
        this.$emit("play-effect", "CorrectSound");
        this.$emit("next-question");
      } else {
        this.$emit("play-effect", "WrongSound");
      }
    },
    // 側邊欄「送出答案」：還沒開始就開始；進行中不用送出
    onSubmit() {
      if (this.phase === "ready") this.startRound();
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
  gap: 0.5rem;
  background-color: $sub-color;
  border-radius: $border-radius;
  padding: $padding--small;
}

.status {
  flex-shrink: 0;
  width: 20rem;
  height: 4.4rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.2rem;
  padding: 0 2.2rem 0.2rem;
  background-size: 100% 100%;
  background-repeat: no-repeat;
  font-size: 1.3rem;
  font-weight: $font-bold;
  white-space: nowrap;
  color: #4e342e;

  strong {
    font-size: 1.7rem;
    color: #1565c0;
  }
}

// 草地背景（2:1），洞的位置用百分比
.field {
  position: relative;
  flex: 1;
  min-height: 0;
  max-width: 100%;
  aspect-ratio: 2 / 1;
  background-size: 100% 100%;
  border-radius: 20px;
  overflow: hidden;
}

// 一個洞：寬為草地的 18%，高依土堆圖 4:3（= 草地高度的 27%）
.hole {
  position: absolute;
  width: 18%;
  height: 27%;

  &__mound {
    position: absolute;
    inset: 0;
    z-index: 2;
    width: 100%;
    height: 100%;
    pointer-events: none;
    user-select: none;
  }

  // 洞口（土堆圖由上往下 22% 處）以上的可見範圍
  &__window {
    position: absolute;
    left: 0;
    bottom: 78%;
    z-index: 1;
    width: 100%;
    height: 180%;
    overflow: hidden;
  }
}

// 地鼠連同頭上的題卡一起升起、落下
.mole {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding: 0;
  background: none;
  border: none;
  cursor: pointer;
  touch-action: manipulation;
  transform: translateY(100%);
  transition: transform 0.3s ease;

  &--up {
    transform: translateY(0);
  }

  &__card {
    position: relative;
    z-index: 1;
    width: 74%;
    aspect-ratio: 1;
    margin-bottom: -15%;
    padding: 6%;
    background-color: #ffffff;
    border: 5px solid #8d6e63;
    border-radius: 16px;
    box-shadow: 0 4px 0 #6d4c41;
  }

  // 圖片固定在題卡內等比縮放，瘦高的圖不會把題卡撐高
  &__shape {
    position: absolute;
    inset: 8%;
    width: 84%;
    height: 84%;
    object-fit: contain;
    pointer-events: none;
    user-select: none;
  }

  &__body {
    width: 100%;
    display: block;
    pointer-events: none;
    user-select: none;
  }

  &--hit &__card {
    border-color: #43a047;
    box-shadow: 0 0 0 5px #a5d6a7;
  }

  &--miss &__card {
    border-color: #e53935;
    box-shadow: 0 0 0 5px #ffcdd2;
  }

  &__mark {
    position: absolute;
    top: -0.3rem;
    right: 0.1rem;
    font-size: 2rem;
    font-weight: $font-bold;
    color: #2e7d32;

    &--x {
      color: #c62828;
    }
  }
}

.panel {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  padding: 1rem;
  background-color: rgba(255, 255, 255, 0.88);
  border-radius: 20px;

  &__title {
    margin: 0;
    font-size: 2.2rem;
    font-weight: $font-bold;
    color: #e65100;
  }

  &__text {
    margin: 0;
    max-width: 32rem;
    font-size: 1.35rem;
    line-height: 1.5;
    text-align: center;
    color: #333333;
  }

  &__btn {
    padding: 0.6rem 2.4rem;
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

.hint {
  margin: 0;
  padding: 0.1rem 1rem;
  font-size: 1.25rem;
  font-weight: $font-bold;
  color: #6d4c41;
  border-radius: 10px;

  &--wrong {
    color: #c62828;
    background-color: #ffebee;
  }
}

@media (max-width: 1100px) {
  .status {
    width: 18rem;
    height: 3.8rem;
    gap: 0.7rem;
    padding: 0 1.8rem 0.2rem;
    font-size: 1.1rem;

    strong {
      font-size: 1.45rem;
    }
  }

  .mole__card {
    border-width: 3px;
  }

  .mole__mark {
    font-size: 1.6rem;
  }
}
</style>
