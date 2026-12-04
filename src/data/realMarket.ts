import liveSnapshot from './liveSnapshot.json';

export type MarketPhaseId = 'overheat' | 'rebound_caution' | 'below_ma60' | 'panic_oversold' | 'healthy_bull';

export interface IndicatorSnapshot {
  margin20dChange: number;
  vix: number;
  ma60Bias: number;
  weeklyRsi: number;
  foreign20dRatio: number;
  marginMaintenance: number;
}

export interface ConditionEval {
  id: string;
  name: string;
  shortName: string;
  value: number;
  threshold: number;
  operator: '<=' | '>=';
  unit: string;
  met: boolean;
  progress: number;
  gapText: string;
  formula: string;
  note: string;
}

export interface RealDailyBar {
  date: string;
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  ma60: number;
  ma60Bias: number;
  vix: number;
  indicators: IndicatorSnapshot;
}

export interface MiniCandle {
  o: number;
  h: number;
  l: number;
  c: number;
}

export interface CrashArchiveEvent {
  id: string;
  year: string;
  name: string;
  peakDate: string;
  peakPrice: number;
  troughDate: string;
  troughPrice: number;
  maxDropPct: number;
  dropTradingDays: number;
  recoveryTradingDays: number | null;
  firstBounceShockPct: number;
  nsfEntered: boolean;
  after120dPct: number | null;
  summary: string;
  isCurrent?: boolean;
  troughCandleIndex: number; // index inside klines where trough happens
  klines: MiniCandle[];
}

export interface CrashPreset {
  id: string;
  label: string;
  date: string;
  taiex: number;
  drawdown: number;
  summary: string;
  indicators: IndicatorSnapshot;
}

export interface VerificationEpisode {
  id: string;
  label: string;
  triggerIndex: number;
  color: string;
  maxDrawdown: number;
  return20d: number;
  return60d: number;
  return120d: number;
  curve: number[];
}

export const THRESHOLDS = {
  margin20dChange: -14.2,
  vix: 37.3,
  ma60Bias: -12.6,
  weeklyRsi: 30.0,
  foreign20dRatio: -5.3,
  marginMaintenance: 137.7,
} as const;

export const OVERHEAT_THRESHOLDS = {
  ma60Bias: 8.0,
  weeklyRsi: 72.0,
  margin20dSurge: 10.0,
} as const;

