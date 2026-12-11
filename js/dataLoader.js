// dataLoader.js — 通过热力图 API 加载数据
const PROXY = window.location.origin;

let baseData = null;
let currentDecryptKey = '';
let historyDecryptKeyCache = new Map();

// Fetch decrypt key for current day (static for all calls)
async function ensureCurrentDecryptKey() {
  if (currentDecryptKey) return;
  const res = await fetch(`${PROXY}/api/getdecryptkey`);
  if (!res.ok) throw new Error('获取解密密钥失败');
  const info = await res.json();
  currentDecryptKey = (info.datas || '') + (info.mcodeSuffix || '');
}

// Fetch decrypt key for a specific history date (may vary per date)
async function getHistoryDecryptKey(date, time) {
  const cacheKey = `${date}_${time}`;
  if (historyDecryptKeyCache.has(cacheKey)) return historyDecryptKeyCache.get(cacheKey);
  const res = await fetch(`${PROXY}/api/getdecryptkey_history/${date}/${time}`);
  if (!res.ok) throw new Error('获取历史解密密钥失败');
  const info = await res.json();
  const key = (info.datas || '') + (info.mcodeSuffix || '');
  historyDecryptKeyCache.set(cacheKey, key);
  return key;
}

// Industry classification from stockhotmap API (via proxy)
export async function loadBaseData() {
  if (baseData) return baseData;
  const res = await fetch(`${PROXY}/api/getquotebasedata?hash=`);
  if (!res.ok) throw new Error('加载行业分类失败');
  const json = await res.json();
  if (!json.re) throw new Error('getquotebasedata failed');

  const parseBk = (arr) => arr.map(s => {
    const [name, market, code] = s.split('|');
    return { name, market: Number(market), code };
  });

  baseData = {
    stocks: json.baseinfo.map(s => {
      const p = s.split('|');
      return { bk1Idx: +p[0], bk2Idx: +p[1], bk3Idx: +p[2], name: p[3], market: +p[4], code: p[5], labels: p[6] || '' };
    }),
    bk1: parseBk(json.bk1),
    bk2: parseBk(json.bk2),
    bk3: parseBk(json.bk3),
  };

  baseData.byCode = new Map();
  for (const s of baseData.stocks) {
    baseData.byCode.set(s.code, s);
  }

  return baseData;
}

