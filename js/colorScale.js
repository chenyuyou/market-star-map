// colorScale.js — 红涨绿跌色彩映射

// Generate color for a change percentage value
// Range: roughly -10 (跌停) to +10 (涨停)
export function getColor(changePct) {
  if (changePct === null || changePct === undefined || isNaN(changePct)) {
    return '#666'; // gray for missing data
  }

  const v = Math.max(-10, Math.min(10, changePct));

  if (v === 0) return '#888888';

  if (v < 0) {
    // Green side: deeper green = more drop
    const t = Math.abs(v) / 10; // 0 to 1
    const h = 120;
    const s = 40 + t * 30;  // 40% to 70%
    const l = 55 - t * 25;  // 55% to 30%
    return `hsl(${h}, ${s}%, ${l}%)`;
  } else {
    // Red side: deeper red = more gain
    const t = v / 10; // 0 to 1
    const h = 0;
    const s = 50 + t * 30;  // 50% to 80%
    const l = 55 - t * 20;  // 55% to 35%
    return `hsl(${h}, ${s}%, ${l}%)`;
  }
}

// Get text color (white for dark backgrounds, dark for light)
export function getTextColor(changePct) {
  if (changePct === null || changePct === undefined) return '#ccc';
  const v = Math.abs(changePct);
  return v > 2 ? '#fff' : '#eee';
}
