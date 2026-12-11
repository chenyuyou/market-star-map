// controls.js — UI 控件面板

export function initControls(callbacks) {
  // Market tabs
  document.querySelectorAll('.market-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelector('.market-tab.active')?.classList.remove('active');
      tab.classList.add('active');
      callbacks.onMarketChange?.(tab.dataset.key);
    });
  });

  // Custom dropdowns
  initDropdown('color-select', (val) => callbacks.onColorChange?.(val));
  initDropdown('size-select', (val) => callbacks.onSizeChange?.(val));
  initDropdown('sector-level-select', (val) => callbacks.onSectorLevelChange?.(val));

  // Date picker
  const datePicker = document.getElementById('date-picker');
  if (datePicker) {
    // Set default to today (local time, not UTC)
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    datePicker.value = todayStr;
    datePicker.max = todayStr;
    datePicker.addEventListener('change', () => {
      callbacks.onDateChange?.(datePicker.value);
    });
  }

  // Time buttons
  document.querySelectorAll('.time-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelector('.time-btn.active')?.classList.remove('active');
      btn.classList.add('active');
      callbacks.onTimeChange?.(btn.dataset.time);
    });
  });

  // Zoom buttons
  document.getElementById('btn-zoom-in')?.addEventListener('click', () => callbacks.onZoomIn?.());
  document.getElementById('btn-zoom-out')?.addEventListener('click', () => callbacks.onZoomOut?.());
  document.getElementById('btn-fullscreen')?.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  });
}

function initDropdown(id, onChange) {
  const el = document.getElementById(id);
  if (!el) return;

  const selected = el.querySelector('.dd-selected');
  const options = el.querySelector('.dd-options');
  if (!selected || !options) return;

  selected.addEventListener('click', (e) => {
    e.stopPropagation();
    // Close all other dropdowns
    document.querySelectorAll('.dd-options.open').forEach(o => {
      if (o !== options) o.classList.remove('open');
    });
    options.classList.toggle('open');
  });

  options.querySelectorAll('.dd-option').forEach(opt => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = opt.dataset.value;
      const label = opt.textContent;
      selected.querySelector('span').textContent = label;
      options.querySelectorAll('.dd-option').forEach(o => o.classList.remove('selected'));
      opt.classList.add('selected');
      options.classList.remove('open');
      onChange(val);
    });
  });

  // Close on outside click
  document.addEventListener('click', () => options.classList.remove('open'));
}

export function updateStats(stats) {
  const el = document.getElementById('stats-bar');
  if (!el) return;
  el.innerHTML = `
    上涨 <span class="up">${stats.up.toLocaleString()}</span>
    平盘 <span class="flat">${stats.flat.toLocaleString()}</span>
    下跌 <span class="down">${stats.down.toLocaleString()}</span>
    成交额 <span class="turnover">${fmtTurnoverStr(stats.totalTurnover)}</span>
  `;
}

function fmtTurnoverStr(v) {
  if (!v) return '-';
  if (v >= 1e12) return (v / 1e12).toFixed(1) + '万亿';
  if (v >= 1e8) return (v / 1e8).toFixed(0) + '亿';
  return v.toLocaleString();
}