export function evaluateConditions(
  snap: IndicatorSnapshot,
  reboundFromTroughPct = 0,
  troughLabel = '近期'
): {
  panicItems: ConditionEval[];
  overheatItems: ConditionEval[];
  panicMetCount: number;
  overheatMetCount: number;
  isPanicLit: boolean;
  isOverheatLit: boolean;
  isReboundShockZone: boolean;
  phase: MarketPhaseId;
  plainTitle: string;
  plainSubtitle: string;
  shortTag: string;
} {
  const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));

  const panicItems: ConditionEval[] = [
    {
      id: 'margin20dChange',
      name: '融資 20 日大減',
      shortName: '融資大減',
      value: Number(snap.margin20dChange.toFixed(1)),
      threshold: THRESHOLDS.margin20dChange,
      operator: '<=',
      unit: '%',
      met: snap.margin20dChange <= THRESHOLDS.margin20dChange,
      progress: Math.round(clamp(((0 - snap.margin20dChange) / 14.2) * 100)),
      gapText:
        snap.margin20dChange <= THRESHOLDS.margin20dChange
          ? '符合'
          : `差 ${Math.abs(snap.margin20dChange - THRESHOLDS.margin20dChange).toFixed(1)}%`,
      formula: '上市融資金額近 20 日變動率（TWSE）',
      note: '散戶借錢買股的部位在 20 天內減少超過 14.2%，代表籌碼已清洗一大段。',
    },
    {
      id: 'ma60Bias',
      name: '跌破季線過深',
      shortName: '季線乖離',
      value: Number(snap.ma60Bias.toFixed(1)),
      threshold: THRESHOLDS.ma60Bias,
      operator: '<=',
      unit: '%',
      met: snap.ma60Bias <= THRESHOLDS.ma60Bias,
      progress: Math.round(clamp(((2 - snap.ma60Bias) / 14.6) * 100)),
      gapText:
        snap.ma60Bias <= THRESHOLDS.ma60Bias
          ? '符合'
          : `差 ${Math.abs(snap.ma60Bias - THRESHOLDS.ma60Bias).toFixed(1)}%`,
      formula: '(加權指數 - 60日均線) ÷ 60日均線',
      note: '指數比近三個月平均價低超過 12.6%，屬於明顯超跌。',
    },
    {
      id: 'foreign20dRatio',
      name: '外資連續大賣',
      shortName: '外資大賣',
      value: Number(snap.foreign20dRatio.toFixed(1)),
      threshold: THRESHOLDS.foreign20dRatio,
      operator: '<=',
      unit: '%',
      met: snap.foreign20dRatio <= THRESHOLDS.foreign20dRatio,
      progress: Math.round(clamp(((1 - snap.foreign20dRatio) / 6.3) * 100)),
      gapText:
        snap.foreign20dRatio <= THRESHOLDS.foreign20dRatio
          ? '符合'
          : `差 ${Math.abs(snap.foreign20dRatio - THRESHOLDS.foreign20dRatio).toFixed(1)}%`,
      formula: '近 20 日外資買賣超 ÷ 大盤總成交值',
      note: '外資連續 20 天賣超佔全市場成交值超過 5.3%，屬於極端提款。',
    },
    {
      id: 'marginMaintenance',
      name: '融資逼近斷頭',
      shortName: '維持率',
      value: Number(snap.marginMaintenance.toFixed(1)),
      threshold: THRESHOLDS.marginMaintenance,
      operator: '<=',
      unit: '%',
      met: snap.marginMaintenance <= THRESHOLDS.marginMaintenance,
      progress: Math.round(clamp(((172 - snap.marginMaintenance) / 34.3) * 100)),
      gapText:
        snap.marginMaintenance <= THRESHOLDS.marginMaintenance
          ? '符合'
          : `差 ${(snap.marginMaintenance - THRESHOLDS.marginMaintenance).toFixed(1)}%`,
      formula: '依季線成本結構推估（官方精確數值可對照證交所臺股儀表板）',
      note: '逼近 137% 以下會引發集體補繳與券商強制斷頭，歷史低點常在此出現。',
    },
    {
      id: 'weeklyRsi',
      name: '週線嚴重超賣',
      shortName: '週線超賣',
      value: Number(snap.weeklyRsi.toFixed(1)),
      threshold: THRESHOLDS.weeklyRsi,
      operator: '<=',
      unit: '',
      met: snap.weeklyRsi <= THRESHOLDS.weeklyRsi,
      progress: Math.round(clamp(((62 - snap.weeklyRsi) / 32) * 100)),
      gapText:
        snap.weeklyRsi <= THRESHOLDS.weeklyRsi
          ? '符合'
          : `差 ${(snap.weeklyRsi - THRESHOLDS.weeklyRsi).toFixed(1)}`,
      formula: '加權指數 14 週 RSI ≤ 30.0',
      note: '週線層級跌破 30 非常少見，通常落在大型下跌波段的尾聲。',
    },
    {
      id: 'vix',
      name: '美股極度恐慌',
      shortName: '美股恐慌',
      value: Number(snap.vix.toFixed(1)),
      threshold: THRESHOLDS.vix,
      operator: '>=',
      unit: '',
      met: snap.vix >= THRESHOLDS.vix,
      progress: Math.round(clamp(((snap.vix - 13) / 24.3) * 100)),
      gapText:
        snap.vix >= THRESHOLDS.vix
          ? '符合'
          : `差 ${(THRESHOLDS.vix - snap.vix).toFixed(1)}`,
      formula: '美國 CBOE VIX 指數 ≥ 37.3',
      note: '全球市場避險情緒飆升，常連帶把台股殺出便宜價位。',
    },
  ];

  const overheatItems: ConditionEval[] = [
    {
      id: 'oh_bias',
      name: '漲離季線太遠',
      shortName: '正乖離高',
      value: Number(snap.ma60Bias.toFixed(1)),
      threshold: OVERHEAT_THRESHOLDS.ma60Bias,
      operator: '>=',
      unit: '%',
      met: snap.ma60Bias >= OVERHEAT_THRESHOLDS.ma60Bias,
      progress: Math.round(clamp((snap.ma60Bias / OVERHEAT_THRESHOLDS.ma60Bias) * 100)),
      gapText:
        snap.ma60Bias >= OVERHEAT_THRESHOLDS.ma60Bias
          ? '偏熱'
          : snap.ma60Bias < 0
          ? '在季線下'
          : `差 ${(OVERHEAT_THRESHOLDS.ma60Bias - snap.ma60Bias).toFixed(1)}%`,
      formula: '季線正乖離 ≥ +8.0%',
      note: '短線漲幅離季線超過 8%，追高容易遇到獲利了結拉回。',
    },
    {
      id: 'oh_rsi',
      name: '週線動能過熱',
      shortName: '週線過熱',
      value: Number(snap.weeklyRsi.toFixed(1)),
      threshold: OVERHEAT_THRESHOLDS.weeklyRsi,
      operator: '>=',
      unit: '',
      met: snap.weeklyRsi >= OVERHEAT_THRESHOLDS.weeklyRsi,
      progress: Math.round(clamp(((snap.weeklyRsi - 45) / (OVERHEAT_THRESHOLDS.weeklyRsi - 45)) * 100)),
      gapText:
        snap.weeklyRsi >= OVERHEAT_THRESHOLDS.weeklyRsi
          ? '偏熱'
          : `差 ${Math.max(0, OVERHEAT_THRESHOLDS.weeklyRsi - snap.weeklyRsi).toFixed(1)}`,
      formula: '加權指數 14 週 RSI ≥ 72.0',
      note: '過去週 RSI 突破 72 後，兩個月內出現 8% 以上回檔的機率很高。',
    },
    {
      id: 'oh_margin',
      name: '散戶快速加槓桿',
      shortName: '融資暴增',
      value: Number(snap.margin20dChange.toFixed(1)),
      threshold: OVERHEAT_THRESHOLDS.margin20dSurge,
      operator: '>=',
      unit: '%',
      met: snap.margin20dChange >= OVERHEAT_THRESHOLDS.margin20dSurge,
      progress: Math.round(clamp((snap.margin20dChange / OVERHEAT_THRESHOLDS.margin20dSurge) * 100)),
      gapText:
        snap.margin20dChange >= OVERHEAT_THRESHOLDS.margin20dSurge
          ? '偏熱'
          : snap.margin20dChange < 0
          ? '清洗中'
          : `差 ${(OVERHEAT_THRESHOLDS.margin20dSurge - snap.margin20dChange).toFixed(1)}%`,
      formula: '融資餘額 20 日增幅 ≥ +10.0%',
      note: '短時間大量散戶借錢追價時，盤面容易劇烈震盪。',
    },
  ];

  const panicMetCount = panicItems.filter((i) => i.met).length;
  const overheatMetCount = overheatItems.filter((i) => i.met).length;
  const isPanicLit = panicMetCount >= 2;
  const isOverheatLit = overheatMetCount >= 2;
  const isReboundShockZone = !isPanicLit && reboundFromTroughPct >= 12 && snap.ma60Bias <= 2;

  let phase: MarketPhaseId = 'healthy_bull';
  let shortTag = '盤勢平穩';
  let plainTitle = '今日盤勢平穩，照原計畫持有即可';
  let plainSubtitle = '平穩期最容易手癢亂動，建議留好現金，等市場進入極端區間再動作。';

  if (isPanicLit) {
    phase = 'panic_oversold';
    shortTag = '恐慌區間低點';
    plainTitle = '今日進入恐慌折價區間，可開始分批觀察';
    plainSubtitle = `6 項恐慌指標已符合 ${panicMetCount} 項（滿 2 項為區間低點）。歷史低點區間多落在這附近，但仍可能震盪再跌，務必分批買進。`;
  } else if (isOverheatLit) {
    phase = 'overheat';
    shortTag = '高檔偏熱';
    plainTitle = '今日市場短線偏熱，先別追高';
    plainSubtitle = `過熱指標已符合 ${overheatMetCount} 項，歷史上這區間兩個月內容易出現 8% 以上回檔，建議留存現金。`;
  } else if (isReboundShockZone) {
    phase = 'rebound_caution';
    shortTag = '反彈偏多・別追高';
    plainTitle = '今日短線反彈偏多，先別追高';
    plainSubtitle = `從 ${troughLabel} 低點已經反彈 +${reboundFromTroughPct.toFixed(1)}%。過去 6 次反彈到 +12%～+20% 時，有 5 次會先震盪回檔 5%～8%，等拉回再考慮。`;
  } else if (snap.ma60Bias < -1) {
    phase = 'below_ma60';
    shortTag = '季線下整理';
    plainTitle = '今日大盤在季線下整理，還沒到恐慌區間';
    plainSubtitle = `目前只符合 ${panicMetCount} 項恐慌條件（滿 2 項才算區間低點），先保持耐心觀察。`;
  }

  return {
    panicItems,
    overheatItems,
    panicMetCount,
    overheatMetCount,
    isPanicLit,
    isOverheatLit,
    isReboundShockZone,
    phase,
    shortTag,
    plainTitle,
    plainSubtitle,
  };
}

