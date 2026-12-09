// 秤重用的物品（MA2085、MA2086、MA2087）
// 圖由 WeighItem.vue 以 SVG 繪製：原點在物品底部中央，往上是負 y
// w、h 是原尺寸的寬高（SVG 單位），放到秤盤上時依空間等比縮小
export const WEIGH_ITEMS = {
  // MA2085
  fruit_watermelon_bag: { name: "一袋西瓜", short: "西瓜", w: 132, h: 138 },
  fruit_jujube_green: { name: "一顆青棗", short: "青棗", w: 46, h: 54 },
  bag_yellow_trolley: { name: "黃色拉桿包", short: "拉桿包", w: 96, h: 168 },
  bag_pink: { name: "粉紅色包包", short: "包包", w: 118, h: 104 },
  bottle_green: { name: "綠色水瓶", short: "綠水瓶", w: 58, h: 150 },
  bottle_blue: { name: "藍色水瓶", short: "藍水瓶", w: 58, h: 150 },
  bottle_juice: { name: "一瓶果汁", short: "果汁", w: 62, h: 140 },
  carton_soymilk: { name: "一盒豆漿", short: "豆漿", w: 80, h: 134 },
  bottle_tall: { name: "高高的瓶子", short: "高瓶子", w: 46, h: 168 },
  bottle_fat: { name: "胖胖的瓶子", short: "胖瓶子", w: 104, h: 110 },
  // MA2087
  fruit_orange_bag: { name: "一袋柳丁", short: "柳丁", w: 112, h: 120 },
  pen: { name: "原子筆", short: "原子筆", w: 150, h: 22 },
  pencil: { name: "鉛筆", short: "鉛筆", w: 150, h: 22 },
  lollipop_L: { name: "大棒棒糖", short: "大棒棒糖", w: 84, h: 150 },
  lollipop_M: { name: "中棒棒糖", short: "中棒棒糖", w: 64, h: 124 },
  lollipop_S: { name: "小棒棒糖", short: "小棒棒糖", w: 46, h: 100 },
  food_chocolatecake: {
    name: "巧克力蛋糕",
    short: "巧克力蛋糕",
    w: 120,
    h: 86,
  },
  food_orangecake: { name: "柳橙蛋糕", short: "柳橙蛋糕", w: 120, h: 86 },
  food_strawberrycake: { name: "草莓蛋糕", short: "草莓蛋糕", w: 120, h: 96 },
  // MA2086
  red_bean: { name: "一顆紅豆", short: "紅豆", w: 34, h: 26 },
  stapler: { name: "一個釘書機", short: "釘書機", w: 140, h: 62 },
  rainbow_pen: { name: "一支螢光筆", short: "螢光筆", w: 150, h: 30 },
  rubik: { name: "一個魔術方塊", short: "魔術方塊", w: 92, h: 96 },
  Bubble_mixture: { name: "一罐泡泡水", short: "泡泡水", w: 64, h: 128 },
};

export function weighItem(id) {
  const item = WEIGH_ITEMS[id];
  if (!item) throw new Error(`未知的秤重物品：${id}`);
  return item;
}

// 把物品縮到 boxW × boxH 以內（不放大）
export function fitScale(id, boxW, boxH) {
  const { w, h } = weighItem(id);
  return Math.min(1, boxW / w, boxH / h);
}