// Load stock data via hotmap API
// Current day (latest): getquotedata; other times/dates: getquotedata_history/{date}/{time}
export async function loadQuoteData(date, time) {
  if (!date) {
    const now = new Date();
    date = now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
  }
  if (!time) time = '1500';

  const today = new Date();
  const todayStr = today.getFullYear() + String(today.getMonth() + 1).padStart(2, '0') + String(today.getDate()).padStart(2, '0');
  const isLatest = date === todayStr && time === '1500';

  // Today's latest snapshot is volatile: cache it for 60s only
  const cacheKey = `${date}_${time}`;
  const cached = quoteDataCache.get(cacheKey);
  if (cached && (!cached.volatile || Date.now() - cached.ts < 60000)) return cached.stocks;

  const dataUrl = isLatest
    ? `${PROXY}/api/getquotedata?type=1&date=${date}&time=${time}`
    : `${PROXY}/api/getquotedata_history/${date}/${time}`;

  // Get the correct decryption key
  let key;
  if (isLatest) {
    await ensureCurrentDecryptKey();
    key = currentDecryptKey;
  } else {
    key = await getHistoryDecryptKey(date, time);
  }

  const res = await fetch(dataUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const rows = json.data || json.result?.data?.data || [];

  function decryptRow(row) {
    if (!key || typeof CryptoJS === 'undefined') return null;
    try {
      const dec = CryptoJS.AES.decrypt(row, key).toString(CryptoJS.enc.Utf8);
      return dec && dec.includes('|') ? dec : null;
    } catch(e) { return null; }
  }

  // Current day field mapping (pipe-delimited):
  //   [0]=market, [1]=code, [2]=changeAmt(分), [3]=changePct(bps),
  //   [4]=change3d(bps), [5]=change5d(bps), [6]=change10d(bps),
  //   [7]=change20d(bps), [8]=change60d(bps), [9]=changeYtd(bps),
  //   [10]=turnover(yuan), [11]=hsl(bps), [12]=price(分),
  //   [13]=totalCap(百万元), [14]=floatCap(百万元), [15]=volumeRatio(bps)
  function parseCurrentRow(row) {
    const f = row.split('|');
    if (f.length < 15 || !f[1]) return null;
    const price = (+f[12] || 0) / 100;
    if (price <= 0) return null;
    return {
      code: f[1], name: '', price,
      changePct: (+f[3] || 0) / 100,
      changeAmt: (+f[2] || 0) / 100,
      change3d: (+f[4] || 0) / 100,
      change5d: (+f[5] || 0) / 100,
      change10d: (+f[6] || 0) / 100,
      change20d: (+f[7] || 0) / 100,
      change60d: (+f[8] || 0) / 100,
      changeYtd: (+f[9] || 0) / 100,
      turnover: +f[10] || 0,
      hsl: (+f[11] || 0) / 100,
      volumeRatio: (+f[15] || 0) / 100,
      totalCap: (+f[13] || 0) * 1e6,
      floatCap: (+f[14] || 0) * 1e6,
    };
  }

  // History plaintext field mapping (pipe-delimited, 19 fields):
  //   [0]=market, [1]=code, [2]=changePct(%) — we only need these for sector stats
  function parseHistoryRow(row) {
    const f = row.split('|');
    if (f.length < 5 || !f[1]) return null;
    return {
      code: f[1], name: '', price: 0,
      changePct: +f[2] || 0,
      changeAmt: 0,
      turnover: +f[15] || 0,
      hsl: 0,
      volumeRatio: 0,
      totalCap: (+f[3] || 0) * 1e6,
      floatCap: (+f[4] || 0) * 1e6,
    };
  }

  const parseRow = isLatest ? parseCurrentRow : parseHistoryRow;
  const allStocks = [];
  for (const row of rows) {
    let text = row;
    if (row.startsWith('U2Fsd')) {
      text = decryptRow(row);
      if (!text) continue;
    }
    const stock = parseRow(text);
    if (stock) allStocks.push(stock);
  }

  quoteDataCache.set(cacheKey, { stocks: allStocks, ts: Date.now(), volatile: isLatest });
  return allStocks;
}

// Merge industry data from hotmap with quote data
export function mergeData(base, stocks) {
  const merged = [];
  for (const s of stocks) {
    const info = base.byCode.get(s.code);
    merged.push({
      ...s,
      name: info?.name || s.name,
      labels: info?.labels || '',
      bk1: info ? base.bk1[info.bk1Idx] : undefined,
      bk2: info ? base.bk2[info.bk2Idx] : undefined,
      bk3: info ? base.bk3[info.bk3Idx] : undefined,
    });
  }
  return merged;
}

export function filterByMarket(stocks, marketKey) {
  if (!marketKey || marketKey === 'all') return stocks;
  return stocks.filter(s => {
    const l = s.labels;
    switch (marketKey) {
      case 'sh': return l.includes(',sh,');
      case 'sz': return l.includes(',sz,');
      case 'bj': return l.includes(',bj,');
      case 'kcb': return l.includes(',kcb,');
      case 'cyb': return l.includes(',cyb,');
      case 'hs300': return l.includes(',hs300,');
      case 'zz500': return l.includes(',zz500,');
      case 'zz1000': return l.includes(',zz1000,');
      default: return true;
    }
  });
}

export function getRecentWeekdays(n, fromDate) {
  const dates = [];
  let d;
  if (fromDate) {
    const m = String(fromDate).match(/^(\d{4})-?(\d{2})-?(\d{2})$/);
    d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
  } else {
    d = new Date();
  }
  while (dates.length < n) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) {
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      dates.push(d.getFullYear() + mm + dd);
    }
    d.setDate(d.getDate() - 1);
  }
  return dates;
}

const quoteDataCache = new Map();

export async function loadMultiDayQuoteData(dates, time, onProgress, onDayLoaded) {
  const results = new Map();
  const BATCH = 4;
  let loaded = 0;
  for (let i = 0; i < dates.length; i += BATCH) {
    const batch = dates.slice(i, i + BATCH);
    const promises = batch.map(async (d) => {
      try {
        const stocks = await loadQuoteData(d, time);
        if (stocks.length > 0) results.set(d, stocks);
        loaded++;
        onProgress?.(loaded, dates.length);
        try { onDayLoaded?.(d, stocks); } catch (e) { console.error(e); }
      } catch (e) {
        loaded++;
        onProgress?.(loaded, dates.length);
      }
    });
    await Promise.all(promises);
  }
  return results;
}
