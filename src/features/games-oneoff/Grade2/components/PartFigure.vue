<template>
  <div
    class="part-figure"
    :class="{ 'part-figure--off': disabled }"
    :data-regions="regionsAttr"
    :data-selected="selected.join(',')"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div ref="host" class="part-figure__svg" v-html="svg"></div>
  </div>
</template>

<script>
// 可塗色的分數圖：行內 SVG。
// - 有 data-part 的區塊：直接點選填色。
// - 沒有 data-part 的不規則圖：把虛線改成實線畫到離屏畫布，用連通區域找出各塊，點選後畫在最上層的 <image>。
// 點選＝切換；按住拖過多塊＝一起塗（或一起擦，看第一塊原本的狀態）。
// 選取的區塊填橘色並用實線描邊。data-regions 給測試用：[{id,x,y}]（SVG 座標的區塊重心）。
const FILL = "#ffb74d";
const EDGE = "#e65100";
const S = 3; // 畫布每個 SVG 單位幾個像素

function maxFilter(src, w, h, r) {
  const tmp = new Uint8Array(src.length);
  const out = new Uint8Array(src.length);
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    for (let x = 0; x < w; x += 1) {
      let v = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k += 1) {
        if (src[row + k]) {
          v = 1;
          break;
        }
      }
      tmp[row + x] = v;
    }
  }
  for (let x = 0; x < w; x += 1) {
    for (let y = 0; y < h; y += 1) {
      let v = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k += 1) {
        if (tmp[k * w + x]) {
          v = 1;
          break;
        }
      }
      out[y * w + x] = v;
    }
  }
  return out;
}

