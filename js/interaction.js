// interaction.js — 鼠标交互事件处理

export class Interaction {
  constructor(canvas, viewport, onHover, onZoom) {
    this.canvas = canvas;
    this.viewport = viewport;
    this.onHover = onHover;
    this.onZoom = onZoom;

    this.isDragging = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this._hoverRaf = 0;

    this._bindEvents();
  }

  _bindEvents() {
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.viewport.zoomAt(mx, my, factor);
      this.onZoom();
    }, { passive: false });

    this.canvas.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isDragging) {
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.viewport.pan(dx, dy);
        this.onZoom();
      }

      // Hover — throttle via requestAnimationFrame
      if (!this._hoverRaf) {
        this._hoverRaf = requestAnimationFrame(() => {
          this._hoverRaf = 0;
          const rect = this.canvas.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const world = this.viewport.screenToWorld(mx, my);
          this.onHover(world.x, world.y, e.clientX, e.clientY);
        });
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });
  }
}
