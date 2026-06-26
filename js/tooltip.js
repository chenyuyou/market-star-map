// tooltip.js — DOM Tooltip 显示

let tooltipEl = null;
let hideTimer = null;

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

export function initTooltip() {
  tooltipEl = document.getElementById('tooltip');
}

export function showStockTooltip(stock, mx, my) {
  if (!tooltipEl) return;
  clearTimeout(hideTimer);
  const p = stock.changePct ?? 0;
  const cls = p >= 0 ? 'up' : 'down';
  tooltipEl.innerHTML = `
    <div class="tt-header">${esc(stock.name)} (${esc(stock.code)})</div>
    <div class="tt-row"><span>最新</span><span class="${cls}">${fmt(stock.price)}</span></div>
    <div class="tt-row"><span>涨跌幅</span><span class="${cls}">${p >= 0 ? '+' : ''}${p.toFixed(2)}%</span></div>
    <div class="tt-row"><span>涨跌额</span><span class="${cls}">${fmt(stock.changeAmt)}</span></div>
    <div class="tt-row"><span>成交额</span><span>${fmtTurnover(stock.turnover)}</span></div>
    <div class="tt-row"><span>总市值</span><span>${fmtCap(stock.totalCap)}</span></div>
    <div class="tt-row"><span>流通市值</span><span>${fmtCap(stock.floatCap)}</span></div>
    <div class="tt-row"><span>所属行业</span><span>${esc(stock.bk1?.name || '-')}</span></div>
  `;
  position(mx, my);
  tooltipEl.style.display = 'block';
}

export function showSectorTooltip(sectorName, stocks, mx, my) {
  if (!tooltipEl) return;
  clearTimeout(hideTimer);
  const up = stocks.filter(s => (s.changePct || 0) > 0).length;
  const down = stocks.filter(s => (s.changePct || 0) < 0).length;
  const flat = stocks.length - up - down;
  const sorted = [...stocks].sort((a, b) => (b.changePct || 0) - (a.changePct || 0));
  const top = sorted.slice(0, 8);
  const rows = top.map(s => {
    const pct = s.changePct ?? 0;
    const c = pct >= 0 ? 'up' : 'down';
    return `<div class="tt-stock"><span>${esc(s.name)}</span><span>${fmt(s.price)}</span><span class="${c}">${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%</span></div>`;
  }).join('');
  tooltipEl.innerHTML = `
    <div class="tt-header">板块（${esc(sectorName)}）</div>
    <div class="tt-stats">
      <span>个股 <b>${stocks.length}</b>只</span>
      <span>平盘 <b>${flat}</b></span>
      <span class="up">上涨 <b>${up}</b></span>
      <span class="down">下跌 <b>${down}</b></span>
    </div>
    <div class="tt-stock-header"><span></span><span>最新</span><span>涨跌幅</span></div>
    ${rows}
  `;
  position(mx, my);
  tooltipEl.style.display = 'block';
}

export function hideTooltip() {
  if (!tooltipEl) return;
  hideTimer = setTimeout(() => { tooltipEl.style.display = 'none'; }, 80);
}

function position(mx, my) {
  const w = tooltipEl.offsetWidth, h = tooltipEl.offsetHeight;
  let x = mx + 16, y = my + 16;
  if (x + w > window.innerWidth - 8) x = mx - w - 16;
  if (y + h > window.innerHeight - 8) y = my - h - 16;
  if (x < 4) x = 4;
  if (y < 4) y = 4;
  tooltipEl.style.left = x + 'px';
  tooltipEl.style.top = y + 'px';
}

function fmt(v) { return v == null || v === '-' ? '-' : Number(v).toFixed(2); }
function fmtTurnover(v) { if (!v) return '-'; const n = +v; return n >= 1e8 ? (n/1e8).toFixed(2)+'亿' : n >= 1e4 ? (n/1e4).toFixed(0)+'万' : n.toFixed(0); }
function fmtCap(v) { if (!v) return '-'; const n = +v; return n >= 1e12 ? (n/1e12).toFixed(2)+'万亿' : n >= 1e8 ? (n/1e8).toFixed(0)+'亿' : n.toFixed(0); }