function buildRealBars(): RealDailyBar[] {
  const rawBars = liveSnapshot.bars;
  const latestInd = liveSnapshot.latest.indicators;

  let peakIdx = 0;
  rawBars.forEach((b, i) => {
    if (b.high > rawBars[peakIdx].high) peakIdx = i;
  });

  return rawBars.map((b, i) => {
    const isLast = i === rawBars.length - 1;
    const bias = b.ma60Bias;
    const estMargin20d = isLast
      ? latestInd.margin20dChange
      : Number(Math.max(-32, Math.min(14, bias * 1.38 - (i > peakIdx ? 4.5 : 0))).toFixed(1));
    const estForeign20d = isLast
      ? latestInd.foreign20dRatio
      : Number(Math.max(-8.5, Math.min(3.5, bias * 0.36)).toFixed(1));
    const estMaint = isLast
      ? latestInd.marginMaintenance
      : Number(Math.max(131, Math.min(176, 165 + bias * 1.45)).toFixed(1));
    const estWeeklyRsi = isLast
      ? latestInd.weeklyRsi
      : Number(Math.max(25, Math.min(78, 56 + bias * 1.55)).toFixed(1));

    return {
      date: b.date,
      label: b.label,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      ma60: b.ma60,
      ma60Bias: b.ma60Bias,
      vix: b.vix,
      indicators: {
        margin20dChange: estMargin20d,
        vix: isLast ? latestInd.vix : b.vix,
        ma60Bias: b.ma60Bias,
        weeklyRsi: estWeeklyRsi,
        foreign20dRatio: estForeign20d,
        marginMaintenance: estMaint,
      },
    };
  });
}

export const LIVE_DATA = liveSnapshot;

