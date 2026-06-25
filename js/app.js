// app.js — 主入口
import { loadBaseData, loadQuoteData, mergeData, filterByMarket } from './dataLoader.js';
import { computeTreemap } from './treemapLayout.js';
import { renderTreemap, hitTest } from './renderer.js';
import { Viewport } from './viewport.js';
import { Interaction } from './interaction.js';
import { initTooltip, showStockTooltip, showSectorTooltip, hideTooltip } from './tooltip.js';
import { initControls, updateStats } from './controls.js';

let canvas, ctx, viewport, interaction;
let currentRoot = null;
let allStocks = [];
let baseData = null;
let hoveredLeaf = null;

const _now = new Date();
const _dateStr = _now.getFullYear() + String(_now.getMonth() + 1).padStart(2, '0') + String(_now.getDate()).padStart(2, '0');
const state = { market: 'all', colorField: 'change', sizeField: 'floatCap', sectorLevel: 1, date: _dateStr, time: '1500' };

async function init() {
  canvas = document.getElementById('treemap-canvas');
  ctx = canvas.getContext('2d');
  resizeCanvas();
  window.addEventListener('resize', () => { resizeCanvas(); rebuildAndRender(); });

  viewport = new Viewport(canvas.width, canvas.height);
  initTooltip();

  interaction = new Interaction(canvas, viewport, onHover, onClick, () => render());

  initControls({
    onMarketChange: (key) => { state.market = key; rebuildAndRender(); },
    onColorChange: (val) => { state.colorField = val; render(); },
    onSizeChange: (val) => { state.sizeField = val; rebuildAndRender(); },
    onSectorLevelChange: (val) => { state.sectorLevel = Number(val); rebuildAndRender(); },
    onDateChange: (val) => { state.date = val.replace(/-/g, ''); loadAndBuild(); },
    onTimeChange: (val) => { state.time = val; loadAndBuild(); },
    onZoomIn: () => { viewport.zoomAtCenter(1.3); render(); },
    onZoomOut: () => { viewport.zoomAtCenter(0.77); render(); },
  });

  await loadAndBuild();
}

async function loadAndBuild() {
  const status = document.getElementById('status');
  try {
    status.textContent = '加载行业分类...';
    baseData = await loadBaseData();

    status.textContent = '加载行情数据...';
    const stocks = await loadQuoteData(state.date || undefined, state.time);

    allStocks = mergeData(baseData, stocks);

    status.textContent = `已加载 ${allStocks.length} 只股票`;

    rebuildAndRender();
  } catch (e) {
    status.textContent = '加载失败: ' + e.message;
    console.error(e);
  }
}

function rebuildAndRender() {
  const filtered = state.market === 'all' ? allStocks : filterByMarket(allStocks, state.market);
  currentRoot = computeTreemap(filtered, state.sizeField, state.sectorLevel, canvas.width, canvas.height);

  let up = 0, down = 0, flat = 0, totalTurnover = 0;
  for (const s of filtered) {
    const p = s.changePct;
    if (p > 0) up++; else if (p < 0) down++; else flat++;
    totalTurnover += Math.abs(s.turnover || 0);
  }
  updateStats({ up, down, flat, totalTurnover });
  document.getElementById('status').textContent = `已加载 ${filtered.length} 只股票`;

  viewport.reset();
  render();
}

function render() {
  renderTreemap(ctx, currentRoot, viewport, hoveredLeaf, canvas.width, canvas.height, state.colorField);
}

function onHover(wx, wy, sx, sy) {
  const leaf = hitTest(currentRoot, wx, wy);
  if (leaf !== hoveredLeaf) { hoveredLeaf = leaf; render(); }
  if (leaf?.data?.stock) showStockTooltip(leaf.data.stock, sx, sy);
  else hideTooltip();
}

function onClick() {}

function resizeCanvas() {
  const c = document.getElementById('canvas-container');
  const w = c?.clientWidth || window.innerWidth - 200;
  const h = c?.clientHeight || window.innerHeight - 100;
  if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
    canvas.width = w;
    canvas.height = h;
    viewport?.resize(canvas.width, canvas.height);
  }
}

// Wait for container to have dimensions before initializing
function waitForLayout(attempts) {
  const c = document.getElementById('canvas-container');
  if (c && c.clientWidth > 0 && c.clientHeight > 0) {
    init();
  } else if (attempts < 30) {
    setTimeout(() => waitForLayout(attempts + 1), 100);
  } else {
    init(); // fallback
  }
}
waitForLayout(0);
