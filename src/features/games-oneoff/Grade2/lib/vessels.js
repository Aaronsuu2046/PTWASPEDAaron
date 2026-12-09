// 二年級「容量與重量」的杯子：用內部輪廓計算液面高度
// 座標：原點在杯子底座的正中央，y 向上（畫到 SVG 時再翻成負值）
// profile：杯身內部由下往上的 [高度, 半寬]，相鄰兩點之間是直線；base：杯腳高度（直杯為 0）
// 液量用「圖上的面積」表示：同樣的液量倒進越寬的杯子，液面越低

export const VESSELS = {
  // 矮寬杯
  "short-wide": {
    name: "矮寬杯",
    base: 0,
    profile: [
      [0, 66],
      [96, 74],
    ],
  },
  // 細高直杯
  "tall-straight": {
    name: "細高直杯",
    base: 0,
    profile: [
      [0, 28],
      [200, 31],
    ],
  },
  // 中寬直杯（MA2082 第 3 關）
  "mid-wide": {
    name: "寬直杯",
    base: 0,
    profile: [
      [0, 50],
      [170, 54],
    ],
  },
  // 馬克杯（MA2083；另畫把手）
  mug: {
    name: "馬克杯",
    base: 0,
    profile: [
      [0, 38],
      [100, 38],
    ],
  },
  // 矮玻璃杯（MA2083 1-1：馬克杯倒進去只到一半）
  "short-glass": {
    name: "矮玻璃杯",
    base: 0,
    profile: [
      [0, 46],
      [155, 52],
    ],
  },
  // 窄高玻璃杯（MA2083 2-1：裝不下馬克杯的水，會溢出）
  "narrow-glass": {
    name: "窄高玻璃杯",
    base: 0,
    profile: [
      [0, 22],
      [130, 24],
    ],
  },
  // 寬杯（MA2083 3-1 乙）
  "wide-cup": {
    name: "寬杯",
    base: 0,
    profile: [
      [0, 56],
      [90, 60],
    ],
  },
  // 藍杯（MA2083 4-1 甲）
  "blue-cup": {
    name: "藍杯",
    base: 0,
    profile: [
      [0, 44],
      [130, 48],
    ],
  },
  // 粉杯（MA2083 4-1 乙）
  "pink-cup": {
    name: "粉杯",
    base: 0,
    profile: [
      [0, 34],
      [100, 38],
    ],
  },
  // 同款量杯（MA2083 3-1、4-1 用兩個一模一樣的接水杯）
  "measure-glass": {
    name: "玻璃杯",
    base: 0,
    profile: [
      [0, 40],
      [200, 42],
    ],
  },
  // 相同容量的小杯（MA2084：用倒滿幾杯比容量）
  "small-cup": {
    name: "小杯",
    base: 0,
    profile: [
      [0, 18],
      [50, 20],
    ],
  },
  // 細長高腳杯（香檳杯）
  "goblet-narrow": {
    name: "細長高腳杯",
    base: 70,
    profile: [
      [0, 8],
      [170, 32],
    ],
  },
  // 寬身高腳杯（紅酒杯）
  "goblet-wide": {
    name: "寬身高腳杯",
    base: 70,
    profile: [
      [0, 6],
      [25, 40],
      [55, 60],
      [110, 64],
    ],
  },
};

export function vesselOf(shape) {
  const v = VESSELS[shape];
  if (!v) throw new Error(`沒有這種杯子：${shape}`);
  return v;
}

// 杯身內部高度
export function innerHeight(shape) {
  const { profile } = vesselOf(shape);
  return profile[profile.length - 1][0];
}

// 整個杯子的高度（含杯腳）
export function totalHeight(shape) {
  return vesselOf(shape).base + innerHeight(shape);
}

// 杯子最多裝多少
export function capacity(shape) {
  return volumeBelow(shape, innerHeight(shape));
}

function halfWidthAt(profile, y) {
  for (let i = 1; i < profile.length; i += 1) {
    const [y0, w0] = profile[i - 1];
    const [y1, w1] = profile[i];
    if (y <= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
  }
  return profile[profile.length - 1][1];
}

// 液面在 h（從杯身內部底部算）以下的液量
export function volumeBelow(shape, h) {
  const { profile } = vesselOf(shape);
  let total = 0;
  for (let i = 1; i < profile.length; i += 1) {
    const [y0, w0] = profile[i - 1];
    const [y1] = profile[i];
    if (h <= y0) break;
    const top = Math.min(h, y1);
    const wTop = halfWidthAt(profile, top);
    total += (w0 + wTop) * (top - y0);
  }
  return total;
}

// 液量 → 液面高度（從杯身內部底部算），超過容量就停在杯口
export function levelOf(shape, volume) {
  const { profile } = vesselOf(shape);
  if (volume <= 0) return 0;
  let remain = volume;
  for (let i = 1; i < profile.length; i += 1) {
    const [y0, w0] = profile[i - 1];
    const [y1, w1] = profile[i];
    const seg = (w0 + w1) * (y1 - y0);
    if (remain <= seg) {
      // 解 (w0 + w(t)) * t = remain，w(t) = w0 + k t
      const k = (w1 - w0) / (y1 - y0);
      if (Math.abs(k) < 1e-9) return y0 + remain / (2 * w0);
      const t = (-2 * w0 + Math.sqrt(4 * w0 * w0 + 4 * k * remain)) / (2 * k);
      return y0 + t;
    }
    remain -= seg;
  }
  return innerHeight(shape);
}

// 杯身內部輪廓（SVG 座標，y 向下為正；原點在底座中央）
export function bowlPath(shape) {
  const { base, profile } = vesselOf(shape);
  const left = profile.map(([y, w]) => `${-w},${-(base + y)}`);
  const right = [...profile].reverse().map(([y, w]) => `${w},${-(base + y)}`);
  return `M${left.join(" L")} L${right.join(" L")}`;
}

// 液體多邊形（液面高度 level，從杯身內部底部算）
export function liquidPoints(shape, level) {
  if (level <= 0) return "";
  const { base, profile } = vesselOf(shape);
  const pts = profile.filter(([y]) => y < level);
  const topW = halfWidthAt(profile, level);
  const left = [...pts.map(([y, w]) => [-w, y]), [-topW, level]];
  const right = [[topW, level], ...[...pts].reverse().map(([y, w]) => [w, y])];
  return [...left, ...right].map(([x, y]) => `${x},${-(base + y)}`).join(" ");
}

// 液面那一條線的左右端（畫水面亮線、比較線用）
export function surfaceAt(shape, level) {
  const { base, profile } = vesselOf(shape);
  const w = halfWidthAt(profile, level);
  return { x1: -w, x2: w, y: -(base + level) };
}

// 杯口最寬處的半寬
export function rimHalfWidth(shape) {
  const { profile } = vesselOf(shape);
  return profile[profile.length - 1][1];
}

// 杯身外框（杯口開著）：左上 → 左下 → 右下 → 右上
export function edgePath(shape) {
  const { base, profile } = vesselOf(shape);
  const left = [...profile].reverse().map(([y, w]) => `${-w},${-(base + y)}`);
  const right = profile.map(([y, w]) => `${w},${-(base + y)}`);
  return `M${[...left, ...right].join(" L")}`;
}