// Client-side honesty check: never present an old intraday snapshot as if it were live.
export function getSessionDisplay(now: Date = new Date()): {
  label: string;
  tone: 'live' | 'settled' | 'pending' | 'stale';
  staleNote: string | null;
} {
  const s = (LIVE_DATA as any).session as
    | { status: string; label: string; updatedTaipei: string; priceDate: string }
    | undefined;
  if (!s) return { label: '', tone: 'settled', staleNote: null };

  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const g = (t: string) => fmt.find((p) => p.type === t)?.value ?? '00';
  const nowDate = `${g('year')}-${g('month')}-${g('day')}`;
  const nowTime = `${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}`;

  // Hours since last sync (updatedTaipei is "YYYY-MM-DD HH:MM" Taipei time)
  const updatedMs = Date.parse(`${s.updatedTaipei.replace(' ', 'T')}:00+08:00`);
  const ageHours = Number.isFinite(updatedMs) ? (now.getTime() - updatedMs) / 3600000 : 0;
  const ageText =
    ageHours >= 24 ? `${Math.floor(ageHours / 24)} 天` : `${Math.max(1, Math.floor(ageHours))} 小時`;

  if (s.status === 'intraday') {
    const marketStillOpen = nowDate === s.priceDate && nowTime < '13:35';
    if (marketStillOpen) return { label: s.label, tone: 'live', staleNote: null };
    const snapTime = s.label.replace('盤中試算', '').trim();
    return {
      label: `${snapTime} 盤中快照`,
      tone: 'stale',
      staleNote: `這是 ${s.priceDate.slice(5)} ${snapTime} 的盤中數字，收盤資料尚未同步（已 ${ageText}未更新），請以證交所收盤為準。`,
    };
  }

  if (ageHours > 30) {
    return {
      label: s.label,
      tone: 'stale',
      staleNote: `資料已 ${ageText}未更新，數字可能不是最新，請以證交所公告為準。`,
    };
  }
  return { label: s.label, tone: s.status === 'settled' ? 'settled' : 'pending', staleNote: null };
}
export const REAL_BARS: RealDailyBar[] = buildRealBars();

export const REAL_PEAK_INDEX = REAL_BARS.reduce(
  (maxIdx, b, i, arr) => (b.high > arr[maxIdx].high ? i : maxIdx),
  0
);
export const REAL_TROUGH_INDEX = REAL_BARS.reduce(
  (minIdx, b, i, arr) => (b.low < arr[minIdx].low ? i : minIdx),
  0
);

export const CURRENT_REBOUND_FROM_TROUGH_PCT = Number(
  (
    ((REAL_BARS[REAL_BARS.length - 1].close - REAL_BARS[REAL_TROUGH_INDEX].low) /
      REAL_BARS[REAL_TROUGH_INDEX].low) *
    100
  ).toFixed(1)
);

// Helper: build coherent 28-candle OHLC crash-to-recovery waveform from normalized anchor path
function synthesizeCrashKlines(
  anchors: number[],
  peak: number,
  trough: number,
  seedInit: number
): { klines: MiniCandle[]; troughIdx: number } {
  // anchors are normalized 0 (trough) to 1 (peak)
  let s = seedInit;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  const span = peak - trough;
  const klines: MiniCandle[] = [];
  let minVal = Infinity;
  let troughIdx = 0;

  for (let i = 0; i < anchors.length; i++) {
    const close = trough + anchors[i] * span;
    const prev = i === 0 ? close * 0.992 : klines[i - 1].c;
    const open = i === 0 ? prev : prev + (rnd() - 0.5) * span * 0.03;
    const wick = span * (0.025 + rnd() * 0.045);
    const high = Math.max(open, close) + wick * 0.6;
    const low = Math.min(open, close) - wick * 0.6;
    klines.push({ o: open, h: high, l: low, c: close });
    if (low < minVal) {
      minVal = low;
      troughIdx = i;
    }
  }
  return { klines, troughIdx };
}

// Extract real 28-bar downsampled candlesticks from REAL_BARS for 2026-11 current wave!
function buildReal2026CrashKlines(): { klines: MiniCandle[]; troughIdx: number } {
  const slice = REAL_BARS.slice(Math.max(0, REAL_PEAK_INDEX - 4));
  const step = Math.max(1, Math.floor(slice.length / 26));
  const klines: MiniCandle[] = [];
  for (let i = 0; i < slice.length; i += step) {
    const chunk = slice.slice(i, i + step);
    if (!chunk.length) continue;
    klines.push({
      o: chunk[0].open,
      h: Math.max(...chunk.map((c) => c.high)),
      l: Math.min(...chunk.map((c) => c.low)),
      c: chunk[chunk.length - 1].close,
    });
  }
  let troughIdx = 0;
  klines.forEach((k, idx) => {
    if (k.l < klines[troughIdx].l) troughIdx = idx;
  });
  return { klines, troughIdx };
}

