// MA2134 場景：區域的周界（SVG 座標的多邊形）與判定
// 物品以半徑 ITEM_R 的圓當輪廓；判定都在 SVG 座標計算，畫面怎麼縮放結果都一樣

export const ITEM_R = 30;
// 周界線條的一半寬度，算「碰到周界」的容許值
export const TOL = 4;
export const SCENE = { x: 220, y: 10, w: 630, h: 440 };

const CX = SCENE.x + SCENE.w / 2;
const CY = SCENE.y + SCENE.h / 2;

function blob(rx, ry, wobble, steps = 96) {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i / steps) * Math.PI * 2;
    const k = 1 + wobble(t);
    return [
      +(CX + rx * k * Math.cos(t)).toFixed(1),
      +(CY + ry * k * Math.sin(t)).toFixed(1),
    ];
  });
}

export const SCENES = {
  pond: {
    name: "池塘",
    ground: "#a5d6a7",
    fill: "#81d4fa",
    stroke: "#0277bd",
    width: 7,
    points: blob(
      205,
      140,
      (t) => 0.06 * Math.sin(3 * t) + 0.04 * Math.cos(5 * t)
    ),
  },
  rope: {
    name: "紅色繩子",
    ground: "#c5e1a5",
    fill: "none",
    stroke: "#e53935",
    width: 8,
    points: blob(
      210,
      145,
      (t) => 0.08 * Math.sin(2 * t + 1) + 0.05 * Math.cos(4 * t)
    ),
  },
  mat: {
    name: "野餐墊",
    ground: "#aed581",
    fill: "url(#mat-check)",
    stroke: "#c62828",
    width: 6,
    points: [
      [CX - 150, CY - 145],
      [CX + 150, CY - 145],
      [CX + 150, CY + 145],
      [CX - 150, CY + 145],
    ],
  },
  earth: {
    name: "圖形",
    ground: "#fff3e0",
    fill: "#d7a86e",
    stroke: "#6d4c41",
    width: 6,
    points: blob(
      215,
      150,
      (t) => 0.13 * Math.sin(3 * t + 0.5) + 0.07 * Math.cos(5 * t + 1)
    ),
  },
  purple: {
    name: "圖形",
    ground: "#f3e5f5",
    fill: "none",
    stroke: "#8e24aa",
    width: 7,
    points: blob(
      210,
      145,
      (t) => 0.12 * Math.cos(4 * t) + 0.05 * Math.sin(3 * t + 2)
    ),
  },
};

function inside(points, [x, y]) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      hit = !hit;
  }
  return hit;
}

function segDist([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len
    ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len))
    : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// 圓心到周界的帶號距離：在內部為正、外部為負
export function signedDistance(points, p) {
  let d = Infinity;
  for (let i = 0; i < points.length; i += 1)
    d = Math.min(d, segDist(p, points[i], points[(i + 1) % points.length]));
  return inside(points, p) ? d : -d;
}

// 物品（圓心 p、半徑 ITEM_R）是否符合區域：
// 周界：碰到外圍線；內部：可以碰到周界但不能進入外部；外部：可以碰到周界但不能進入內部
export function fitsArea(points, p, area) {
  const d = signedDistance(points, p);
  if (area === "perimeter") return Math.abs(d) <= ITEM_R + TOL;
  if (area === "inside") return d >= ITEM_R - TOL;
  return d <= -(ITEM_R - TOL);
}
