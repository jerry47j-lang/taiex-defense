import React, { useMemo, useRef, useState } from 'react';
import {
  CRASH_PRESETS,
  CrashPreset,
  CURRENT_REBOUND_FROM_TROUGH_PCT,
  evaluateConditions,
  getSessionDisplay,
  LIVE_DATA,
  RealDailyBar,
  REAL_TROUGH_INDEX,
} from '../data/realMarket';
import { ArrowRight, Check, ChevronDown, HelpCircle, RotateCcw, X } from 'lucide-react';

interface HeroMarketViewProps {
  bars: RealDailyBar[];
  selectedIndex: number;
  onSelectIndex: (i: number) => void;
  activePreset: CrashPreset | null;
  onSelectPreset: (p: CrashPreset | null) => void;
  personalMemo: { triggerCount: number; symbol: string; note: string } | null;
  onOpenPlan: () => void;
  onOpenCrashes: () => void;
  onOpenNsf: () => void;
  onOpenHelp: (topic: string) => void;
  wideMode: boolean;
}

const MOOD_STORAGE_KEY = 'taiex_my_diary_v4';

export const HeroMarketView: React.FC<HeroMarketViewProps> = ({
  bars,
  selectedIndex,
  onSelectIndex,
  activePreset,
  onSelectPreset,
  personalMemo,
  onOpenPlan,
  onOpenCrashes,
  onOpenNsf,
  onOpenHelp,
  wideMode,
}) => {
  const [chartMode, setChartMode] = useState<'line' | 'candle'>('line');
  // Inline selected panic chip (stays right in place so Cause & Effect never break!)
  const [activeChipId, setActiveChipId] = useState<string | null>(null);
  const [expandedOverheat, setExpandedOverheat] = useState<string | null>(null);

  const [myMood, setMyMood] = useState<'calm' | 'fomo' | 'fear' | null>(() => {
    try {
      const saved = localStorage.getItem(MOOD_STORAGE_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      if (parsed.date === bars[bars.length - 1]?.date) return parsed.mood;
      return null;
    } catch {
      return null;
    }
  });

  const svgRef = useRef<SVGSVGElement | null>(null);
  const sessionView = useMemo(() => getSessionDisplay(), []);

  const latestIdx = bars.length - 1;
  const bar = bars[selectedIndex] ?? bars[latestIdx];
  const prevBar = bars[Math.max(0, selectedIndex - 1)] ?? bar;

  const isHistorical = activePreset !== null || selectedIndex !== latestIdx;
  const displayDate = activePreset ? activePreset.date : bar.date;
  const displayPrice = activePreset ? activePreset.taiex : bar.close;
  const displayChange = activePreset ? 0 : Number((bar.close - prevBar.close).toFixed(2));
  const displayPct = activePreset
    ? activePreset.drawdown
    : Number((((bar.close - prevBar.close) / prevBar.close) * 100).toFixed(2));

  const reboundPct =
    activePreset !== null
      ? 0
      : selectedIndex > REAL_TROUGH_INDEX
      ? Number(
          (((bar.close - bars[REAL_TROUGH_INDEX].low) / bars[REAL_TROUGH_INDEX].low) * 100).toFixed(1)
        )
      : 0;

  const evalRes = useMemo(
    () =>
      evaluateConditions(
        activePreset ? activePreset.indicators : bar.indicators,
        activePreset ? 0 : reboundPct,
        bars[REAL_TROUGH_INDEX]?.label ?? '近期'
      ),
    [activePreset, bar, reboundPct, bars]
  );

  const selectedChip = evalRes.panicItems.find((i) => i.id === activeChipId) ?? null;

  // Chart geometry
  const W = 520;
  const H = 172;
  const padT = 12;
  const padB = 22;
  const padL = 2;
  const padR = 2;
  const cW = W - padL - padR;
  const cH = H - padT - padB;

  const { minP, maxP } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const b of bars) {
      if (b.low < min) min = b.low;
      if (b.high > max) max = b.high;
      if (b.ma60 < min) min = b.ma60;
      if (b.ma60 > max) max = b.ma60;
    }
    const pad = (max - min) * 0.08;
    return { minP: min - pad, maxP: max + pad };
  }, [bars]);

  const xOf = (i: number) => padL + (i / Math.max(1, bars.length - 1)) * cW;
  const yOf = (p: number) => padT + ((maxP - p) / Math.max(1, maxP - minP)) * cH;

  const linePath = useMemo(
    () =>
      bars
        .map((b, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(b.close).toFixed(1)}`)
        .join(' '),
    [bars, minP, maxP]
  );

  const ma60Path = useMemo(
    () =>
      bars
        .map((b, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(b.ma60).toFixed(1)}`)
        .join(' '),
    [bars, minP, maxP]
  );

  const scrubAt = (clientX: number) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const ratio = Math.max(0, Math.min(1, (relX - padL) / cW));
    const idx = Math.round(ratio * (bars.length - 1));
    onSelectPreset(null);
    onSelectIndex(idx);
  };

  const handleSaveMood = (m: 'calm' | 'fomo' | 'fear') => {
    setMyMood(m);
    localStorage.setItem(
      MOOD_STORAGE_KEY,
      JSON.stringify({ date: bars[latestIdx]?.date, mood: m })
    );
  };

  const showMemo =
    personalMemo && evalRes.panicMetCount >= personalMemo.triggerCount && personalMemo.note.trim();

  const activePresetKey = activePreset
    ? activePreset.id
    : selectedIndex === REAL_TROUGH_INDEX
    ? 'trough'
    : !isHistorical
    ? 'latest'
    : 'scrub';

  const statusDotColor =
    evalRes.phase === 'panic_oversold'
      ? 'bg-[#D94E34]'
      : evalRes.phase === 'overheat' || evalRes.phase === 'rebound_caution'
      ? 'bg-[#D97706]'
      : 'bg-[#18181B] dark:bg-white';

  return (
    <div className={wideMode ? 'grid grid-cols-12 gap-6 items-start' : 'space-y-5'}>
      {/* LEFT / PRIMARY COLUMN */}
      <div className={wideMode ? 'col-span-7 space-y-5' : 'space-y-5'}>
        {/* Main Hero Card */}
        <section className="rounded-[26px] minimal-card p-5 sm:p-6 space-y-5">
          {/* Top Metadata */}
          <div className="flex items-center justify-between gap-2 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
            <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
              <span className="font-semibold text-[#18181B] dark:text-white">
                {activePreset ? `歷史情境 · ${activePreset.label}` : '臺灣加權指數'}
              </span>
              <span>·</span>
              <span className="font-num">{displayDate}</span>
              {!isHistorical && sessionView.label && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                    sessionView.tone === 'stale'
                      ? 'bg-[#FDF0EC] dark:bg-[#3A2420] text-[#B23A24] dark:text-[#F2A493] border-[#D94E34]/25'
                      : 'bg-[#F5F4F0] dark:bg-[#272A33] text-[#52525B] dark:text-[#D4D6DC] border-black/[0.06] dark:border-white/[0.1]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      sessionView.tone === 'live'
                        ? 'bg-[#D97706]'
                        : sessionView.tone === 'settled'
                        ? 'bg-[#16A34A]'
                        : sessionView.tone === 'stale'
                        ? 'bg-[#D94E34]'
                        : 'bg-[#71717A]'
                    }`}
                  />
                  {sessionView.label}
                </span>
              )}
            </div>

            {isHistorical && (
              <button
                onClick={() => {
                  onSelectPreset(null);
                  onSelectIndex(latestIdx);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F4F5] dark:bg-[#272A33] text-[11px] font-semibold text-[#18181B] dark:text-white cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                回今日
              </button>
            )}
          </div>

          {!isHistorical && sessionView.staleNote && (
            <p className="-mt-2 text-[11.5px] leading-relaxed text-[#B23A24] dark:text-[#F2A493]">
              {sessionView.staleNote}
            </p>
          )}

          {/* Massive Anchor Index */}
          <div className="flex items-baseline flex-wrap gap-x-3 gap-y-1">
            <span className="font-num text-[38px] sm:text-[44px] font-bold tracking-tight leading-none text-[#18181B] dark:text-white">
              {displayPrice.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span
              className={`font-num text-[14px] font-semibold ${
                activePreset
                  ? 'text-[#16A34A]'
                  : displayChange >= 0
                  ? 'text-[#DC2626]'
                  : 'text-[#16A34A]'
              }`}
            >
              {activePreset
                ? `自高點回檔 ${displayPct}%`
                : `${displayChange >= 0 ? '+' : ''}${displayChange.toFixed(2)} (${
                    displayPct >= 0 ? '+' : ''
                  }${displayPct.toFixed(2)}%)`}
            </span>
          </div>

          {/* Elevated Status & Live 6-Check Box (Crisp High-Contrast Badge + Inline Expandable Detail!) */}
          <div className="rounded-2xl bg-[#F5F4F0] dark:bg-[#1F222A] border border-black/[0.06] dark:border-white/[0.12] p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1.5">
                {/* High-Contrast Pill: Crisp White/Dark surface + colored dot + crisp high-contrast ink */}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-bold bg-white dark:bg-[#2B303B] text-[#18181B] dark:text-white border border-black/[0.08] dark:border-white/[0.14] shadow-2xs">
                  <span className={`w-2 h-2 rounded-full ${statusDotColor}`} />
                  {evalRes.shortTag}
                </span>

                <h2 className="text-[16px] font-bold text-[#18181B] dark:text-white leading-snug">
                  {isHistorical ? evalRes.plainTitle.replace(/^今日/, '當日') : evalRes.plainTitle}
                </h2>
              </div>

              <button
                onClick={() => onOpenHelp('signal')}
                aria-label="什麼是 6 項恐慌指標"
                className="p-1 text-[#71717A] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white cursor-pointer shrink-0"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[12.5px] leading-relaxed text-[#52525B] dark:text-[#C4C7D0]">
              {activePreset ? activePreset.summary : evalRes.plainSubtitle}
            </p>

            {/* Live 6-Check Chips (2-col grid so mobile NEVER truncates text!) */}
            <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.1] space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                <span className="leading-snug">
                  6 項恐慌指標狀態（滿 2 項為區間低點）
                </span>
                <span className="font-num font-bold text-[#18181B] dark:text-white whitespace-nowrap shrink-0">
                  已符合 {evalRes.panicMetCount} / 6
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {evalRes.panicItems.map((it) => {
                  const isSelected = activeChipId === it.id;
                  return (
                    <button
                      key={it.id}
                      onClick={() => setActiveChipId(isSelected ? null : it.id)}
                      className={`flex items-center justify-between gap-1.5 px-3 py-2.5 rounded-xl text-[12px] font-semibold transition-all cursor-pointer ${
                        it.met
                          ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#18181B]'
                          : 'bg-white dark:bg-[#2A2E38] text-[#3F3F46] dark:text-[#E4E6EC] border border-black/[0.06] dark:border-white/[0.1]'
                      } ${
                        isSelected
                          ? 'ring-2 ring-[#18181B] dark:ring-white ring-offset-1 ring-offset-[#F5F4F0] dark:ring-offset-[#1F222A]'
                          : ''
                      }`}
                    >
                      <span className="whitespace-nowrap">{it.shortName}</span>
                      {it.met ? (
                        <span className="inline-flex items-center gap-1 font-num text-[11px] shrink-0">
                          <span className="opacity-85">
                            {it.value}
                            {it.unit}
                          </span>
                          <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.8} />
                        </span>
                      ) : (
                        <span className="font-num text-[11.5px] opacity-65 shrink-0">
                          {it.value}
                          {it.unit}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Instant Inline Detail Panel right below the 6 chips — ZERO jumping away! */}
              {selectedChip && (
                <div className="rounded-xl bg-white dark:bg-[#14171D] border border-black/[0.08] dark:border-white/[0.14] p-3.5 space-y-2 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-bold text-[#18181B] dark:text-white">
                        {selectedChip.name}
                      </span>
                      <span
                        className={`font-num text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                          selectedChip.met
                            ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#18181B]'
                            : 'bg-[#F4F4F5] dark:bg-[#2A2E38] text-[#52525B] dark:text-[#C4C7D0]'
                        }`}
                      >
                        {selectedChip.gapText}
                      </span>
                    </div>
                    <button
                      onClick={() => setActiveChipId(null)}
                      aria-label="關閉指標明細"
                      className="p-1 rounded-full text-[#8E8E93] hover:text-[#18181B] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Numeric value vs threshold bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11.5px] font-num">
                      <span className="font-bold text-[#18181B] dark:text-white">
                        目前：{selectedChip.value}
                        {selectedChip.unit}
                      </span>
                      <span className="text-[#71717A] dark:text-[#A1A1AA]">
                        達標門檻 {selectedChip.operator} {selectedChip.threshold}
                        {selectedChip.unit}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.1] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          selectedChip.met
                            ? 'bg-[#D94E34]'
                            : 'bg-[#18181B]/45 dark:bg-white/45'
                        }`}
                        style={{ width: `${Math.max(5, selectedChip.progress)}%` }}
                      />
                    </div>
                  </div>

                  <p className="text-[12px] text-[#52525B] dark:text-[#C4C7D0] leading-relaxed">
                    {selectedChip.note}
                  </p>
                </div>
              )}

              {!isHistorical &&
                LIVE_DATA.session?.chipsDate &&
                LIVE_DATA.session.chipsDate !== LIVE_DATA.latest.date && (
                  <p className="text-[10.5px] text-[#71717A] dark:text-[#9CA3AF] pt-0.5 leading-relaxed">
                    大盤與乖離為 {LIVE_DATA.latest.date.slice(5)} 即時試算；融資與外資為{' '}
                    {LIVE_DATA.session.chipsDate.slice(5)} 盤後定案（今日 16:45、21:35 依序更新）。
                  </p>
                )}
            </div>
          </div>

          {/* Clean Chart with NSF Band */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              <div className="flex items-center gap-3">
                <span>收盤走勢（可左右拖曳）</span>
                <span className="hidden xs:inline font-num">
                  季線 {Math.round(bar.ma60).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center gap-0.5 bg-[#F4F4F5] dark:bg-[#242730] p-0.5 rounded-lg">
                {(['line', 'candle'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setChartMode(m)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      chartMode === m
                        ? 'bg-white dark:bg-[#16181D] text-[#18181B] dark:text-white shadow-xs'
                        : 'text-[#71717A] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {m === 'line' ? '曲線' : 'K線'}
                  </button>
                ))}
              </div>
            </div>

            <div className={`touch-none select-none ${activePreset ? 'opacity-30' : ''}`}>
              <svg
                ref={svgRef}
                viewBox={`0 0 ${W} ${H}`}
                className="w-full h-[165px] sm:h-[180px] cursor-crosshair overflow-visible"
                onMouseDown={(e) => scrubAt(e.clientX)}
                onMouseMove={(e) => {
                  if (e.buttons === 1) scrubAt(e.clientX);
                }}
                onTouchStart={(e) => {
                  if (e.touches[0]) scrubAt(e.touches[0].clientX);
                }}
                onTouchMove={(e) => {
                  if (e.touches[0]) scrubAt(e.touches[0].clientX);
                }}
              >
                <defs>
                  <linearGradient id="warmWash" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.1" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* National Stabilization Fund 10th Intervention Active Shading */}
                {(() => {
                  const nsfIdx = bars.findIndex((b) => b.date >= '2026-11-06');
                  if (nsfIdx === -1) return null;
                  return (
                    <g>
                      <rect
                        x={xOf(nsfIdx)}
                        y={padT}
                        width={Math.max(4, xOf(bars.length - 1) - xOf(nsfIdx))}
                        height={cH}
                        fill="#D97706"
                        opacity="0.08"
                        rx="4"
                      />
                      <text
                        x={xOf(nsfIdx) + 4}
                        y={padT + 10}
                        className="fill-[#B45309] dark:fill-amber-300 text-[9px] font-semibold"
                      >
                        國安基金護盤中
                      </text>
                    </g>
                  );
                })()}

                <path
                  d={ma60Path}
                  fill="none"
                  stroke="currentColor"
                  className="text-black/20 dark:text-white/25"
                  strokeWidth="1.15"
                  strokeDasharray="3 3"
                />

                {chartMode === 'line' ? (
                  <>
                    <path
                      d={`${linePath} L ${xOf(bars.length - 1).toFixed(1)} ${H - padB} L ${xOf(0).toFixed(1)} ${H - padB} Z`}
                      fill="url(#warmWash)"
                      className="text-[#18181B] dark:text-white"
                    />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="currentColor"
                      className="text-[#18181B] dark:text-white"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                ) : (
                  bars.map((b, i) => {
                    const x = xOf(i);
                    const up = b.close >= b.open;
                    const col = up ? '#DC2626' : '#16A34A';
                    const top = yOf(Math.max(b.open, b.close));
                    const bot = yOf(Math.min(b.open, b.close));
                    const bw = Math.max(2, (cW / bars.length) * 0.56);
                    return (
                      <g key={b.date}>
                        <line
                          x1={x}
                          x2={x}
                          y1={yOf(b.high)}
                          y2={yOf(b.low)}
                          stroke={col}
                          strokeWidth="1"
                        />
                        <rect
                          x={x - bw / 2}
                          y={top}
                          width={bw}
                          height={Math.max(1.2, bot - top)}
                          fill={col}
                          rx="0.5"
                        />
                      </g>
                    );
                  })
                )}

                {!activePreset && (
                  <g>
                    <line
                      x1={xOf(selectedIndex)}
                      x2={xOf(selectedIndex)}
                      y1={padT}
                      y2={H - padB}
                      stroke="currentColor"
                      className="text-black/25 dark:text-white/35"
                      strokeWidth="1"
                    />
                    <circle
                      cx={xOf(selectedIndex)}
                      cy={yOf(bar.close)}
                      r="4"
                      className="fill-[#18181B] dark:fill-white stroke-white dark:stroke-[#16181D]"
                      strokeWidth="2"
                    />
                  </g>
                )}

                {[0, 0.5, 1].map((t, k) => {
                  const idx = Math.round(t * (bars.length - 1));
                  return (
                    <text
                      key={k}
                      x={xOf(idx)}
                      y={H - 4}
                      textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}
                      className="fill-[#8E8E93] text-[10px] font-num"
                    >
                      {bars[idx]?.label}
                    </text>
                  );
                })}
              </svg>
            </div>

            {/* Steady Preset Switcher */}
            <div className="grid grid-cols-4 gap-1 bg-[#F4F4F5] dark:bg-[#22252E] p-1 rounded-xl">
              {[
                { id: 'latest', label: '今日收盤' },
                { id: 'trough', label: '11月低點' },
                { id: '2024-08', label: '2024 閃崩' },
                { id: '2020-03', label: '2020 熔斷' },
              ].map((p) => {
                const active = activePresetKey === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      if (p.id === 'latest') {
                        onSelectPreset(null);
                        onSelectIndex(latestIdx);
                      } else if (p.id === 'trough') {
                        onSelectPreset(null);
                        onSelectIndex(REAL_TROUGH_INDEX);
                      } else {
                        const found = CRASH_PRESETS.find((x) => x.id === p.id) ?? null;
                        onSelectPreset(found);
                      }
                    }}
                    className={`py-1.5 rounded-lg text-[11.5px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#18181B]'
                        : 'text-[#71717A] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Personal Memo Auto-Awakening */}
        {showMemo && (
          <button
            onClick={onOpenPlan}
            className="w-full text-left rounded-[22px] minimal-card border-[#18181B]/25 dark:border-white/25 px-5 py-4 space-y-1.5 cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#71717A] dark:text-[#A1A1AA]">
              <span>你寫給自己的大跌備忘（目前符合 {evalRes.panicMetCount} 項）</span>
              <span className="text-[#18181B] dark:text-white">查看計畫 →</span>
            </div>
            <p className="text-[13px] leading-relaxed text-[#18181B] dark:text-white">
              「{personalMemo.note}」
            </p>
          </button>
        )}

        {/* Dual Quick Gateways */}
        <div className={wideMode ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-2.5'}>
          <button
            onClick={onOpenNsf}
            className="rounded-[22px] minimal-card px-5 py-4 flex items-center justify-between gap-3 text-left hover:border-black/20 dark:hover:border-white/25 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#D97706] shrink-0" />
                <span className="text-[13.5px] font-bold text-[#18181B] dark:text-white">
                  國安基金何時會進場？（目前護盤中）
                </span>
              </div>
              <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA] mt-0.5">
                依 4 大開會前兆，直接算出進場點位區間與機率
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#71717A] shrink-0" />
          </button>

          <button
            onClick={onOpenCrashes}
            className="rounded-[22px] minimal-card px-5 py-4 flex items-center justify-between gap-3 text-left hover:border-black/20 dark:hover:border-white/25 transition-colors cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-[#18181B] dark:text-white">
                台股 8 次重大股災 K 線比對
              </div>
              <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA] mt-0.5">
                本次 -29.1%（已自低點反彈 +{CURRENT_REBOUND_FROM_TROUGH_PCT}%）
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#71717A] shrink-0" />
          </button>
        </div>
      </div>

      {/* RIGHT / SECONDARY COLUMN (Clean: Only Overheat Check + Intuition Diary, Zero Duplication!) */}
      <div className={wideMode ? 'col-span-5 space-y-5' : 'space-y-5'}>
        {/* Overheat / Don't-Chase-High 3-Check Card (Complements the Hero Panic 6-Check!) */}
        <section className="rounded-[24px] minimal-card overflow-hidden">
          <div className="px-5 pt-5 pb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h2 className="text-[14.5px] font-bold text-[#18181B] dark:text-white">
                大漲過熱檢查（3 項）
              </h2>
              <button
                onClick={() => onOpenHelp('rebound')}
                aria-label="過熱檢查說明"
                className="text-[#8E8E93] hover:text-[#18181B] dark:hover:text-white cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
            <span className="font-num text-xs font-semibold text-[#71717A] dark:text-[#A1A1AA]">
              {evalRes.overheatMetCount} / 3 偏熱
            </span>
          </div>

          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.08]">
            {evalRes.overheatItems.map((item) => {
              const isOpen = expandedOverheat === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setExpandedOverheat(isOpen ? null : item.id)}
                  className="px-5 py-3.5 hover:bg-black/[0.015] dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#18181B] dark:text-white">
                      {item.name}
                    </span>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-num text-[13px] font-semibold text-[#18181B] dark:text-white">
                        {item.value}
                        {item.unit}
                      </span>
                      <span className="font-num text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F4F4F5] dark:bg-[#272B35] text-[#52525B] dark:text-[#C4C7D0] whitespace-nowrap">
                        {item.gapText}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#8E8E93] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-2.5 pt-2.5 border-t border-black/[0.05] dark:border-white/[0.08] space-y-1 text-[12px]">
                      <p className="text-[#52525B] dark:text-[#C4C7D0] leading-relaxed">
                        {item.note}
                      </p>
                      <div className="text-[11px] text-[#8E8E93] font-num">
                        警戒門檻 {item.operator} {item.threshold}
                        {item.unit}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Honest Local Intuition Diary */}
        <section className="rounded-[24px] minimal-card p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h2 className="text-[14.5px] font-bold text-[#18181B] dark:text-white">
                我的今日直覺
              </h2>
              <button
                onClick={() => onOpenHelp('diary')}
                aria-label="直覺紀錄說明"
                className="text-[#8E8E93] hover:text-[#18181B] dark:hover:text-white cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
            <span className="text-[11px] text-[#8E8E93]">本機記錄</span>
          </div>

          <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA] leading-relaxed">
            記下此刻心情，對照今天客觀數據，抓出是不是情緒在影響判斷：
          </p>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'fear' as const, label: '怕再跌想賣' },
              { id: 'calm' as const, label: '保持平靜' },
              { id: 'fomo' as const, label: '怕踏空想追' },
            ].map((opt) => {
              const active = myMood === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => handleSaveMood(opt.id)}
                  className={`py-2.5 px-2 rounded-xl text-[12px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#18181B]'
                      : 'bg-[#F5F4F0] dark:bg-[#22252E] text-[#52525B] dark:text-[#C4C7D0] hover:text-[#18181B] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {myMood && (
            <div className="rounded-xl bg-[#F5F4F0] dark:bg-[#22252E] px-3.5 py-3 text-[12px] leading-relaxed text-[#3F3F46] dark:text-[#E4E4E7]">
              {myMood === 'fear' &&
                `你覺得怕，但大盤已從低點反彈 +${CURRENT_REBOUND_FROM_TROUGH_PCT}%、融資也已洗出 24.7%。此時因恐慌賣出容易賣在震盪低點，建議先看歷史 K 線對照。`}
              {myMood === 'fomo' &&
                `小心追高！過去 6 次反彈至 +12%～+20% 時有 5 次會先震盪拉回 5%～8%，等拉回或照計畫分批更穩。`}
              {myMood === 'calm' &&
                `很好！目前屬於「${evalRes.shortTag}」，維持紀律、不隨盤中紅綠起舞即可。`}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