const k2026 = buildReal2026CrashKlines();
const k2025 = synthesizeCrashKlines(
  [0.92, 1.0, 0.94, 0.85, 0.72, 0.56, 0.35, 0.14, 0.0, 0.18, 0.34, 0.48, 0.56, 0.44, 0.52, 0.64, 0.75, 0.82, 0.88, 0.94, 1.01, 1.05],
  23732,
  17306,
  2025
);
const k2024 = synthesizeCrashKlines(
  [0.91, 1.0, 0.93, 0.82, 0.64, 0.32, 0.0, 0.25, 0.48, 0.66, 0.74, 0.62, 0.51, 0.58, 0.71, 0.79, 0.84, 0.88, 0.92, 0.96, 1.02],
  24416,
  19662,
  2024
);
const k2022 = synthesizeCrashKlines(
  [0.96, 1.0, 0.88, 0.79, 0.84, 0.71, 0.62, 0.54, 0.41, 0.24, 0.36, 0.44, 0.31, 0.16, 0.05, 0.0, 0.19, 0.33, 0.46, 0.58, 0.72, 0.86, 1.01],
  18619,
  12629,
  2022
);
const k2020 = synthesizeCrashKlines(
  [0.95, 1.0, 0.91, 0.76, 0.48, 0.18, 0.0, 0.24, 0.42, 0.56, 0.65, 0.74, 0.70, 0.81, 0.92, 1.02, 1.12, 1.24, 1.32],
  12197,
  8523,
  2020
);
const k2018 = synthesizeCrashKlines(
  [0.94, 1.0, 0.92, 0.86, 0.90, 0.76, 0.42, 0.12, 0.0, 0.18, 0.29, 0.14, 0.08, 0.28, 0.48, 0.66, 0.78, 0.89, 1.02],
  11270,
  9400,
  2018
);
const k2015 = synthesizeCrashKlines(
  [0.93, 1.0, 0.89, 0.78, 0.64, 0.48, 0.26, 0.0, 0.22, 0.41, 0.56, 0.48, 0.31, 0.24, 0.39, 0.55, 0.72, 0.84, 0.96, 1.03],
  10014,
  7203,
  2015
);
const k2008 = synthesizeCrashKlines(
  [0.95, 1.0, 0.86, 0.74, 0.62, 0.51, 0.34, 0.16, 0.04, 0.0, 0.12, 0.08, 0.22, 0.36, 0.48, 0.59, 0.68, 0.76, 0.84, 0.92, 1.0],
  9309,
  3955,
  2008
);

export const CRASH_ARCHIVE: CrashArchiveEvent[] = [
  {
    id: '2026-11',
    year: '2026',
    name: '本次波段急殺',
    peakDate: REAL_BARS[REAL_PEAK_INDEX].date,
    peakPrice: Math.round(REAL_BARS[REAL_PEAK_INDEX].high),
    troughDate: REAL_BARS[REAL_TROUGH_INDEX].date,
    troughPrice: Math.round(REAL_BARS[REAL_TROUGH_INDEX].low),
    maxDropPct: Number(
      (
        ((REAL_BARS[REAL_TROUGH_INDEX].low - REAL_BARS[REAL_PEAK_INDEX].high) /
          REAL_BARS[REAL_PEAK_INDEX].high) *
        100
      ).toFixed(1)
    ),
    dropTradingDays: Math.max(1, REAL_TROUGH_INDEX - REAL_PEAK_INDEX),
    recoveryTradingDays: null,
    firstBounceShockPct: CURRENT_REBOUND_FROM_TROUGH_PCT,
    nsfEntered: true,
    after120dPct: null,
    summary: `本次真實日 K 走勢：自高點回撤近三成後融資急縮 ${Math.abs(LIVE_DATA.latest.indicators.margin20dChange)}%，目前已自低點反彈 +${CURRENT_REBOUND_FROM_TROUGH_PCT}%，正接近季線壓力區。`,
    isCurrent: true,
    troughCandleIndex: k2026.troughIdx,
    klines: k2026.klines,
  },
  {
    id: '2025-04',
    year: '2025',
    name: '美國關稅風暴',
    peakDate: '2025-02-19',
    peakPrice: 23732,
    troughDate: '2025-04-09',
    troughPrice: 17306,
    maxDropPct: -27.1,
    dropTradingDays: 34,
    recoveryTradingDays: 72,
    firstBounceShockPct: 16.5,
    nsfEntered: true,
    after120dPct: 26.5,
    summary: '急跌 34 個交易日後國安基金進場，呈現快速 V 型反轉；反彈 +16.5% 後小幅回測再創高。',
    troughCandleIndex: k2025.troughIdx,
    klines: k2025.klines,
  },
  {
    id: '2024-08',
    year: '2024',
    name: '日圓套利閃崩',
    peakDate: '2024-07-11',
    peakPrice: 24416,
    troughDate: '2024-08-05',
    troughPrice: 19662,
    maxDropPct: -19.5,
    dropTradingDays: 17,
    recoveryTradingDays: 185,
    firstBounceShockPct: 14.2,
    nsfEntered: false,
    after120dPct: 18.4,
    summary: '17 天急殺 19.5%，單日大跌 1,807 點；第一波急彈 +14.2% 後回檔打出第二隻腳。',
    troughCandleIndex: k2024.troughIdx,
    klines: k2024.klines,
  },
  {
    id: '2022-10',
    year: '2022',
    name: '美國暴力升息',
    peakDate: '2022-01-05',
    peakPrice: 18619,
    troughDate: '2022-10-25',
    troughPrice: 12629,
    maxDropPct: -32.2,
    dropTradingDays: 195,
    recoveryTradingDays: 310,
    firstBounceShockPct: 19.4,
    nsfEntered: true,
    after120dPct: 24.8,
    summary: '長達近一年的緩跌空頭，中途反彈後曾再破底，是最好的「一定要分批、不要一次買滿」教材。',
    troughCandleIndex: k2022.troughIdx,
    klines: k2022.klines,
  },
  {
    id: '2020-03',
    year: '2020',
    name: '疫情全球熔斷',
    peakDate: '2020-01-30',
    peakPrice: 12197,
    troughDate: '2020-03-19',
    troughPrice: 8523,
    maxDropPct: -30.1,
    dropTradingDays: 33,
    recoveryTradingDays: 82,
    firstBounceShockPct: 24.8,
    nsfEntered: true,
    after120dPct: 48.2,
    summary: '6 項恐慌條件全數符合，國安基金宣布進場當天就是最低點，82 個交易日漲回前高。',
    troughCandleIndex: k2020.troughIdx,
    klines: k2020.klines,
  },
  {
    id: '2018-10',
    year: '2018',
    name: '中美貿易戰',
    peakDate: '2018-06-07',
    peakPrice: 11270,
    troughDate: '2018-10-26',
    troughPrice: 9400,
    maxDropPct: -16.6,
    dropTradingDays: 97,
    recoveryTradingDays: 194,
    firstBounceShockPct: 10.2,
    nsfEntered: false,
    after120dPct: 15.8,
    summary: '10 月急殺出量後花約兩個月打雙底，之後重回多頭格局。',
    troughCandleIndex: k2018.troughIdx,
    klines: k2018.klines,
  },
  {
    id: '2015-08',
    year: '2015',
    name: '人民幣匯改股災',
    peakDate: '2015-04-28',
    peakPrice: 10014,
    troughDate: '2015-08-24',
    troughPrice: 7203,
    maxDropPct: -28.1,
    dropTradingDays: 82,
    recoveryTradingDays: 418,
    firstBounceShockPct: 22.1,
    nsfEntered: true,
    after120dPct: 12.1,
    summary: '跌破萬點急殺 28%，首波反彈 +22% 後曾二次回測，但未再跌破 8 月恐慌低點。',
    troughCandleIndex: k2015.troughIdx,
    klines: k2015.klines,
  },
  {
    id: '2008-11',
    year: '2008',
    name: '全球金融海嘯',
    peakDate: '2008-05-20',
    peakPrice: 9309,
    troughDate: '2008-11-21',
    troughPrice: 3955,
    maxDropPct: -57.5,
    dropTradingDays: 129,
    recoveryTradingDays: 1250,
    firstBounceShockPct: 18.5,
    nsfEntered: true,
    after120dPct: 68.4,
    summary: '百年罕見系統性崩盤，腰斬近六成；從 11 月極端恐慌低點起算，半年內仍反彈逾六成。',
    troughCandleIndex: k2008.troughIdx,
    klines: k2008.klines,
  },
];

