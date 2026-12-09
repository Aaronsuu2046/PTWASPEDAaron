<template>
  <!-- 封閉或有缺口的圖形；所有圖形同一種顏色、不填色，不用顏色暗示答案 -->
  <svg
    viewBox="-60 -60 120 120"
    class="perimeter-shape"
    :data-shape="shape"
    :data-closed="closed"
  >
    <path
      :d="d"
      fill="none"
      :stroke="color"
      stroke-width="7"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<script>
const STEPS = 72;

// 沿直線邊取點（讓直線邊中間也能挖缺口）
function polygon(corners) {
  const pts = [];
  const per = Math.ceil(STEPS / corners.length);
  corners.forEach((a, k) => {
    const b = corners[(k + 1) % corners.length];
    for (let i = 0; i < per; i += 1) {
      const t = i / per;
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return pts;
}

function curve(r) {
  return Array.from({ length: STEPS }, (_, i) => {
    const t = (i / STEPS) * Math.PI * 2;
    const [x, y] = r(t);
    return [x, y];
  });
}

function star(points, outer, inner) {
  const corners = [];
  for (let k = 0; k < points * 2; k += 1) {
    const a = -Math.PI / 2 + (k * Math.PI) / points;
    const r = k % 2 ? inner : outer;
    corners.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return polygon(corners);
}

// 每個圖形：外框上依序的點；gap 是缺口的位置（0～1，沿外框的比例）
export const SHAPES = {
  rect: {
    name: "長方形",
    pts: () =>
      polygon([
        [-48, -32],
        [48, -32],
        [48, 32],
        [-48, 32],
      ]),
    gap: 0.08,
  },
  square: {
    name: "正方形",
    pts: () =>
      polygon([
        [-40, -40],
        [40, -40],
        [40, 40],
        [-40, 40],
      ]),
    gap: 0.6,
  },
  triangle: {
    name: "三角形",
    pts: () =>
      polygon([
        [0, -46],
        [48, 38],
        [-48, 38],
      ]),
    gap: 0.45,
  },
  circle: {
    name: "圓形",
    pts: () => curve((t) => [44 * Math.cos(t), 44 * Math.sin(t)]),
    gap: 0.1,
  },
  oval: {
    name: "橢圓形",
    pts: () => curve((t) => [50 * Math.cos(t), 32 * Math.sin(t)]),
    gap: 0.7,
  },
  star: { name: "星形", pts: () => star(5, 50, 22), gap: 0.3 },
  heart: {
    name: "愛心",
    pts: () =>
      curve((t) => [
        2.9 * 16 * Math.sin(t) ** 3,
        -2.9 *
          (13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t)) +
          4,
      ]),
    gap: 0.25,
  },
  blob: {
    name: "不規則圖形",
    pts: () =>
      curve((t) => {
        const r = 38 + 8 * Math.sin(3 * t) + 5 * Math.cos(5 * t + 1);
        return [r * Math.cos(t), r * Math.sin(t)];
      }),
    gap: 0.55,
  },
  pentagon: {
    name: "五邊形",
    pts: () =>
      polygon(
        Array.from({ length: 5 }, (_, k) => {
          const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
          return [46 * Math.cos(a), 46 * Math.sin(a)];
        })
      ),
    gap: 0.35,
  },
};

// 缺口約佔外框的 16%
const GAP_PART = 0.16;

// 周界題卡的圖形（MA2133）
export default {
  name: "PerimeterShape",
  props: {
    shape: { type: String, required: true },
    // true：外框完整閉合（有周界）；false：留一個缺口（沒有周界）
    closed: { type: Boolean, default: true },
    color: { type: String, default: "#1565c0" },
  },
  computed: {
    d() {
      const def = SHAPES[this.shape];
      const pts = def.pts();
      const fmt = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
      if (this.closed) return `M${pts.map(fmt).join(" L")} Z`;
      // 從缺口後面開始畫一圈，到缺口前停下
      const n = pts.length;
      const start = Math.round(def.gap * n);
      const skip = Math.max(3, Math.round(GAP_PART * n));
      const kept = Array.from(
        { length: n - skip },
        (_, i) => pts[(start + skip + i) % n]
      );
      return `M${kept.map(fmt).join(" L")}`;
    },
  },
};
</script>

<style scoped>
.perimeter-shape {
  width: 100%;
  height: 100%;
}
</style>
