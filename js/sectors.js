// sectors.js — 板块涨跌占比统计
import { loadBaseData, loadQuoteData, mergeData, getRecentWeekdays, loadMultiDayQuoteData } from './dataLoader.js';

let allStocks = [];
let sectorLevel = 1;
let sortCol = 'risePct';
let sortAsc = false;
let expandedSector = null;
let currentGroups = {};
let show15Day = false;
let isLoading15 = false;
let day15Stats = null;
let day15StatsCacheKey = '';

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

const _now = new Date();
const _dateStr = _now.getFullYear() + String(_now.getMonth() + 1).padStart(2, '0') + String(_now.getDate()).padStart(2, '0');
let currentDate = _dateStr;
let currentTime = '1500';

async function load15DayStats() {
  isLoading15 = true;
  show15Day = true;
  const btn = document.getElementById('btn-15day');
  btn?.classList.add('active');
  const status = document.getElementById('status');

  const cacheKey = `${currentDate}_${currentTime}_${sectorLevel}`;
  if (day15StatsCacheKey === cacheKey && day15Stats) {
    isLoading15 = false;
    renderTable();
    return;
  }

  const dates = getRecentWeekdays(15);
  day15Stats = new Map();

  const baseData = await loadBaseData();
  await loadMultiDayQuoteData(dates, currentTime, (done, total) => {
    status.textContent = `加载历史 ${done}/${total}...`;
  }, (date, stocks) => {
    const groups = {};
    for (const s of stocks) {
      const info = baseData.byCode.get(s.code);
      if (info) {
        s.bk1 = baseData.bk1[info.bk1Idx];
        s.bk2 = baseData.bk2[info.bk2Idx];
        s.bk3 = baseData.bk3[info.bk3Idx];
        if (!s.name) s.name = info.name;
      }
      const sector = (sectorLevel === 1 ? s.bk1 : sectorLevel === 2 ? s.bk2 : s.bk3)?.name || '未知';
      if (!groups[sector]) groups[sector] = [];
      groups[sector].push(s);
    }
    for (const [sector, sectorStocks] of Object.entries(groups)) {
      const up = sectorStocks.filter(s => s.changePct > 0).length;
      const ratio = up / sectorStocks.length;
      if (!day15Stats.has(sector)) day15Stats.set(sector, { riseDays: 0, totalDays: 0 });
      const st = day15Stats.get(sector);
      st.totalDays++;
      if (ratio >= 0.5) st.riseDays++;
    }
  });

  day15StatsCacheKey = cacheKey;
  isLoading15 = false;
  status.textContent = `${allStocks.length} 只股票`;
  renderTable();
}

async function init() {
  const datePicker = document.getElementById('date-picker');
  datePicker.value = _dateStr.slice(0, 4) + '-' + _dateStr.slice(4, 6) + '-' + _dateStr.slice(6, 8);
  datePicker.max = datePicker.value;
  datePicker.addEventListener('change', () => {
    currentDate = datePicker.value.replace(/-/g, '');
    loadData();
  });

  document.querySelectorAll('.time-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelector('.time-btn.active')?.classList.remove('active');
      btn.classList.add('active');
      currentTime = btn.dataset.time;
      loadData();
    });
  });

  document.querySelectorAll('[data-level]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelector('[data-level].active')?.classList.remove('active');
      btn.classList.add('active');
      sectorLevel = Number(btn.dataset.level);
      if (show15Day) {
        day15Stats = null;
        day15StatsCacheKey = '';
        load15DayStats();
      } else {
        renderTable();
      }
    });
  });

  document.querySelectorAll('.sortable').forEach(th => {
    th.addEventListener('click', () => {
      const col = th.dataset.col;
      if (col === sortCol) sortAsc = !sortAsc;
      else { sortCol = col; sortAsc = col === 'name'; }
      renderTable();
    });
  });

  document.getElementById('btn-15day')?.addEventListener('click', () => {
    if (isLoading15) return;
    if (show15Day) {
      show15Day = false;
      document.getElementById('btn-15day')?.classList.remove('active');
      document.getElementById('col-15day-head')?.remove();
      document.querySelectorAll('.col-15day').forEach(el => el.remove());
      renderTable();
      return;
    }
    load15DayStats();
  });

  await loadData();
}