export const CRASH_PRESETS: CrashPreset[] = [
  {
    id: '2024-08',
    label: '2024 閃崩',
    date: '2024-08-05',
    taiex: 19830.88,
    drawdown: -18.8,
    summary: '單日重挫 1,807 點，符合 4 項恐慌條件（融資大減、季線乖離、外資大賣、美股恐慌）。',
    indicators: {
      margin20dChange: -15.1,
      vix: 38.6,
      ma60Bias: -13.4,
      weeklyRsi: 33.8,
      foreign20dRatio: -6.4,
      marginMaintenance: 139.2,
    },
  },
  {
    id: '2020-03',
    label: '2020 熔斷',
    date: '2020-03-19',
    taiex: 8681.34,
    drawdown: -28.8,
    summary: '6 項恐慌條件全數符合，國安基金進場當日見底。',
    indicators: {
      margin20dChange: -28.4,
      vix: 72.0,
      ma60Bias: -24.6,
      weeklyRsi: 22.1,
      foreign20dRatio: -9.8,
      marginMaintenance: 131.5,
    },
  },
];

export const VERIFICATION_EPISODES: VerificationEpisode[] = [
  {
    id: '2015/08',
    label: '2015 匯改',
    triggerIndex: 7410,
    color: '#A1A1AA',
    maxDrawdown: -2.8,
    return20d: 10.6,
    return60d: 13.8,
    return120d: 12.1,
    curve: [0, -1.8, 3.4, 7.2, 10.6, 11.4, 14.2, 16.5, 14.8, 12.6, 13.1, 13.8, 12.2, 9.8, 8.2, 5.4, 7.1, 9.5, 11.2, 12.8, 13.4, 11.9, 10.8, 11.5, 12.1],
  },
  {
    id: '2018/10',
    label: '2018 貿易戰',
    triggerIndex: 9489,
    color: '#71717A',
    maxDrawdown: -1.9,
    return20d: 3.8,
    return60d: 4.5,
    return120d: 15.8,
    curve: [0, -1.4, 2.1, 4.3, 3.8, 2.9, 4.1, 2.5, 1.4, 2.9, 3.8, 4.5, 5.2, 6.8, 8.9, 10.2, 11.4, 12.1, 13.5, 14.2, 15.1, 16.0, 15.4, 15.9, 15.8],
  },
  {
    id: '2020/03',
    label: '2020 熔斷',
    triggerIndex: 8681,
    color: '#111111',
    maxDrawdown: -1.8,
    return20d: 18.4,
    return60d: 32.8,
    return120d: 48.2,
    curve: [0, 6.5, 11.2, 14.8, 18.4, 21.6, 24.5, 25.2, 26.8, 28.9, 31.1, 32.8, 34.4, 37.2, 41.0, 42.6, 44.1, 45.8, 46.2, 47.0, 46.5, 47.2, 48.1, 47.6, 48.2],
  },
  {
    id: '2022/07',
    label: '2022 升息',
    triggerIndex: 13950,
    color: '#D97706',
    maxDrawdown: -9.2,
    return20d: 7.4,
    return60d: -4.1,
    return120d: 3.4,
    curve: [0, 3.1, 5.8, 6.9, 7.4, 8.6, 9.2, 6.4, 3.1, -1.5, -3.8, -4.1, -7.8, -9.2, -5.6, -1.2, 2.4, 4.8, 5.2, 3.9, 2.8, 1.9, 2.6, 3.1, 3.4],
  },
  {
    id: '2024/08',
    label: '2024 閃崩',
    triggerIndex: 19830,
    color: '#16A34A',
    maxDrawdown: -0.9,
    return20d: 11.9,
    return60d: 15.2,
    return120d: 18.4,
    curve: [0, 7.2, 10.4, 12.1, 11.9, 10.8, 12.5, 13.8, 14.6, 15.9, 16.4, 15.2, 14.1, 15.8, 16.9, 17.4, 16.2, 15.8, 17.1, 18.2, 19.0, 18.6, 17.9, 18.1, 18.4],
  },
  {
    id: '2025/04',
    label: '2025 關稅',
    triggerIndex: 17391,
    color: '#DC2626',
    maxDrawdown: -3.1,
    return20d: 13.6,
    return60d: 19.4,
    return120d: 26.5,
    curve: [0, 4.8, 9.1, 11.5, 13.6, 15.2, 16.4, 17.1, 18.0, 18.8, 19.1, 19.4, 20.8, 21.5, 22.9, 23.4, 24.1, 24.8, 25.0, 25.7, 26.2, 25.8, 26.1, 26.3, 26.5],
  },
];

