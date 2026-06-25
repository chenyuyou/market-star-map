// treemapLayout.js — D3 treemap 布局封装
/* global d3 */

export function computeTreemap(stocks, sizeField, sectorLevel, width, height) {
  const groups = {};
  for (const s of stocks) {
    const key = (sectorLevel === 1 ? s.bk1 : sectorLevel === 2 ? s.bk2 : s.bk3)?.name || '未知';
    if (!groups[key]) groups[key] = [];
    groups[key].push(s);
  }

  const children = Object.entries(groups).map(([name, members]) => ({
    name,
    children: members.map(s => ({
      name: s.name,
      code: s.code,
      market: s.market,
      stock: s,
      value: Math.max(1, getSizeValue(s, sizeField)),
    })),
  })).filter(g => g.children.length > 0);

  if (children.length === 0) return null;

  const root = d3.hierarchy({ name: 'root', children })
    .sum(d => d.value || 0)
    .sort((a, b) => b.value - a.value);

  d3.treemap()
    .size([width, height])
    .paddingInner(1.5)
    .paddingOuter(2)
    .paddingTop(18)
    .tile(d3.treemapSquarify.ratio(1.2))
    (root);

  return root;
}

function getSizeValue(stock, field) {
  switch (field) {
    case 'floatCap': return stock.floatCap || 1;
    case 'totalCap': return stock.totalCap || 1;
    case 'turnover': return stock.turnover || 1;
    case 'volumeRatio': return stock.volumeRatio || 1;
    default: return stock.floatCap || 1;
  }
}

export function getChangePct(stock) {
  return stock.changePct ?? 0;
}
