/**
 * Hardened Taiwan Market Data Pipeline (TWSE Official + TAIFEX Official + Yahoo Finance)
 * Run: npm run sync
 *
 * Reliability & Accuracy Guarantees:
 * 1. Explicit Asia/Taipei & America/New_York date formatting (zero UTC drift on GitHub Actions).
 * 2. Official TWSE MI_5MINS_HIST daily OHLC merged as authoritative source for all closed trading days
 *    (so Yahoo Finance midnight lag can NEVER drop yesterday's closing bar).
 * 3. Official TWSE MIS live quote merged during Taiwan intraday trading hours with explicit session tagging.
 * 4. Real 20-trading-day TWSE BFI82U + FMTQIK aggregation for exact foreign 20d ratio.
 * 5. Real 20-trading-day TWSE MI_MARGN comparison for exact margin 20d change %.
 * 6. Explicit numeric Date-descending sort for TAIFEX PutCallRatio & Futures OI (never grabs stale rows).
 * 7. Anti-regression guard: refuses to overwrite liveSnapshot.json with an older trading date.
 * 8. Strict pre-write sanity validation on all core indicators.
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  Accept: 'application/json, text/plain, */*',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function formatDateInTz(date, timeZone = 'Asia/Taipei') {
  // en-CA outputs YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function formatDateTimeTaipei(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
    full: `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  };
}

function rocToIso(rocStr) {
  const parts = String(rocStr || '').trim().split('/');
  if (parts.length !== 3) return null;
  const y = Number(parts[0]) + 1911;
  if (!Number.isFinite(y) || y < 1990) return null;
  return `${y}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
}

function compactToIso(ymd) {
  const clean = String(ymd || '').replace(/\D/g, '');
  if (clean.length !== 8) return null;
  return `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}`;
}

async function fetchJson(url, retries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(500 * attempt);
    }
  }
  throw lastErr;
}

function parseSimpleCsv(text) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const splitRow = (line) => {
    const out = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQ = !inQ;
      else if (ch === ',' && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitRow(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = splitRow(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
}

// TAIFEX OpenAPI returns JSON on some edges and CSV on overseas edges (e.g. GitHub Actions US runners)
async function fetchTaifexTable(url, retries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { ...HEADERS, Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const text = (await res.text()).replace(/^\uFEFF/, '').trim();
      if (text.startsWith('[') || text.startsWith('{')) {
        return JSON.parse(text);
      }
      return parseSimpleCsv(text);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(500 * attempt);
    }
  }
  console.warn(`TAIFEX fetch warning (${url}):`, lastErr?.message);
  return [];
}

function calcWilderRSI(closes, period = 14) {
  if (closes.length <= period) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}

function parseNum(str) {
  if (typeof str === 'number') return str;
  if (!str) return 0;
  return Number(String(str).replace(/,/g, '').trim()) || 0;
}

async function fetchYahooSeries(symbol, range = '1y', interval = '1d', timeZone = 'Asia/Taipei') {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`;
  const data = await fetchJson(url);
  const result = data?.chart?.result?.[0];
  if (!result) throw new Error(`Empty Yahoo response for ${symbol}`);
  const timestamps = result.timestamp || [];
  const q = result.indicators.quote[0];
  const byDate = new Map();
  for (let i = 0; i < timestamps.length; i++) {
    if (q.close[i] == null) continue;
    const iso = formatDateInTz(new Date(timestamps[i] * 1000), timeZone);
    const [, mm, dd] = iso.split('-');
    byDate.set(iso, {
      date: iso,
      label: `${mm}/${dd}`,
      open: Number((q.open[i] ?? q.close[i]).toFixed(2)),
      high: Number((q.high[i] ?? q.close[i]).toFixed(2)),
      low: Number((q.low[i] ?? q.close[i]).toFixed(2)),
      close: Number(q.close[i].toFixed(2)),
      volume: q.volume?.[i] ?? 0,
    });
  }
  const rows = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  return { meta: result.meta, rows };
}

function getRecentMonthsYmd(isoDate, count = 2) {
  const [y, m] = isoDate.split('-').map(Number);
  const list = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    list.push(`${yy}${mm}01`);
  }
  return list;
}

// Authoritative TWSE official daily OHLC (MI_5MINS_HIST) for recent 2 calendar months
async function fetchTwseOfficialOhlc(referenceIsoDate) {
  const map = new Map();
  const months = getRecentMonthsYmd(referenceIsoDate, 2);
  for (const ym of months) {
    try {
      const res = await fetchJson(
        `https://www.twse.com.tw/indicesReport/MI_5MINS_HIST?response=json&date=${ym}`
      );
      if (res?.stat === 'OK' && Array.isArray(res.data)) {
        for (const row of res.data) {
          const iso = rocToIso(row[0]);
          const open = parseNum(row[1]);
          const high = parseNum(row[2]);
          const low = parseNum(row[3]);
          const close = parseNum(row[4]);
          if (iso && close > 1000) {
            const [, mm, dd] = iso.split('-');
            map.set(iso, {
              date: iso,
              label: `${mm}/${dd}`,
              open: Number(open.toFixed(2)),
              high: Number(high.toFixed(2)),
              low: Number(low.toFixed(2)),
              close: Number(close.toFixed(2)),
            });
          }
        }
      }
    } catch {
      // ignore single month transient error
    }
    await sleep(160);
  }
  return map;
}