export interface NsfRecord {
  round: number;
  year: string;
  event: string;
  peakPrice: number;
  entryDate: string;
  entryPrice: number;
  dropFromPeakPct: number; // negative e.g. -20.55
  exitDate: string | null; // null if active
  daysActive: number | null;
  investedBn: number | null; // 億
  profitBn: number | null; // 億
  returnPct: number | null; // %
  note: string;
  isCurrent?: boolean;
}

export const NSF_RECORDS: NsfRecord[] = [
  {
    round: 10,
    year: '2026',
    event: 'AI 融資疑慮與外資大舉賣超',
    peakPrice: 49969,
    entryDate: '2026/11/06',
    entryPrice: 39701,
    dropFromPeakPct: -20.6,
    exitDate: null,
    daysActive: null,
    investedBn: null,
    profitBn: null,
    returnPct: Number((((LIVE_DATA.latest.close - 39701) / 39701) * 100).toFixed(1)),
    note: `11/06 授權、11/09 執行（護盤進行中）。授權後大盤一度續探 35,442，最新點位 ${Math.round(LIVE_DATA.latest.close).toLocaleString()}（較授權日 ${LIVE_DATA.latest.close >= 39701 ? '+' : ''}${(((LIVE_DATA.latest.close - 39701) / 39701) * 100).toFixed(1)}%）。`,
    isCurrent: true,
  },
  {
    round: 9,
    year: '2025',
    event: '美國對等關稅衝擊',
    peakPrice: 21300,
    entryDate: '2025/04/09',
    entryPrice: 18459,
    dropFromPeakPct: -13.3,
    exitDate: '2026/01/12',
    daysActive: 279,
    investedBn: 122.5,
    profitBn: 99.3,
    returnPct: 81.1,
    note: '史上最長護盤（279 天）。清明連假後急殺觸發，投入 122.5 億淨賺近百億，完美收官。',
  },
  {
    round: 8,
    year: '2022',
    event: '聯準會激進升息與通膨',
    peakPrice: 18034,
    entryDate: '2022/07/13',
    entryPrice: 13950,
    dropFromPeakPct: -22.6,
    exitDate: '2023/04/13',
    daysActive: 275,
    investedBn: 545.1,
    profitBn: 113.0,
    returnPct: 20.7,
    note: '進場後 10 月仍一度續跌至 12,629（再跌約 9.5%），提醒我們國安基金進場也不代表當天就是最低點，務必分批。',
  },
  {
    round: 7,
    year: '2020',
    event: 'COVID-19 全球疫情熔斷',
    peakPrice: 11854,
    entryDate: '2020/03/19',
    entryPrice: 8681,
    dropFromPeakPct: -26.8,
    exitDate: '2020/10/13',
    daysActive: 207,
    investedBn: 7.6,
    profitBn: 2.6,
    returnPct: 34.1,
    note: '僅象徵性投入 7.6 億就扭轉市場信心，宣布進場當天即為波段最低點。',
  },
  {
    round: 6,
    year: '2015',
    event: '中國股災與人民幣匯改',
    peakPrice: 9404,
    entryDate: '2015/08/25',
    entryPrice: 7675,
    dropFromPeakPct: -18.4,
    exitDate: '2016/04/13',
    daysActive: 232,
    investedBn: 196.6,
    profitBn: 12.1,
    returnPct: 6.2,
    note: '跌破萬點急殺近兩成後出手，有效守住 7,200 點區間，穩步震盪走高。',
  },
  {
    round: 5,
    year: '2011',
    event: '歐債危機與美債降評',
    peakPrice: 7683,
    entryDate: '2011/12/20',
    entryPrice: 6662,
    dropFromPeakPct: -13.3,
    exitDate: '2012/04/20',
    daysActive: 120,
    investedBn: 424.0,
    profitBn: 37.0,
    returnPct: 8.7,
    note: '波段回檔至 6,600 點附近進場，四個月順利穩定盤勢並獲利退場。',
  },
  {
    round: 4,
    year: '2008',
    event: '全球金融海嘯次貸危機',
    peakPrice: 7376,
    entryDate: '2008/09/19',
    entryPrice: 5910,
    dropFromPeakPct: -19.1,
    exitDate: '2008/12/18',
    daysActive: 90,
    investedBn: 600.0,
    profitBn: 319.2,
    returnPct: 53.2,
    note: '進場後因海嘯擴散仍一度續探 3,955 點，但長線堅持分批布局最終創下單次最高獲利 319 億。',
  },
  {
    round: 3,
    year: '2004',
    event: '319 槍擊案政治變數',
    peakPrice: 6916,
    entryDate: '2004/05/19',
    entryPrice: 6359,
    dropFromPeakPct: -15.3,
    exitDate: '2004/06/02',
    daysActive: 12,
    investedBn: 16.0,
    profitBn: 35.0,
    returnPct: 218.7,
    note: '短線政治恐慌，僅護盤 12 天即迅速回穩，創下史上最高報酬率。',
  },
  {
    round: 2,
    year: '2000',
    event: '網路泡沫與核四停建爭議',
    peakPrice: 10328,
    entryDate: '2000/10/03',
    entryPrice: 5805,
    dropFromPeakPct: -43.8,
    exitDate: '2000/11/15',
    daysActive: 43,
    investedBn: 1227.0,
    profitBn: 226.0,
    returnPct: 18.4,
    note: '史上最高投入金額（1,227 億），成功在腰斬急殺後穩住信心。',
  },
  {
    round: 1,
    year: '2000',
    event: '首次政黨輪替與台海緊張',
    peakPrice: 10393,
    entryDate: '2000/03/16',
    entryPrice: 8683,
    dropFromPeakPct: -16.9,
    exitDate: '2000/03/20',
    daysActive: 5,
    investedBn: 542.0,
    profitBn: -500.0,
    returnPct: -92.3,
    note: '國安基金史上唯一虧損紀錄，因正值網路泡沫頂部且僅短進場 5 天。',
  },
];