export default {
  name: "PartFigure",
  props: {
    svg: { type: String, required: true },
    disabled: { type: Boolean, default: false },
  },
  emits: ["change"],
  data() {
    return {
      regions: [],
      selected: [],
    };
  },
  computed: {
    regionsAttr() {
      return JSON.stringify(
        this.regions.map((r) => ({
          id: r.id,
          x: Math.round(r.x * 10) / 10,
          y: Math.round(r.y * 10) / 10,
        }))
      );
    },
  },
  watch: {
    svg() {
      this.$nextTick(() => this.setup());
    },
  },
  mounted() {
    this.setup();
  },
  methods: {
    setup() {
      this.selected = [];
      this.regions = [];
      this.paint = null;
      this.labels = null;
      const svgEl = this.$refs.host?.querySelector("svg");
      if (!svgEl) return;
      this.svgEl = svgEl;
      svgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
      svgEl.removeAttribute("width");
      svgEl.removeAttribute("height");
      const vb = svgEl.viewBox.baseVal;
      this.vb = { x: vb.x, y: vb.y, w: vb.width, h: vb.height };
      const parts = [...svgEl.querySelectorAll("[data-part]")];
      // 描邊層放最上面
      this.edgeLayer = document.createElementNS(svgEl.namespaceURI, "g");
      this.edgeLayer.setAttribute("pointer-events", "none");
      svgEl.appendChild(this.edgeLayer);
      if (parts.length) {
        this.mode = "parts";
        this.parts = parts;
        this.regions = parts.map((el, id) => ({ id, ...this.partCenter(el) }));
      } else {
        this.mode = "canvas";
        this.buildCanvas();
      }
    },
    // data-part 區塊的重心：在外框內取格點，平均落在區塊內的點
    partCenter(el) {
      const b = el.getBBox();
      const pts = [];
      const step = Math.max(1, Math.min(b.width, b.height) / 20);
      for (let x = b.x + step / 2; x < b.x + b.width; x += step) {
        for (let y = b.y + step / 2; y < b.y + b.height; y += step) {
          if (el.isPointInFill(new DOMPoint(x, y))) pts.push([x, y]);
        }
      }
      if (!pts.length) return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
      const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      if (el.isPointInFill(new DOMPoint(mx, my))) return { x: mx, y: my };
      let best = pts[0];
      pts.forEach((p) => {
        if (
          Math.hypot(p[0] - mx, p[1] - my) <
          Math.hypot(best[0] - mx, best[1] - my)
        )
          best = p;
      });
      return { x: best[0], y: best[1] };
    },
    buildCanvas() {
      const { w, h } = this.vb;
      const cw = Math.round(w * S);
      const ch = Math.round(h * S);
      // 虛線改實線、加粗一點，確保區塊封閉
      const solid = this.svg
        .replace(/stroke-dasharray="[^"]*"/g, "")
        .replace(/<svg /, `<svg width="${cw}" height="${ch}" `);
      const img = new Image();
      const token = {};
      this.buildToken = token;
      img.onload = () => {
        if (this.buildToken !== token) return;
        const cv = document.createElement("canvas");
        cv.width = cw;
        cv.height = ch;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, cw, ch);
        const { data } = ctx.getImageData(0, 0, cw, ch);
        this.labelRegions(data, cw, ch);
      };
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(solid)}`;
    },
    labelRegions(data, cw, ch) {
      const n = cw * ch;
      const light = new Uint8Array(n);
      const paintable = new Uint8Array(n);
      for (let i = 0; i < n; i += 1) {
        const r = data[i * 4];
        const g = data[i * 4 + 1];
        const b = data[i * 4 + 2];
        const a = data[i * 4 + 3];
        if (a > 250 && r > 200 && g > 220 && b > 235) light[i] = 1;
        // 外框（深色）不塗，其他圖內像素可塗
        if (a > 250 && r > 90) paintable[i] = 1;
      }
      const labels = new Int32Array(n).fill(-1);
      const raw = [];
      const stack = [];
      for (let i = 0; i < n; i += 1) {
        if (light[i] && labels[i] < 0) {
          const id = raw.length;
          let cnt = 0;
          let sx = 0;
          let sy = 0;
          labels[i] = id;
          stack.push(i);
          while (stack.length) {
            const p = stack.pop();
            const x = p % cw;
            const y = (p - x) / cw;
            cnt += 1;
            sx += x;
            sy += y;
            const nb = [];
            if (x > 0) nb.push(p - 1);
            if (x < cw - 1) nb.push(p + 1);
            if (y > 0) nb.push(p - cw);
            if (y < ch - 1) nb.push(p + cw);
            nb.forEach((q) => {
              if (light[q] && labels[q] < 0) {
                labels[q] = id;
                stack.push(q);
              }
            });
          }
          raw.push({ cnt, sx, sy });
        }
      }
      const total = raw.reduce((s, r) => s + r.cnt, 0);
      // 太小的碎片（反鋸齒）不算一塊
      const keep = new Map();
      const regions = [];
      raw.forEach((r, id) => {
        if (r.cnt < total * 0.004) return;
        keep.set(id, regions.length);
        regions.push({
          id: regions.length,
          px: r.sx / r.cnt,
          py: r.sy / r.cnt,
        });
      });
      for (let i = 0; i < n; i += 1) {
        if (labels[i] >= 0)
          labels[i] = keep.has(labels[i]) ? keep.get(labels[i]) : -1;
      }
      // 重心若不在區塊內，取區塊內最靠近重心的點
      regions.forEach((r) => {
        const at = Math.round(r.py) * cw + Math.round(r.px);
        if (labels[at] !== r.id) {
          let best = null;
          let bd = Infinity;
          for (let i = 0; i < n; i += 1) {
            if (labels[i] === r.id) {
              const x = i % cw;
              const y = (i - x) / cw;
              const d = (x - r.px) ** 2 + (y - r.py) ** 2;
              if (d < bd) {
                bd = d;
                best = [x, y];
              }
            }
          }
          [r.px, r.py] = best;
        }
      });
      this.labels = labels;
      this.paintable = paintable;
      this.cw = cw;
      this.ch = ch;
      this.overlay = document.createElement("canvas");
      this.overlay.width = cw;
      this.overlay.height = ch;
      this.overlayImg = document.createElementNS(
        this.svgEl.namespaceURI,
        "image"
      );
      const { x, y, w, h } = this.vb;
      this.overlayImg.setAttribute("x", x);
      this.overlayImg.setAttribute("y", y);
      this.overlayImg.setAttribute("width", w);
      this.overlayImg.setAttribute("height", h);
      this.edgeLayer.appendChild(this.overlayImg);
      this.regions = regions.map((r) => ({
        id: r.id,
        x: x + r.px / S,
        y: y + r.py / S,
      }));
      this.render();
    },
    toSvg(e) {
      const pt = this.svgEl.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      return pt.matrixTransform(this.svgEl.getScreenCTM().inverse());
    },
    hit(e) {
      if (!this.svgEl) return null;
      const p = this.toSvg(e);
      if (this.mode === "parts") {
        const i = this.parts.findIndex((el) =>
          el.isPointInFill(new DOMPoint(p.x, p.y))
        );
        return i < 0 ? null : i;
      }
      if (!this.labels) return null;
      const px = Math.round((p.x - this.vb.x) * S);
      const py = Math.round((p.y - this.vb.y) * S);
      // 點在線上時，找附近最近的一塊
      for (let r = 0; r <= 3 * S; r += 1) {
        for (let dy = -r; dy <= r; dy += 1) {
          for (let dx = -r; dx <= r; dx += 1) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) === r) {
              const x = px + dx;
              const y = py + dy;
              if (x >= 0 && y >= 0 && x < this.cw && y < this.ch) {
                const l = this.labels[y * this.cw + x];
                if (l >= 0) return l;
              }
            }
          }
        }
      }
      return null;
    },
    setSel(id, on) {
      const has = this.selected.includes(id);
      if (has === on) return;
      this.selected = on
        ? [...this.selected, id].sort((a, b) => a - b)
        : this.selected.filter((x) => x !== id);
      this.render();
      this.$emit("change", this.selected);
    },
    onDown(e) {
      if (this.disabled) return;
      const id = this.hit(e);
      if (id === null) return;
      e.preventDefault();
      this.paint = !this.selected.includes(id);
      this.setSel(id, this.paint);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onMove(e) {
      if (this.paint === null || this.paint === undefined || this.disabled)
        return;
      const id = this.hit(e);
      if (id !== null) this.setSel(id, this.paint);
    },
    onUp() {
      this.paint = null;
    },
    clear() {
      if (!this.selected.length) return;
      this.selected = [];
      this.render();
      this.$emit("change", this.selected);
    },
    render() {
      if (this.mode === "parts") {
        this.parts.forEach((el, i) => {
          if (!el.dataset.fill0) el.dataset.fill0 = el.getAttribute("fill");
          el.setAttribute(
            "fill",
            this.selected.includes(i) ? FILL : el.dataset.fill0
          );
        });
        while (this.edgeLayer.firstChild)
          this.edgeLayer.removeChild(this.edgeLayer.firstChild);
        this.selected.forEach((i) => {
          const c = this.parts[i].cloneNode(false);
          c.removeAttribute("id");
          c.removeAttribute("data-part");
          c.removeAttribute("data-fill0");
          c.setAttribute("fill", "none");
          c.setAttribute("stroke", EDGE);
          c.setAttribute("stroke-width", "3");
          c.setAttribute("class", "part-figure__edge");
          this.edgeLayer.appendChild(c);
        });
        return;
      }
      if (!this.labels) return;
      const { cw, ch, labels, paintable } = this;
      const n = cw * ch;
      const sel = new Uint8Array(n);
      const set = new Set(this.selected);
      for (let i = 0; i < n; i += 1) if (set.has(labels[i])) sel[i] = 1;
      // 往外擴到線的中間，蓋掉虛線
      const grown = maxFilter(sel, cw, ch, 4);
      for (let i = 0; i < n; i += 1)
        grown[i] = grown[i] && paintable[i] ? 1 : 0;
      const inv = new Uint8Array(n);
      for (let i = 0; i < n; i += 1) inv[i] = grown[i] ? 0 : 1;
      const nearOut = maxFilter(inv, cw, ch, 3);
      const ctx = this.overlay.getContext("2d");
      const img = ctx.createImageData(cw, ch);
      const fill = [255, 183, 77];
      const edge = [230, 81, 0];
      for (let i = 0; i < n; i += 1) {
        if (!grown[i]) continue;
        const c = nearOut[i] ? edge : fill;
        img.data[i * 4] = c[0];
        img.data[i * 4 + 1] = c[1];
        img.data[i * 4 + 2] = c[2];
        img.data[i * 4 + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      this.overlayImg.setAttribute("href", this.overlay.toDataURL());
    },
  },
};
</script>

<style scoped lang="scss">
.part-figure {
  width: 100%;
  height: 100%;
  touch-action: none;
  user-select: none;
  cursor: pointer;

  &--off {
    cursor: default;
  }
}

.part-figure__svg {
  width: 100%;
  height: 100%;

  :deep(svg) {
    width: 100%;
    height: 100%;
    display: block;
  }
}
</style>