async function loadData() {
  const status = document.getElementById('status');
  try {
    status.textContent = '加载数据...';
    const baseData = await loadBaseData();
    const stocks = await loadQuoteData(currentDate, currentTime);
    allStocks = mergeData(baseData, stocks);
    status.textContent = `${allStocks.length} 只股票`;
    renderTable();
  } catch (e) {
    status.textContent = '加载失败: ' + e.message;
    console.error(e);
  }
}

function renderTable() {
  currentGroups = {};
  for (const s of allStocks) {
    const sector = (sectorLevel === 1 ? s.bk1 : sectorLevel === 2 ? s.bk2 : s.bk3)?.name || '未知';
    if (!currentGroups[sector]) currentGroups[sector] = [];
    currentGroups[sector].push(s);
  }

  const sectors = Object.entries(currentGroups).map(([name, stocks]) => {
    const up = stocks.filter(s => s.changePct > 0).length;
    const down = stocks.filter(s => s.changePct < 0).length;
    const flat = stocks.length - up - down;
    const risePct = stocks.length ? (up / stocks.length * 100) : 0;
    const avgChange = stocks.length ? (stocks.reduce((sum, s) => sum + s.changePct, 0) / stocks.length) : 0;
    const totalTurnover = stocks.reduce((sum, s) => sum + (s.turnover || 0), 0);
    const st15 = day15Stats?.get(name);
    const rise15Days = st15?.riseDays || 0;
    const total15Days = st15?.totalDays || 0;
    return { name, total: stocks.length, up, flat, down, risePct, avgChange, totalTurnover, rise15Days, total15Days };
  });

  sectors.sort((a, b) => {
    let va = a[sortCol], vb = b[sortCol];
    if (typeof va === 'string') return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
    return sortAsc ? va - vb : vb - va;
  });

  const thead = document.querySelector('.sectors-table thead tr');
  const existing15 = document.getElementById('col-15day-head');
  if (show15Day && !existing15) {
    const th = document.createElement('th');
    th.className = 'sortable col-15day';
    th.id = 'col-15day-head';
    th.dataset.col = 'rise15Days';
    th.textContent = '做多天数';
    thead.appendChild(th);
    th.addEventListener('click', () => {
      if (sortCol === 'rise15Days') sortAsc = !sortAsc;
      else { sortCol = 'rise15Days'; sortAsc = false; }
      renderTable();
    });
  }

  const prevExpanded = expandedSector;
  const tbody = document.getElementById('sector-body');
  tbody.innerHTML = sectors.map((s, i) => {
    const riseCls = s.risePct >= 60 ? 'hot' : s.risePct >= 45 ? 'warm' : s.risePct >= 30 ? 'neutral' : 'cold';
    const avgCls = s.avgChange >= 0 ? 'up' : 'down';
    const upW = (s.up / s.total * 100).toFixed(1);
    const flatW = (s.flat / s.total * 100).toFixed(1);
    const downW = (s.down / s.total * 100).toFixed(1);
    let day15Cell = '';
    if (show15Day) {
      const badge = s.rise15Days >= 10 ? 'badge-strong' : s.rise15Days >= 7 ? 'badge-mid' : 'badge-weak';
      day15Cell = `<td class="col-15day"><span class="badge ${badge}">${s.rise15Days}/${s.total15Days}</span></td>`;
    }
    const expanded = s.name === prevExpanded ? ' expanded' : '';
    return `<tr class="sector-row${expanded}" data-sector="${esc(s.name)}">
      <td class="rank">${i + 1}</td>
      <td class="sector-name"><span class="expand-arrow">▸</span> ${esc(s.name)}</td>
      <td>${s.total}</td>
      <td class="up">${s.up}</td>
      <td class="flat">${s.flat}</td>
      <td class="down">${s.down}</td>
      <td class="rise-pct ${riseCls}">${s.risePct.toFixed(1)}%</td>
      <td class="${avgCls}">${s.avgChange >= 0 ? '+' : ''}${s.avgChange.toFixed(2)}%</td>
      <td><div class="dist-bar">
        <div class="dist-up" style="width:${upW}%"></div>
        <div class="dist-flat" style="width:${flatW}%"></div>
        <div class="dist-down" style="width:${downW}%"></div>
      </div></td>
      ${day15Cell}
    </tr>`;
  }).join('');

  // Re-expand previously expanded sector
  if (prevExpanded && currentGroups[prevExpanded]) {
    const row = tbody.querySelector(`.sector-row[data-sector="${prevExpanded}"]`);
    if (row) {
      expandedSector = prevExpanded;
      const stocks = currentGroups[prevExpanded] || [];
      stocks.sort((a, b) => b.changePct - a.changePct);
      const subRow = document.createElement('tr');
      subRow.className = 'stock-sub-row';
      subRow.dataset.sector = prevExpanded;
      const colspan = row.cells.length;
      const fmtAmt = (v) => v >= 1e8 ? (v / 1e8).toFixed(2) + '亿' : v >= 1e4 ? (v / 1e4).toFixed(2) + '万' : v.toFixed(2);
      subRow.innerHTML = `<td colspan="${colspan}"><div class="stock-sub-inner">
        <table class="stock-sub-table">
          <thead><tr>
            <th style="width:60px">代码</th>
            <th style="width:100px">名称</th>
            <th style="width:80px">现价</th>
            <th style="width:80px">涨跌幅</th>
            <th style="width:80px">涨跌额</th>
            <th style="width:110px">成交额</th>
          </tr></thead>
          <tbody>${stocks.map(s => {
            const cls = s.changePct > 0 ? 'up' : s.changePct < 0 ? 'down' : '';
            return `<tr>
              <td class="stock-code">${esc(s.code)}</td>
              <td class="stock-name">${esc(s.name)}</td>
              <td>${s.price.toFixed(2)}</td>
              <td class="${cls}">${s.changePct >= 0 ? '+' : ''}${s.changePct.toFixed(2)}%</td>
              <td class="${cls}">${s.changeAmt >= 0 ? '+' : ''}${s.changeAmt.toFixed(2)}</td>
              <td>${fmtAmt(s.turnover)}</td>
            </tr>`;
          }).join('')}</tbody>
        </table>
      </div></td>`;
      row.after(subRow);
    }
  }

  tbody.querySelectorAll('.sector-row').forEach(row => {
    row.addEventListener('click', () => {
      const name = row.dataset.sector;
      const tbody = document.getElementById('sector-body');
      const existing = tbody.querySelector('.stock-sub-row');
      if (existing && existing.dataset.sector === name) {
        existing.remove();
        row.classList.remove('expanded');
        expandedSector = null;
        return;
      }
      if (existing) {
        const prevSector = existing.dataset.sector;
        tbody.querySelector(`.sector-row[data-sector="${prevSector}"]`)?.classList.remove('expanded');
        existing.remove();
      }
      expandedSector = name;
      row.classList.add('expanded');
      const stocks = currentGroups[name] || [];
      stocks.sort((a, b) => b.changePct - a.changePct);
      const subRow = document.createElement('tr');
      subRow.className = 'stock-sub-row';
      subRow.dataset.sector = name;
      const colspan = row.cells.length;
      const fmtAmt = (v) => v >= 1e8 ? (v / 1e8).toFixed(2) + '亿' : v >= 1e4 ? (v / 1e4).toFixed(2) + '万' : v.toFixed(2);
      subRow.innerHTML = `<td colspan="${colspan}"><div class="stock-sub-inner">
        <table class="stock-sub-table">
          <thead><tr>
            <th style="width:60px">代码</th>
            <th style="width:100px">名称</th>
            <th style="width:80px">现价</th>
            <th style="width:80px">涨跌幅</th>
            <th style="width:80px">涨跌额</th>
            <th style="width:110px">成交额</th>
          </tr></thead>
          <tbody>${stocks.map(s => {
            const cls = s.changePct > 0 ? 'up' : s.changePct < 0 ? 'down' : '';
            return `<tr>
              <td class="stock-code">${esc(s.code)}</td>
              <td class="stock-name">${esc(s.name)}</td>
              <td>${s.price.toFixed(2)}</td>
              <td class="${cls}">${s.changePct >= 0 ? '+' : ''}${s.changePct.toFixed(2)}%</td>
              <td class="${cls}">${s.changeAmt >= 0 ? '+' : ''}${s.changeAmt.toFixed(2)}</td>
              <td>${fmtAmt(s.turnover)}</td>
            </tr>`;
          }).join('')}</tbody>
        </table>
      </div></td>`;
      row.after(subRow);
    });
  });
}

init();
