// renderer.js — Canvas 绘制
import { getColor, getTextColor } from './colorScale.js';

export function renderTreemap(ctx, root, viewport, hoveredLeaf, width, height, colorField) {
  if (!root) return;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.scale, viewport.scale);

  const leaves = root.leaves();
  const invScale = 1 / viewport.scale;

  for (const leaf of leaves) {
    const x = leaf.x0, y = leaf.y0;
    const w = leaf.x1 - leaf.x0, h = leaf.y1 - leaf.y0;
    if (w < 0.5 || h < 0.5) continue;

    const stock = leaf.data.stock;
    const pct = stock ? getColorValue(stock, colorField) : 0;

    // Fill
    ctx.fillStyle = getColor(pct);
    ctx.fillRect(x, y, w, h);

    // Hover highlight
    if (leaf === hoveredLeaf) {
      ctx.strokeStyle = '#f0c674';
      ctx.lineWidth = 2 * invScale;
      ctx.strokeRect(x + invScale, y + invScale, w - 2 * invScale, h - 2 * invScale);
    }

    // Text
    if (stock && w > 25 && h > 14) {
      ctx.fillStyle = getTextColor(pct);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cx = x + w / 2, cy = y + h / 2;

      if (w > 55 && h > 28) {
        const fs = Math.min(13, Math.max(8, w / 7));
        ctx.font = `bold ${fs}px sans-serif`;
        ctx.fillText(stock.name, cx, cy - fs * 0.55, w - 3);
        ctx.font = `${fs * 0.85}px sans-serif`;
        ctx.fillText((pct >= 0 ? '+' : '') + pct.toFixed(2) + '%', cx, cy + fs * 0.55, w - 3);
      } else if (w > 25 && h > 14) {
        const fs = Math.min(10, Math.max(7, w / 5));
        ctx.font = `${fs}px sans-serif`;
        ctx.fillText((pct >= 0 ? '+' : '') + pct.toFixed(1) + '%', cx, cy, w - 2);
      }
    }
  }

  // Group borders and labels
  const groups = root.children || [];
  for (const g of groups) {
    const gw = g.x1 - g.x0, gh = g.y1 - g.y0;
    if (gw < 2 || gh < 2) continue;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1 * invScale;
    ctx.strokeRect(g.x0, g.y0, gw, gh);
    if (gw > 50) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      const fs = Math.min(11, gw / 9);
      ctx.font = `bold ${fs}px sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(g.data.name, g.x0 + 3, g.y0 + 2, gw - 6);
    }
  }

  ctx.restore();
}

function getColorValue(stock, field) {
  switch (field) {
    case 'change': return stock.changePct ?? 0;
    case 'change3d': return stock.change3d ?? 0;
    case 'change5d': return stock.change5d ?? 0;
    case 'change10d': return stock.change10d ?? 0;
    case 'change20d': return stock.change20d ?? 0;
    case 'change60d': return stock.change60d ?? 0;
    case 'changeYtd': return stock.changeYtd ?? 0;
    case 'mainFund': return stock.mainFund ?? 0;
    default: return stock.changePct ?? 0;
  }
}

export function hitTest(root, x, y) {
  if (!root) return null;
  for (const leaf of root.leaves()) {
    if (x >= leaf.x0 && x <= leaf.x1 && y >= leaf.y0 && y <= leaf.y1) return leaf;
  }
  return null;
}