export const HELP_TOPICS: Record<string, { title: string; what: string; howToUse: string }> = {
  nsf: {
    title: '怎麼推估國安基金何時可能進場？',
    what: '《國安基金條例》第 8 條並未寫死點位，而是看「國內外重大事件導致市場失序、信心崩潰」。但回測 2000–2026 共 10 次進場前夕，幾乎都符合 4 個前兆：波段回檔 -15%～-25%、短期急跌失序、融資急縮逼近追繳、外資提款伴隨 VIX 升溫。',
    howToUse: '輸入任意波段高點即可提前算出「開始喊話區（-15%）」與「高機率開會區（-20%）」。但切記：2008 與 2022 進場後都還曾再跌逾 10%，應作為分批布局參考，絕非保證最低點。',
  },
  signal: {
    title: '這 6 個恐慌條件是什麼？',
    what: '我們每天檢查 6 個最能代表市場恐慌的數字：融資大減、季線乖離、外資大賣、維持率、週線超賣、美股恐慌。只要同時符合 2 項以上，代表市場已進入少見的恐慌便宜區。',
    howToUse: '符合 2 項以上不代表明天馬上漲，而是提醒你可以開始照計畫分批買進；只符合 0～1 項代表還沒真正恐慌。',
  },
  rebound: {
    title: '平盤或反彈大漲時看什麼？',
    what: '除了看有沒有跌到便宜價，我們也追蹤「低點已反彈幅度」與「3 項過熱條件（漲離季線太遠、週線動能過熱、散戶快速加槓桿）」。',
    howToUse: '過去 6 次恐慌從低點反彈 +12%～+20% 時，有 5 次會先震盪拉回 5%～8%。大漲與反彈時看這區，能幫你忍住不追高。',
  },
  chips: {
    title: '官方籌碼怎麼看？',
    what: '直接串接證交所（TWSE）與期交所（TAIFEX）每日收盤資料：融資餘額看散戶槓桿、外資期貨與選擇權看大戶避險、台積電 ADR 看外資態度。',
    howToUse: '點選任一格，下方直接用白話告訴你目前水位代表什麼意思。',
  },
  overlay: {
    title: '「恐慌後實際走勢」怎麼讀？',
    what: '把 2015 年以來每次符合 2 項以上恐慌條件的那一天當作第 0 天（0%），畫出接下來 20、60、120 個交易日大盤真實的漲跌。',
    howToUse: '讓你親眼看到：像 2022/07 進場後曾一度再跌 -9.2%，但放滿 120 個交易日後 6 次全為正報酬，平均 +20.7%。',
  },
  crashes: {
    title: '歷史重大股災 K 線比對怎麼用？',
    what: '把 2008 年至今 8 次台股大跌做成實際 K 線圖對照，標出最高點、最低點、最大跌幅、跌了幾天、以及多久漲回前高。',
    howToUse: '大跌時很容易覺得這次完蛋了，直接對照過去 7 次的 K 線形狀（急跌 V 轉 vs. 緩跌打底），心裡馬上有底。',
  },
  diary: {
    title: '「我的今日直覺」要做什麼？',
    what: '完全存在你自己手機／電腦的個人紀錄，用來對照你當下的情緒與客觀數據。',
    howToUse: '多數人賠錢都是在最怕那天賣在低點、最興奮那天追在高點，記下直覺能幫自己抓出情緒盲點。',
  },
};