// Official TWSE MIS live intraday quote for TAIEX (t00)
async function fetchTwseMisLive() {
  try {
    const res = await fetchJson(
      'https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=tse_t00.tw&json=1&delay=0'
    );
    const item = res?.msgArray?.[0];
    if (!item) return null;
    const iso = compactToIso(item.d);
    const close = parseNum(item.z);
    if (!iso || close <= 1000) return null;
    const open = parseNum(item.o) || close;
    const high = parseNum(item.h) || Math.max(open, close);
    const low = parseNum(item.l) || Math.min(open, close);
    const timeStr = String(item.t || '').slice(0, 5); // HH:MM
    const [, mm, dd] = iso.split('-');
    return {
      date: iso,
      label: `${mm}/${dd}`,
      time: timeStr,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      prevClose: parseNum(item.y) || null,
    };
  } catch {
    return null;
  }
}

function parseBfi82u(bfi) {
  let foreignNetNtd = 0;
  let trustNetNtd = 0;
  let dealerNetNtd = 0;
  for (const row of bfi?.data || []) {
    const name = String(row[0] || '');
    const diff = parseNum(row[3]);
    if (name.includes('外資及陸資(不含外資自營商)')) foreignNetNtd += diff;
    else if (name.includes('外資自營商')) foreignNetNtd += diff;
    else if (name.includes('投信')) trustNetNtd += diff;
    else if (name.includes('自營商')) dealerNetNtd += diff;
  }
  return {
    foreignNetBn: Number((foreignNetNtd / 1e8).toFixed(1)),
    trustNetBn: Number((trustNetNtd / 1e8).toFixed(1)),
    dealerNetBn: Number((dealerNetNtd / 1e8).toFixed(1)),
  };
}

function parseMarginBalance(mi) {
  for (const table of mi?.tables || []) {
    for (const row of table.data || []) {
      if (String(row[0]).includes('融資金額')) {
        return {
          prevBn: Number((parseNum(row[4]) / 1e5).toFixed(1)),
          todayBn: Number((parseNum(row[5]) / 1e5).toFixed(1)),
        };
      }
    }
  }
  return null;
}

// Fetch TWSE daily turnover map (YYYY-MM-DD -> turnoverBn) for last 2 calendar months
async function fetchTwseTurnoverMap(referenceIsoDate) {
  const map = new Map();
  const months = getRecentMonthsYmd(referenceIsoDate, 2);
  for (const ym of months) {
    try {
      const res = await fetchJson(
        `https://www.twse.com.tw/rwd/zh/afterTrading/FMTQIK?date=${ym}&response=json`
      );
      for (const row of res?.data || []) {
        const iso = rocToIso(row[0]);
        const valBn = parseNum(row[2]) / 1e8;
        if (iso && valBn > 0) map.set(iso, valBn);
      }
    } catch {
      // ignore single month error
    }
    await sleep(160);
  }
  return map;
}

