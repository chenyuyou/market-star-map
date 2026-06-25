// viewport.js — 视口变换（缩放 + 平移）

export class Viewport {
  constructor(canvasWidth, canvasHeight) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
    this.x = 0;
    this.y = 0;
    this.scale = 1;
    this.minScale = 0.5;
    this.maxScale = 20;
  }

  zoomAt(px, py, factor) {
    const newScale = Math.max(this.minScale, Math.min(this.maxScale, this.scale * factor));
    // Keep the point under cursor fixed
    const dataX = (px - this.x) / this.scale;
    const dataY = (py - this.y) / this.scale;
    this.scale = newScale;
    this.x = px - dataX * this.scale;
    this.y = py - dataY * this.scale;
  }

  zoomAtCenter(factor) {
    this.zoomAt(this.canvasWidth / 2, this.canvasHeight / 2, factor);
  }

  pan(dx, dy) {
    this.x += dx;
    this.y += dy;
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.x) / this.scale,
      y: (sy - this.y) / this.scale,
    };
  }

  reset() {
    this.x = 0;
    this.y = 0;
    this.scale = 1;
  }

  resize(w, h) {
    this.canvasWidth = w;
    this.canvasHeight = h;
  }
}