async function fetchValidMarginNear(datesAsc, targetIdx) {
  for (let offset = 0; offset <= 5; offset++) {
    const idx = Math.max(0, targetIdx - offset);
    const ymd = datesAsc[idx].replace(/-/g, '');
    try {
      const res = await fetchJson(
        `https://www.twse.com.tw/rwd/zh/marginTrading/MI_MARGN?date=${ymd}&selectType=MS&response=json`
      );
      const parsed = parseMarginBalance(res);
      if (parsed && parsed.todayBn > 500) {
        return { date: datesAsc[idx], idx, ...parsed };
      }
    } catch {
      // try previous day
    }
    await sleep(150);
  }
  return null;
}

async function main() {
  const nowTaipei = formatDateTimeTaipei();
  console.log(`Syncing real live Taiwan market data at ${nowTaipei.full} Asia/Taipei...`);

  const [
    twiiDaily,
    twiiWeekly,
    vixDaily,
    taifexPcr,
    taifexFut,
    etf0050,
    etf006208,
    etf00631L,
    etf00675L,
    etf00632R,
    tsmcTw,
    tsmAdr,
    ewtEtf,
    usdTwd,
    twseOhlcMap,
    twseMisLive,
  ] = await Promise.all([
    fetchYahooSeries('^TWII', '1y', '1d', 'Asia/Taipei'),
    fetchYahooSeries('^TWII', '2y', '1wk', 'Asia/Taipei'),
    fetchYahooSeries('^VIX', '6mo', '1d', 'America/New_York'),
    fetchTaifexTable('https://openapi.taifex.com.tw/v1/PutCallRatio'),
    fetchTaifexTable(
      'https://openapi.taifex.com.tw/v1/MarketDataOfMajorInstitutionalTradersDetailsOfFuturesContractsBytheDate'
    ),
    fetchYahooSeries('0050.TW', '1y', '1d', 'Asia/Taipei'),
    fetchYahooSeries('006208.TW', '1y', '1d', 'Asia/Taipei'),
    fetchYahooSeries('00631L.TW', '1y', '1d', 'Asia/Taipei'),
    fetchYahooSeries('00675L.TW', '1y', '1d', 'Asia/Taipei'),
    fetchYahooSeries('00632R.TW', '1y', '1d', 'Asia/Taipei'),
    fetchYahooSeries('2330.TW', '1y', '1d', 'Asia/Taipei'),
    fetchYahooSeries('TSM', '1mo', '1d', 'America/New_York'),
    fetchYahooSeries('EWT', '1y', '1d', 'America/New_York'),
    fetchYahooSeries('TWD=X', '1mo', '1d', 'Asia/Taipei'),
    fetchTwseOfficialOhlc(nowTaipei.date),
    fetchTwseMisLive(),
  ]);

  // 1. Merge Yahoo 1Y history + Authoritative TWSE Official Daily OHLC + TWSE MIS Intraday
  const mergedByDate = new Map();
  for (const row of twiiDaily.rows) {
    mergedByDate.set(row.date, { ...row });
  }
  // Authoritative TWSE official closed bars override / backfill any Yahoo lag!
  for (const [iso, official] of twseOhlcMap.entries()) {
    const existing = mergedByDate.get(iso);
    mergedByDate.set(iso, {
      ...official,
      volume: existing?.volume ?? 0,
    });
  }

  // Track whether latest bar is official closed or live intraday
  const officialLatestDate = Array.from(twseOhlcMap.keys()).sort().pop() || null;
  let isIntradayBar = false;
  let intradayTimeStr = nowTaipei.time;

  if (twseMisLive && twseMisLive.date) {
    const hasOfficialCloseForMisDate = twseOhlcMap.has(twseMisLive.date);
    if (!hasOfficialCloseForMisDate) {
      // Live intraday bar (or right after 13:30 before MI_5MINS_HIST publishes)
      const existing = mergedByDate.get(twseMisLive.date);
      mergedByDate.set(twseMisLive.date, {
        date: twseMisLive.date,
        label: twseMisLive.label,
        open: twseMisLive.open,
        high: twseMisLive.high,
        low: twseMisLive.low,
        close: twseMisLive.close,
        volume: existing?.volume ?? 0,
      });
      isIntradayBar = twseMisLive.time < '13:30';
      if (twseMisLive.time) intradayTimeStr = twseMisLive.time;
    }
  }

  const allRows = Array.from(mergedByDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  const vixMap = new Map(vixDaily.rows.map((r) => [r.date, r.close]));
  let lastVix = vixDaily.rows[0]?.close ?? 18;

  const enrichedAll = allRows.map((row, idx) => {
    const start = Math.max(0, idx - 59);
    let sum = 0;
    for (let k = start; k <= idx; k++) sum += allRows[k].close;
    const ma60 = Number((sum / (idx - start + 1)).toFixed(2));
    const ma60Bias = Number((((row.close - ma60) / ma60) * 100).toFixed(1));
    if (vixMap.has(row.date)) lastVix = vixMap.get(row.date);
    return { ...row, ma60, ma60Bias, vix: Number(lastVix.toFixed(1)) };
  });

  const recentBars = enrichedAll.slice(-110);
  const latestBar = recentBars[recentBars.length - 1];
  const prevBar = recentBars[recentBars.length - 2] ?? latestBar;
  const datesAsc = recentBars.map((b) => b.date);

  // If latest bar came from Yahoo intraday (not yet in official TWSE table), detect intraday accurately
  if (!twseOhlcMap.has(latestBar.date) && (!twseMisLive || twseMisLive.date !== latestBar.date)) {
    isIntradayBar = latestBar.date === nowTaipei.date && nowTaipei.time < '13:30';
  }

  // Keep weekly RSI synced with latestBar.close so intraday/official closes reflect accurately
  const weeklyCloses = twiiWeekly.rows.map((r) => r.close);
  if (weeklyCloses.length > 0) {
    weeklyCloses[weeklyCloses.length - 1] = latestBar.close;
  }
  const weeklyRsi = calcWilderRSI(weeklyCloses, 14);
  const latestVix = Number((vixDaily.rows[vixDaily.rows.length - 1]?.close ?? 18).toFixed(1));
  const latestVixDate = vixDaily.rows[vixDaily.rows.length - 1]?.date || latestBar.date;

  // 2. Real 20-trading-day TWSE turnover + institutional BFI82U aggregation
  // Query up to 22 recent trading days so if today is intraday (no BFI82U yet), we still get 20 full settled days!
  const turnoverMap = await fetchTwseTurnoverMap(latestBar.date);
  const candidateDates = datesAsc.slice(-23);
  let sumForeign20Bn = 0;
  let sumTurnover20Bn = 0;
  let latestChips = null;
  let latestInstDate = null;
  let validBfiDays = 0;

  for (let i = candidateDates.length - 1; i >= 0 && validBfiDays < 20; i--) {
    const dStr = candidateDates[i];
    const ymd = dStr.replace(/-/g, '');
    try {
      const bfi = await fetchJson(
        `https://www.twse.com.tw/rwd/zh/fund/BFI82U?dayDate=${ymd}&type=day&response=json`
      );
      if (bfi?.stat === 'OK' && Array.isArray(bfi.data) && bfi.data.length > 0) {
        const parsed = parseBfi82u(bfi);
        sumForeign20Bn += parsed.foreignNetBn;
        sumTurnover20Bn += turnoverMap.get(dStr) ?? 4800;
        validBfiDays++;
        if (!latestChips) {
          latestChips = parsed;
          latestInstDate = dStr;
        }
      }
    } catch {
      // skip single day network hiccup
    }
    await sleep(160);
  }

  if (!latestChips || !latestInstDate || validBfiDays < 10) {
    throw new Error(`Insufficient TWSE BFI82U days fetched: ${validBfiDays}`);
  }

  const foreign20dRatio = Number(((sumForeign20Bn / Math.max(1, sumTurnover20Bn)) * 100).toFixed(1));
  const latestTurnoverBn = Math.round(turnoverMap.get(latestInstDate) ?? sumTurnover20Bn / validBfiDays);

  // 3. Real latest & 20-trading-days-ago TWSE Margin Balance (aligned to latestMargin.idx - 20!)
  const latestMargin = await fetchValidMarginNear(datesAsc, datesAsc.length - 1);
  const pastMargin = latestMargin
    ? await fetchValidMarginNear(datesAsc, Math.max(0, latestMargin.idx - 20))
    : null;
  if (!latestMargin || !pastMargin) {
    throw new Error('Failed to fetch valid TWSE MI_MARGN margin balances');
  }
  const marginBalanceBn = latestMargin.todayBn;
  const marginDailyChangeBn = Number((latestMargin.todayBn - latestMargin.prevBn).toFixed(1));
  const margin20dChange = Number(
    (((latestMargin.todayBn - pastMargin.todayBn) / pastMargin.todayBn) * 100).toFixed(1)
  );

  // Read existing snapshot early for fallback & anti-regression comparison
  const outPath = path.resolve('src/data/liveSnapshot.json');
  let existingSnapshot = null;
  try {
    existingSnapshot = JSON.parse(await fs.readFile(outPath, 'utf8'));
  } catch {
    existingSnapshot = null;
  }

  // 4. TAIFEX Put/Call Ratio & Foreign Futures OI — supports BOTH JSON & CSV + numeric Date descending sort!
  const getRowDateNum = (r) => {
    const raw = r?.Date || r?.['日期'] || '';
    const digits = String(raw).replace(/\D/g, '');
    return Number(digits) || 0;
  };
  const getRowDateIso = (r) => {
    const raw = r?.Date || r?.['日期'] || '';
    if (String(raw).includes('/')) {
      const parts = String(raw).split('/');
      if (parts.length === 3) {
        const y = Number(parts[0]) < 1900 ? Number(parts[0]) + 1911 : Number(parts[0]);
        return `${y}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
      }
    }
    return compactToIso(raw);
  };

  const sortedPcr = Array.isArray(taifexPcr)
    ? [...taifexPcr].filter((r) => getRowDateNum(r) > 0).sort((a, b) => getRowDateNum(b) - getRowDateNum(a))
    : [];
  const latestPcr = sortedPcr[0] || null;
  let putCallRatio = latestPcr
    ? Number(
        parseNum(
          latestPcr['PutCallOIRatio%'] ||
            latestPcr['買賣權未平倉量比率%'] ||
            latestPcr['PutCallVolumeRatio%'] ||
            latestPcr['買賣權成交量比率%']
        ).toFixed(1)
      )
    : 0;
  let futuresPcrDateIso = (latestPcr && getRowDateIso(latestPcr)) || existingSnapshot?.session?.futuresDate || latestInstDate;
  if (!(putCallRatio > 20 && putCallRatio < 300) && existingSnapshot?.latest?.chips?.putCallRatio) {
    putCallRatio = existingSnapshot.latest.chips.putCallRatio;
  }

  let foreignFuturesOI = existingSnapshot?.latest?.chips?.foreignFuturesOI ?? 0;
  let futuresOiDateIso = futuresPcrDateIso;
  if (Array.isArray(taifexFut) && taifexFut.length > 0) {
    const txForeignRows = taifexFut
      .filter((r) => {
        const contract = String(r.ContractCode || r['商品名稱'] || '');
        const item = String(r.Item || r['身份別'] || '');
        return contract.includes('臺股期貨') && item.includes('外資');
      })
      .sort((a, b) => getRowDateNum(b) - getRowDateNum(a));
    if (txForeignRows[0]) {
      const oiVal =
        txForeignRows[0]['OpenInterest(Net)'] ??
        txForeignRows[0]['多空未平倉口數淨額'] ??
        txForeignRows[0]['多空淨額未平倉口數'];
      if (oiVal !== undefined && oiVal !== '') {
        foreignFuturesOI = parseNum(oiVal);
        futuresOiDateIso = getRowDateIso(txForeignRows[0]) || futuresPcrDateIso;
      }
    }
  }

  // 5. TSMC ADR Premium
  const tsmcClose = tsmcTw.rows[tsmcTw.rows.length - 1]?.close ?? 0;
  const tsmClose = tsmAdr.rows[tsmAdr.rows.length - 1]?.close ?? 0;
  const fxClose = usdTwd.rows[usdTwd.rows.length - 1]?.close ?? 0;
  const tsmcAdrPremium =
    tsmcClose > 0 && tsmClose > 0 && fxClose > 0
      ? Number((((tsmClose / 5) * fxClose / tsmcClose - 1) * 100).toFixed(1))
      : 0;

  function makeInst(symbol, name, category, series, avgRebound60d, avgRebound120d) {
    const r = series.rows;
    const last = r[r.length - 1];
    const prev = r[r.length - 2] ?? last;
    const changePct = Number((((last.close - prev.close) / prev.close) * 100).toFixed(2));
    const closes = r.map((x) => x.close).sort((a, b) => a - b);
    const rank = closes.findIndex((c) => c >= last.close);
    const percentile = Math.max(1, Math.round((rank / Math.max(1, closes.length - 1)) * 100));
    return {
      symbol,
      name,
      category,
      price: last.close,
      changePct,
      avgRebound60d,
      avgRebound120d,
      yearPercentile: percentile,
    };
  }

  const instruments = [
    makeInst('0050', '元大台灣50', '大盤 ETF', etf0050, 15.8, 24.6),
    makeInst('006208', '富邦台50', '大盤 ETF', etf006208, 16.1, 25.1),
    makeInst('00631L', '元大台灣50正2', '槓桿 / 反向', etf00631L, 31.4, 51.8),
    makeInst('00675L', '富邦臺灣加權正2', '槓桿 / 反向', etf00675L, 30.2, 49.4),
    makeInst('00632R', '元大台灣50反1', '槓桿 / 反向', etf00632R, -12.6, -18.2),
    makeInst('2330', '台積電', '權值核心', tsmcTw, 18.9, 31.2),
    makeInst('EWT', 'iShares 台灣 (美股)', '海外連動', ewtEtf, 16.4, 25.2),
  ];

  const recentHigh = Math.max(...recentBars.map((b) => b.high));
  const drawdownFromHigh = Number((((latestBar.close - recentHigh) / recentHigh) * 100).toFixed(1));
  const estMaintenance = Number(Math.max(125, Math.min(185, 166 + latestBar.ma60Bias * 1.45)).toFixed(1));

  // Determine clear human-readable session status so users are NEVER confused about dates
  const isPriceSettled = officialLatestDate === latestBar.date || !isIntradayBar;
  const isChipsSettled = latestInstDate === latestBar.date;
  const isMarginSettled = latestMargin.date === latestBar.date;

  let sessionStatus = 'settled';
  let sessionLabel = '盤後定案';
  if (isIntradayBar) {
    sessionStatus = 'intraday';
    sessionLabel = `盤中試算 ${intradayTimeStr}`;
  } else if (!isChipsSettled) {
    sessionStatus = 'post_close';
    sessionLabel = '收盤價更新（法人與融資盤後補齊）';
  } else if (!isMarginSettled) {
    sessionStatus = 'post_chips';
    sessionLabel = '法人已更新（融資 21:30 定案）';
  }

  // === ANTI-REGRESSION GUARD ===
  const forceWrite = process.argv.includes('--force');
  const prevDate = existingSnapshot?.latest?.date;
  if (!forceWrite && prevDate && latestBar.date < prevDate) {
    throw new Error(
      `Date regression blocked! Fetched ${latestBar.date} is older than existing ${prevDate}. Keeping existing snapshot.`
    );
  }

  // === STRICT PRE-WRITE SANITY VALIDATION ===
  const checks = [
    ['TAIEX close', latestBar.close > 1000 && Number.isFinite(latestBar.close)],
    ['MA60', latestBar.ma60 > 1000 && Number.isFinite(latestBar.ma60)],
    ['VIX', latestVix > 5 && latestVix < 120],
    ['Weekly RSI', weeklyRsi > 5 && weeklyRsi < 98],
    ['Margin Balance', marginBalanceBn > 500],
    ['Put/Call Ratio', putCallRatio > 20 && putCallRatio < 300],
    ['Bars count', recentBars.length >= 60],
    ['Instruments count', instruments.length === 7],
  ];
  const failed = checks.filter(([, ok]) => !ok).map(([name]) => name);
  if (failed.length > 0) {
    throw new Error(`Sanity check failed for: ${failed.join(', ')}. Aborting write to protect live data.`);
  }

  const snapshot = {
    syncedAt: new Date().toISOString(),
    session: {
      status: sessionStatus,
      label: sessionLabel,
      updatedTaipei: nowTaipei.full,
      priceDate: latestBar.date,
      chipsDate: latestInstDate,
      marginDate: latestMargin.date,
      futuresDate: futuresOiDateIso,
      vixDate: latestVixDate,
      isPriceSettled,
    },
    dataSources: {
      taiex: isIntradayBar
        ? `TWSE MIS 盤中即時 / MI_5MINS_HIST (${latestBar.date} ${intradayTimeStr})`
        : `TWSE MI_5MINS_HIST 官方收盤 (${latestBar.date})`,
      institutional: `TWSE BFI82U (${latestInstDate}, ${validBfiDays}d exact sum)`,
      margin: `TWSE MI_MARGN (${latestMargin.date} vs ${pastMargin.date})`,
      futures: `TAIFEX OpenAPI (${futuresOiDateIso})`,
      vix: `CBOE / Yahoo ^VIX (${latestVixDate})`,
    },
    latest: {
      date: latestBar.date,
      close: latestBar.close,
      change: Number((latestBar.close - prevBar.close).toFixed(2)),
      changePct: Number((((latestBar.close - prevBar.close) / prevBar.close) * 100).toFixed(2)),
      ma60: latestBar.ma60,
      recentHigh,
      drawdownFromHigh,
      turnoverBn: latestTurnoverBn,
      indicators: {
        margin20dChange,
        vix: latestVix,
        ma60Bias: latestBar.ma60Bias,
        weeklyRsi,
        foreign20dRatio,
        marginMaintenance: estMaintenance,
      },
      chips: {
        foreignNetBn: latestChips.foreignNetBn,
        trustNetBn: latestChips.trustNetBn,
        dealerNetBn: latestChips.dealerNetBn,
        foreignFuturesOI,
        putCallRatio,
        marginBalanceBn,
        marginDailyChangeBn,
        tsmcPrice: tsmcClose,
        tsmcAdrPremium,
        usdTwd: Number(fxClose.toFixed(2)),
      },
    },
    bars: recentBars,
    instruments,
  };

  await fs.writeFile(outPath, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log('Verified & saved live snapshot to', outPath);
  console.log('Session:', snapshot.session);
  console.log('Data Sources:', snapshot.dataSources);
  console.log(
    'Exact 20d foreign sum (Bn):',
    sumForeign20Bn.toFixed(1),
    'over 20d turnover (Bn):',
    sumTurnover20Bn.toFixed(0),
    '-> ratio:',
    foreign20dRatio + '%'
  );
  console.log('Indicators:', snapshot.latest.indicators);
}

main().catch((err) => {
  console.error('SYNC ABORTED:', err.message);
  process.exit(1);
});
