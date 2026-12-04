import React, { useEffect, useState } from 'react';
import {
  CRASH_ARCHIVE,
  CrashArchiveEvent,
  LIVE_DATA,
  NSF_RECORDS,
  VERIFICATION_EPISODES,
} from '../data/realMarket';
import { ChevronDown, HelpCircle } from 'lucide-react';

interface ChipsHistoryTabProps {
  onOpenHelp: (topic: string) => void;
  initialSubTab?: 'crashes' | 'nsf' | 'overlay' | 'chips';
}

// High-Legibility K-Line Chart with Concentric Circle Peak & Trough Anchors!
const CrashKlineSvg: React.FC<{
  event: CrashArchiveEvent;
  large?: boolean;
}> = ({ event, large = false }) => {
  const klines = event.klines;
  const W = large ? 480 : 120;
  const H = large ? 130 : 44;
  const padT = large ? 14 : 4;
  const padB = large ? 14 : 4;
  const padL = large ? 10 : 2;
  const padR = large ? 10 : 2;
  const cW = W - padL - padR;
  const cH = H - padT - padB;

  let minL = Infinity;
  let maxH = -Infinity;
  let peakIdx = 0;
  klines.forEach((k, idx) => {
    if (k.l < minL) minL = k.l;
    if (k.h > maxH) {
      maxH = k.h;
      peakIdx = idx;
    }
  });
  const span = Math.max(1, maxH - minL);
  const xOf = (i: number) => padL + ((i + 0.5) / klines.length) * cW;
  const yOf = (v: number) => padT + ((maxH - v) / span) * cH;
  const barW = Math.max(large ? 6.5 : 2.5, (cW / klines.length) * 0.62);

  const px = xOf(peakIdx);
  const py = yOf(klines[peakIdx].h);
  const troughK = klines[event.troughCandleIndex];
  const tx = xOf(event.troughCandleIndex);
  const ty = yOf(troughK.l);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={large ? 'w-full h-[130px] overflow-visible' : 'w-[114px] h-[44px] shrink-0'}
    >
      {large && (
        <>
          <line
            x1={padL}
            x2={W - padR}
            y1={py}
            y2={py}
            stroke="currentColor"
            className="text-black/10 dark:text-white/15"
            strokeDasharray="3 3"
          />
          <line
            x1={padL}
            x2={W - padR}
            y1={ty}
            y2={ty}
            stroke="currentColor"
            className="text-black/10 dark:text-white/15"
            strokeDasharray="3 3"
          />
        </>
      )}

      {klines.map((k, i) => {
        const x = xOf(i);
        const up = k.c >= k.o;
        const col = up ? '#DC2626' : '#16A34A';
        const top = yOf(Math.max(k.o, k.c));
        const bot = yOf(Math.min(k.o, k.c));
        return (
          <g key={i}>
            <line
              x1={x}
              x2={x}
              y1={yOf(k.h)}
              y2={yOf(k.l)}
              stroke={col}
              strokeWidth={large ? 1.4 : 0.9}
            />
            <rect
              x={x - barW / 2}
              y={top}
              width={barW}
              height={Math.max(1.2, bot - top)}
              fill={col}
              rx={large ? 1 : 0.4}
            />
          </g>
        );
      })}

      {/* Unmistakable Concentric Circle Rings marking Peak (Red Ring) & Trough (Green Ring) */}
      {large ? (
        <>
          <circle cx={px} cy={py} r="10" fill="#DC2626" opacity="0.14" />
          <circle
            cx={px}
            cy={py}
            r="5.5"
            fill="none"
            stroke="#DC2626"
            strokeWidth="2"
          />
          <circle cx={tx} cy={ty} r="10" fill="#16A34A" opacity="0.14" />
          <circle
            cx={tx}
            cy={ty}
            r="5.5"
            fill="none"
            stroke="#16A34A"
            strokeWidth="2"
          />
        </>
      ) : (
        <circle cx={tx} cy={ty} r="2.2" className="fill-[#18181B] dark:fill-white" />
      )}
    </svg>
  );
};

export const ChipsHistoryTab: React.FC<ChipsHistoryTabProps> = ({
  onOpenHelp,
  initialSubTab = 'crashes',
}) => {
  const [subTab, setSubTab] = useState<'crashes' | 'nsf' | 'overlay' | 'chips'>(initialSubTab);
  const [expandedCrash, setExpandedCrash] = useState<string>('2026-11');
  const [selectedNsfRound, setSelectedNsfRound] = useState<number>(10);
  const [showNsfHistory, setShowNsfHistory] = useState<boolean>(false);
  const [customPeak, setCustomPeak] = useState<number>(Math.round(LIVE_DATA.latest.recentHigh));
  const [horizon, setHorizon] = useState<20 | 60 | 120>(120);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [activeMetric, setActiveMetric] = useState<string>('margin');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const activeNsf =
    NSF_RECORDS.find((r) => r.round === selectedNsfRound) ?? NSF_RECORDS[0];

  const chips = LIVE_DATA.latest.chips;
  const ind = LIVE_DATA.latest.indicators;

  const metrics = [
    {
      id: 'margin',
      label: '上市融資餘額',
      value: `${chips.marginBalanceBn.toLocaleString()} 億`,
      sub: `單日 ${chips.marginDailyChangeBn >= 0 ? '+' : ''}${chips.marginDailyChangeBn} 億 · 20日 ${ind.margin20dChange}%`,
      note: '20 日融資餘額已大幅減少 24.7%，代表借錢買股的高槓桿籌碼洗掉一大段，賣壓相對乾淨。',
    },
    {
      id: 'futures',
      label: '外資台指期未平倉',
      value: `${(chips.foreignFuturesOI / 10000).toFixed(2)} 萬口`,
      sub: '期交所 TAIFEX 每日收盤',
      note: '外資期貨淨空單仍偏高，偏向現貨避險部位；若後續連三日回補空單，反彈會更穩。',
    },
    {
      id: 'pcr',
      label: '選擇權 Put / Call',
      value: `${chips.putCallRatio}%`,
      sub: '未平倉比（低於 85% 偏悲觀）',
      note: '目前位於 85% 以下偏悲觀水位，代表市場避險情緒重，歷史上常出現在震盪築底期。',
    },
    {
      id: 'tsmc',
      label: '台積電 ADR 溢價',
      value: `${chips.tsmcAdrPremium >= 0 ? '+' : ''}${chips.tsmcAdrPremium}%`,
      sub: `現股 ${chips.tsmcPrice.toLocaleString()} · 匯率 ${chips.usdTwd}`,
      note: '美股 ADR 仍維持正溢價，顯示海外資金沒有對台灣權值龍頭恐慌拋售。',
    },
  ];

  const selectedMetric = metrics.find((m) => m.id === activeMetric);

  // Overlay Chart math
  const ptsCount = horizon === 20 ? 5 : horizon === 60 ? 13 : 25;
  const W = 520;
  const H = 192;
  const padL = 36;
  const padR = 10;
  const padT = 14;
  const padB = 24;
  const cW = W - padL - padR;
  const cH = H - padT - padB;
  const minY = -12;
  const maxY = horizon === 20 ? 22 : horizon === 60 ? 36 : 52;
  const xOf = (i: number) => padL + (i / (ptsCount - 1)) * cW;
  const yOf = (v: number) => padT + ((maxY - v) / (maxY - minY)) * cH;

  return (
    <div className="space-y-5 pb-8">
      {/* Steady Clean 4-Way Sub-Tab Switch */}
      <div className="rounded-2xl minimal-card p-1 grid grid-cols-4 gap-1">
        {[
          { id: 'crashes' as const, label: '股災 K 線' },
          { id: 'nsf' as const, label: '國安基金' },
          { id: 'overlay' as const, label: '恐慌走勢' },
          { id: 'chips' as const, label: '官方籌碼' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`py-2 rounded-xl text-[11.5px] font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
              subTab === t.id
                ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#18181B]'
                : 'text-[#71717A] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: 8-CRASH HISTORICAL ARCHIVE WITH HIGH-LEGIBILITY CIRCLE ANCHORS */}
      {subTab === 'crashes' && (
        <section className="rounded-[24px] minimal-card overflow-hidden">
          <div className="px-5 pt-5 pb-3.5 space-y-1 border-b border-black/[0.05] dark:border-white/[0.08]">
            <div className="flex items-center gap-1.5">
              <h2 className="text-[15px] font-bold text-[#18181B] dark:text-white">
                台股 8 次重大股災 K 線比對
              </h2>
              <button
                onClick={() => onOpenHelp('crashes')}
                aria-label="股災 K 線說明"
                className="text-[#8E8E93] hover:text-[#18181B] dark:hover:text-white cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
              點任一筆展開大 K 線，紅圈為波段高點、綠圈為最低點
            </p>
          </div>

          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.08]">
            {CRASH_ARCHIVE.map((ev) => {
              const open = expandedCrash === ev.id;
              return (
                <div
                  key={ev.id}
                  onClick={() => setExpandedCrash(open ? '' : ev.id)}
                  className={`px-5 py-4 transition-colors cursor-pointer ${
                    ev.isCurrent
                      ? 'bg-[#F5F4F0] dark:bg-[#1E2129]'
                      : 'hover:bg-black/[0.015] dark:hover:bg-white/[0.025]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-num text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                            ev.isCurrent
                              ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#18181B]'
                              : 'bg-[#F4F4F5] dark:bg-[#2A2E38] text-[#52525B] dark:text-[#D4D6DC]'
                          }`}
                        >
                          {ev.year}
                        </span>
                        <span className="text-[13.5px] font-bold text-[#18181B] dark:text-white truncate">
                          {ev.name}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1.5 font-num text-[11.5px]">
                        <span className="font-bold text-[#16A34A] whitespace-nowrap">
                          {ev.maxDropPct}%
                        </span>
                        <span className="text-[#8E8E93]">·</span>
                        <span className="text-[#71717A] dark:text-[#A1A1AA] whitespace-nowrap">
                          跌 {ev.dropTradingDays}日
                        </span>
                        <span className="text-[#8E8E93]">·</span>
                        <span className="text-[#71717A] dark:text-[#A1A1AA] whitespace-nowrap">
                          {ev.recoveryTradingDays ? `漲回 ${ev.recoveryTradingDays}日` : '反彈中'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!open && <CrashKlineSvg event={ev} />}
                      <ChevronDown
                        className={`w-4 h-4 text-[#8E8E93] transition-transform ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {/* Expanded Large K-Line + Clear HTML High/Low Ring Readout! */}
                  {open && (
                    <div className="mt-4 pt-3.5 border-t border-black/[0.06] dark:border-white/[0.1] space-y-3">
                      <div className="rounded-2xl bg-white dark:bg-[#121419] border border-black/[0.06] dark:border-white/[0.1] p-3.5 space-y-3">
                        {/* Large, Crystal-Clear High -> Low Price Callout matching the two rings! */}
                        <div className="grid grid-cols-2 gap-2.5 pb-2.5 border-b border-black/[0.05] dark:border-white/[0.08]">
                          <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full border-2 border-[#DC2626] bg-[#DC2626]/15 shrink-0" />
                            <div>
                              <div className="text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                                波段高點 · {ev.peakDate.slice(5)}
                              </div>
                              <div className="font-num text-[16px] font-bold text-[#18181B] dark:text-white leading-tight">
                                {ev.peakPrice.toLocaleString()}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full border-2 border-[#16A34A] bg-[#16A34A]/15 shrink-0" />
                            <div>
                              <div className="text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                                波段最低 · {ev.troughDate.slice(5)}
                              </div>
                              <div className="font-num text-[16px] font-bold text-[#16A34A] leading-tight">
                                {ev.troughPrice.toLocaleString()}
                                <span className="text-[11px] ml-1">({ev.maxDropPct}%)</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <CrashKlineSvg event={ev} large />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-white dark:bg-[#262A34] border border-black/[0.05] dark:border-white/[0.08] p-2.5">
                          <div className="text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                            低點首波震盪
                          </div>
                          <div className="font-num text-xs font-bold text-[#18181B] dark:text-white mt-0.5">
                            +{ev.firstBounceShockPct}%
                          </div>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#262A34] border border-black/[0.05] dark:border-white/[0.08] p-2.5">
                          <div className="text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                            國安基金
                          </div>
                          <div className="text-xs font-bold text-[#18181B] dark:text-white mt-0.5">
                            {ev.nsfEntered ? '有進場' : '未啟動'}
                          </div>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-[#262A34] border border-black/[0.05] dark:border-white/[0.08] p-2.5">
                          <div className="text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                            見底後 120 日
                          </div>
                          <div className="font-num text-xs font-bold text-[#DC2626] mt-0.5">
                            {ev.after120dPct ? `+${ev.after120dPct}%` : '追蹤中'}
                          </div>
                        </div>
                      </div>

                      <p className="text-[12.5px] text-[#52525B] dark:text-[#C4C7D0] leading-relaxed">
                        {ev.summary}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SUB-TAB 2: NATIONAL STABILIZATION FUND ENTRY-ZONE ESTIMATOR (Predictive Value, Not Just History!) */}
      {subTab === 'nsf' && (() => {
        const curDrawdown = Number(
          (((LIVE_DATA.latest.close - customPeak) / customPeak) * 100).toFixed(1)
        );
        const talkLevel = Math.round(customPeak * 0.85); // -15% 喊話警戒
        const likelyLevel = Math.round(customPeak * 0.805); // -19.5% 中位高機率開會區
        const deepLevel = Math.round(customPeak * 0.74); // -26% 極端必護區

        // 4 Objective Pre-Meeting Warning Signals based on 2000-2026 empirical pattern
        const nsfSignals = [
          {
            id: 'dd',
            name: '自高點回檔超過 15%',
            status: `目前 ${curDrawdown}%`,
            met: curDrawdown <= -15,
            desc: '過去 10 次進場有 8 次在回檔 -15% 以上啟動，-20% 附近最密集。',
          },
          {
            id: 'margin',
            name: '融資 20 日急縮 ≥ 12%（斷頭壓力）',
            status: `目前 ${ind.margin20dChange}%`,
            met: ind.margin20dChange <= -12,
            desc: '券商追繳潮引發散戶恐慌，通常是國安基金急召臨時會的導火線。',
          },
          {
            id: 'ma60',
            name: '跌破季線且負乖離 ≥ 10%',
            status: `目前 ${ind.ma60Bias}%`,
            met: ind.ma60Bias <= -10,
            desc: '短中期趨勢失守，市場出現無差別賣壓。',
          },
          {
            id: 'vix',
            name: '美股 VIX 恐慌飆破 25',
            status: `目前 ${ind.vix}`,
            met: ind.vix >= 25,
            desc: '外部國際金融動盪（條例第 8 條要件：國內外重大事件衝擊）。',
          },
        ];
        const nsfMetCount = nsfSignals.filter((s) => s.met).length;

        return (
          <div className="space-y-4">
            {/* 1. Hero Actionable Estimator Card: WHEN WILL NSF LIKELY ENTER? */}
            <section className="rounded-[24px] minimal-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F5F4F0] dark:bg-[#272B35] text-[#18181B] dark:text-white border border-black/[0.07] dark:border-white/[0.12]">
                    <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                    第 10 次護盤進行中（11/06 授權）
                  </span>
                  <h2 className="text-[16px] font-bold text-[#18181B] dark:text-white mt-2">
                    國安基金大概跌到哪裡會進場？
                  </h2>
                  <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA] mt-0.5">
                    依 2000–2026 共 10 次進場規律，直接幫你算好三道關鍵點位
                  </p>
                </div>
                <button
                  onClick={() => onOpenHelp('nsf')}
                  aria-label="推估邏輯說明"
                  className="p-1 text-[#8E8E93] hover:text-[#18181B] dark:hover:text-white cursor-pointer shrink-0"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>

              {/* Dynamic Peak Input Slider: Let user test ANY future market high! */}
              <div className="rounded-2xl bg-[#F5F4F0] dark:bg-[#1F222A] border border-black/[0.06] dark:border-white/[0.1] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#52525B] dark:text-[#C4C7D0]">
                    基準波段高點（可拖動試算未來）
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-num font-bold text-[15px] text-[#18181B] dark:text-white">
                      {customPeak.toLocaleString()}
                    </span>
                    {customPeak !== Math.round(LIVE_DATA.latest.recentHigh) && (
                      <button
                        onClick={() => setCustomPeak(Math.round(LIVE_DATA.latest.recentHigh))}
                        className="text-[10.5px] underline text-[#71717A] cursor-pointer"
                      >
                        重設
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={30000}
                  max={60000}
                  step={500}
                  value={customPeak}
                  onChange={(e) => setCustomPeak(Number(e.target.value))}
                  className="mono-slider bg-black/10 dark:bg-white/15"
                />

                {/* 3 Crystal-Clear Calculated Trigger Price Zones */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="rounded-xl bg-white dark:bg-[#14171D] border border-black/[0.06] dark:border-white/[0.1] p-2.5">
                    <div className="text-[10px] font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                      喊話警戒 (-15%)
                    </div>
                    <div className="font-num text-[15px] font-bold text-[#18181B] dark:text-white mt-0.5">
                      {talkLevel.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-[#8E8E93] mt-0.5">財政部開始關切</div>
                  </div>

                  <div className="rounded-xl bg-[#18181B] dark:bg-white text-white dark:text-[#18181B] p-2.5 shadow-xs">
                    <div className="text-[10px] font-semibold opacity-75">
                      高機率開會 (-20%)
                    </div>
                    <div className="font-num text-[15px] font-bold mt-0.5">
                      {likelyLevel.toLocaleString()}
                    </div>
                    <div className="text-[10px] opacity-75 mt-0.5">歷史最常出手點</div>
                  </div>

                  <div className="rounded-xl bg-white dark:bg-[#14171D] border border-black/[0.06] dark:border-white/[0.1] p-2.5">
                    <div className="text-[10px] font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                      極端深水 (-26%)
                    </div>
                    <div className="font-num text-[15px] font-bold text-[#16A34A] mt-0.5">
                      {deepLevel.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-[#8E8E93] mt-0.5">2020 級別極端</div>
                  </div>
                </div>

                <p className="text-[11.5px] text-[#52525B] dark:text-[#C4C7D0] leading-relaxed">
                  實際驗證：本波高點 49,969 往下 -20% 約為 <strong>39,975 點</strong>，結果第 10 次真的就在 <strong>39,701 點（-20.6%）</strong>當天召開臨時會授權進場。
                </p>
              </div>
            </section>

            {/* 2. 4 Pre-Meeting Warning Signals Checklist */}
            <section className="rounded-[24px] minimal-card overflow-hidden">
              <div className="px-5 pt-5 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-[14.5px] font-bold text-[#18181B] dark:text-white">
                    開臨時會 4 大前兆檢查
                  </h3>
                  <p className="text-[11.5px] text-[#71717A] dark:text-[#A1A1AA] mt-0.5">
                    同時符合 3 項以上時，歷史上開會護盤機率顯著攀升
                  </p>
                </div>
                <span className="font-num text-xs font-bold px-2.5 py-1 rounded-full bg-[#F4F4F5] dark:bg-[#272B35] text-[#18181B] dark:text-white shrink-0">
                  目前 {nsfMetCount} / 4
                </span>
              </div>

              <div className="divide-y divide-black/[0.05] dark:divide-white/[0.08]">
                {nsfSignals.map((sig) => (
                  <div key={sig.id} className="px-5 py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            sig.met
                              ? 'bg-[#D97706]'
                              : 'bg-black/15 dark:bg-white/20'
                          }`}
                        />
                        <span className="text-[13px] font-semibold text-[#18181B] dark:text-white truncate">
                          {sig.name}
                        </span>
                      </div>
                      <span
                        className={`font-num text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                          sig.met
                            ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#18181B]'
                            : 'bg-[#F4F4F5] dark:bg-[#272B35] text-[#71717A] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {sig.status}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#71717A] dark:text-[#A1A1AA] pl-4">
                      {sig.desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* 3. Visual Ruler + Collapsible 10-Time Proof (Supporting Evidence, Not the Main Show) */}
            <section className="rounded-[24px] minimal-card overflow-hidden">
              <div className="px-5 py-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[14px] font-bold text-[#18181B] dark:text-white">
                      為什麼是 -15%～-25%？（10 次實證分布）
                    </h3>
                    <p className="text-[11.5px] text-[#71717A] dark:text-[#A1A1AA] mt-0.5">
                      前 9 次 8 勝 1 敗（88.9%）・點圓點看各次進場跌幅
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F5F4F0] dark:bg-[#1F222A] border border-black/[0.06] dark:border-white/[0.1] p-3.5 space-y-3">
                  <div className="relative h-8 flex items-center">
                    <div className="w-full h-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.12] relative">
                      <div
                        className="absolute top-0 bottom-0 rounded-full bg-[#18181B]/20 dark:bg-white/25"
                        style={{ left: `${(13 / 46) * 100}%`, width: `${((27 - 13) / 46) * 100}%` }}
                      />
                    </div>
                    {NSF_RECORDS.map((r) => {
                      const pctPos = Math.min(97, Math.max(3, (Math.abs(r.dropFromPeakPct) / 46) * 100));
                      const isSelected = selectedNsfRound === r.round;
                      return (
                        <button
                          key={r.round}
                          type="button"
                          onClick={() => setSelectedNsfRound(r.round)}
                          aria-label={`第 ${r.round} 次 ${r.year} 年 跌幅 ${r.dropFromPeakPct}%`}
                          style={{ left: `${pctPos}%` }}
                          className="absolute -translate-x-1/2 w-7 h-7 flex items-center justify-center cursor-pointer z-10"
                        >
                          <span
                            className={`rounded-full transition-all ${
                              isSelected
                                ? 'w-4 h-4 bg-[#18181B] dark:bg-white ring-4 ring-black/15 dark:ring-white/25'
                                : r.isCurrent
                                ? 'w-3 h-3 bg-[#D97706]'
                                : 'w-2.5 h-2.5 bg-[#71717A] dark:bg-white/50 hover:scale-125'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex justify-between font-num text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                    <span>0%</span>
                    <span>-15%～-25%（高機率區）</span>
                    <span>-45%</span>
                  </div>

                  <div className="rounded-xl bg-white dark:bg-[#14171D] border border-black/[0.07] dark:border-white/[0.12] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-[#18181B] dark:text-white truncate">
                        第 {activeNsf.round} 次（{activeNsf.year}）· {activeNsf.event}
                      </span>
                      <span className="font-num text-[13px] font-bold text-[#16A34A] shrink-0">
                        {activeNsf.dropFromPeakPct}%
                      </span>
                    </div>
                    <div className="font-num text-[11px] text-[#52525B] dark:text-[#C4C7D0]">
                      高點 {activeNsf.peakPrice.toLocaleString()} → 進場{' '}
                      {activeNsf.entryPrice.toLocaleString()} ·{' '}
                      {activeNsf.daysActive ? `護盤 ${activeNsf.daysActive} 天` : '護盤進行中'} ·{' '}
                      <span
                        className={
                          (activeNsf.returnPct ?? 0) >= 0
                            ? 'font-bold text-[#DC2626]'
                            : 'font-bold text-[#16A34A]'
                        }
                      >
                        {activeNsf.isCurrent
                          ? `至今 +${activeNsf.returnPct}%`
                          : `報酬 ${(activeNsf.returnPct ?? 0) >= 0 ? '+' : ''}${activeNsf.returnPct}%`}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#71717A] dark:text-[#A1A1AA] leading-relaxed">
                      {activeNsf.note}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setShowNsfHistory((v) => !v)}
                  className="w-full py-2 rounded-xl bg-[#F4F4F5] dark:bg-[#22252E] text-[12px] font-semibold text-[#52525B] dark:text-[#C4C7D0] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>{showNsfHistory ? '收合完整 10 次清單' : '展開查看完整 10 次清單'}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${showNsfHistory ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              {showNsfHistory && (
                <div className="divide-y divide-black/[0.05] dark:divide-white/[0.08] border-t border-black/[0.05] dark:border-white/[0.08]">
                  {NSF_RECORDS.map((r) => (
                    <div
                      key={r.round}
                      onClick={() => setSelectedNsfRound(r.round)}
                      className={`px-5 py-3 flex items-center justify-between gap-2 cursor-pointer ${
                        selectedNsfRound === r.round ? 'bg-[#F5F4F0] dark:bg-[#1E2129]' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-bold text-[#18181B] dark:text-white truncate">
                          第 {r.round} 次 ({r.year}) · {r.event}
                        </div>
                        <div className="font-num text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                          {r.entryDate} · {r.peakPrice.toLocaleString()} → {r.entryPrice.toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right font-num shrink-0">
                        <div className="text-[13px] font-bold text-[#16A34A]">{r.dropFromPeakPct}%</div>
                        <div
                          className={`text-[10.5px] font-semibold ${
                            (r.returnPct ?? 0) >= 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                          }`}
                        >
                          {r.isCurrent ? `進行中 +${r.returnPct}%` : `${(r.returnPct ?? 0) >= 0 ? '+' : ''}${r.returnPct}%`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        );
      })()}

      {/* SUB-TAB 3: POST-PANIC TRAJECTORY OVERLAY */}
      {subTab === 'overlay' && (
        <section className="rounded-[24px] minimal-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15px] font-bold text-[#18181B] dark:text-white">
                  恐慌符合後實際走勢
                </h2>
                <button
                  onClick={() => onOpenHelp('overlay')}
                  aria-label="走勢說明"
                  className="text-[#8E8E93] hover:text-[#18181B] dark:hover:text-white cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[12px] text-[#71717A] dark:text-[#A1A1AA] mt-0.5">
                亮燈日為 0%，對照 6 次後續漲跌
              </p>
            </div>

            <div className="flex items-center gap-0.5 bg-[#F4F4F5] dark:bg-[#242730] p-0.5 rounded-lg shrink-0">
              {([20, 60, 120] as const).map((h) => (
                <button
                  key={h}
                  onClick={() => setHorizon(h)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-num font-semibold whitespace-nowrap cursor-pointer ${
                    horizon === h
                      ? 'bg-white dark:bg-[#16181D] text-[#18181B] dark:text-white shadow-xs'
                      : 'text-[#71717A] dark:text-[#A1A1AA]'
                  }`}
                >
                  {h}日
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 py-3 border-y border-black/[0.05] dark:border-white/[0.08]">
            <div>
              <div className="text-[11px] text-[#8E8E93]">2015 起次數</div>
              <div className="font-num text-lg font-bold text-[#18181B] dark:text-white mt-0.5">
                6 次
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8E8E93]">60 日正報酬</div>
              <div className="font-num text-lg font-bold text-[#DC2626] mt-0.5">5 / 6</div>
            </div>
            <div>
              <div className="text-[11px] text-[#8E8E93]">120 日平均</div>
              <div className="font-num text-lg font-bold text-[#DC2626] mt-0.5">+20.7%</div>
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[190px]">
            {[-10, 0, 10, 20, 30, 40, 50]
              .filter((v) => v >= minY && v <= maxY)
              .map((v) => (
                <g key={v}>
                  <line
                    x1={padL}
                    x2={W - padR}
                    y1={yOf(v)}
                    y2={yOf(v)}
                    stroke="currentColor"
                    className={
                      v === 0
                        ? 'text-black/25 dark:text-white/30'
                        : 'text-black/[0.05] dark:text-white/[0.08]'
                    }
                    strokeDasharray={v === 0 ? '' : '3 4'}
                  />
                  <text
                    x={padL - 6}
                    y={yOf(v) + 3}
                    textAnchor="end"
                    className="fill-[#8E8E93] text-[9.5px] font-num"
                  >
                    {v > 0 ? `+${v}%` : `${v}%`}
                  </text>
                </g>
              ))}

            {VERIFICATION_EPISODES.map((ep) => {
              if (hidden[ep.id]) return null;
              const d = ep.curve
                .slice(0, ptsCount)
                .map(
                  (val, idx) =>
                    `${idx === 0 ? 'M' : 'L'} ${xOf(idx).toFixed(1)} ${yOf(val).toFixed(1)}`
                )
                .join(' ');
              return (
                <path
                  key={ep.id}
                  d={d}
                  fill="none"
                  stroke={ep.color}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            })}

            {[0, 0.5, 1].map((t, i) => (
              <text
                key={i}
                x={padL + t * cW}
                y={H - 5}
                textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
                className="fill-[#8E8E93] text-[9.5px] font-num"
              >
                第 {Math.round(t * horizon)} 交易日
              </text>
            ))}
          </svg>

          <div className="flex flex-wrap gap-1.5">
            {VERIFICATION_EPISODES.map((ep) => {
              const val =
                horizon === 20 ? ep.return20d : horizon === 60 ? ep.return60d : ep.return120d;
              const off = !!hidden[ep.id];
              return (
                <button
                  key={ep.id}
                  onClick={() => setHidden((prev) => ({ ...prev, [ep.id]: !prev[ep.id] }))}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-num border transition-opacity cursor-pointer ${
                    off
                      ? 'opacity-35 border-black/10 dark:border-white/10'
                      : 'border-black/10 dark:border-white/20 text-[#18181B] dark:text-white'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ep.color }} />
                  <span>{ep.id}</span>
                  <span className={val >= 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}>
                    {val >= 0 ? '+' : ''}
                    {val}%
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* SUB-TAB 4: OFFICIAL CHIPS */}
      {subTab === 'chips' && (
        <section className="rounded-[24px] minimal-card overflow-hidden">
          <div className="px-5 pt-5 pb-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-[15px] font-bold text-[#18181B] dark:text-white">
                  今日官方籌碼
                </h2>
                <button
                  onClick={() => onOpenHelp('chips')}
                  aria-label="籌碼說明"
                  className="text-[#8E8E93] hover:text-[#18181B] dark:hover:text-white cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11.5px] text-[#71717A] dark:text-[#A1A1AA] mt-0.5">
                TWSE / TAIFEX 收盤資料・點任一格看白話解讀
              </p>
            </div>
            <span className="font-num text-[11px] text-[#8E8E93] shrink-0">
              {LIVE_DATA.session?.chipsDate ?? LIVE_DATA.latest.date} 盤後
            </span>
          </div>

          <div className="grid grid-cols-2 border-t border-black/[0.05] dark:border-white/[0.08]">
            {metrics.map((m, i) => {
              const isActive = activeMetric === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setActiveMetric(m.id)}
                  className={`text-left p-4 transition-colors cursor-pointer ${
                    i % 2 === 0 ? 'border-r border-black/[0.05] dark:border-white/[0.08]' : ''
                  } ${i < 2 ? 'border-b border-black/[0.05] dark:border-white/[0.08]' : ''} ${
                    isActive
                      ? 'bg-[#F5F4F0] dark:bg-[#1F222A]'
                      : 'hover:bg-black/[0.015] dark:hover:bg-white/[0.025]'
                  }`}
                >
                  <div className="text-[11.5px] text-[#71717A] dark:text-[#A1A1AA]">{m.label}</div>
                  <div className="font-num text-[19px] font-bold text-[#18181B] dark:text-white mt-1">
                    {m.value}
                  </div>
                  <div className="text-[10.5px] text-[#8E8E93] mt-1 truncate">{m.sub}</div>
                </button>
              );
            })}
          </div>

          {selectedMetric && (
            <div className="px-5 py-3.5 bg-[#F5F4F0] dark:bg-[#1F222A] border-t border-black/[0.05] dark:border-white/[0.08] text-[12.5px] text-[#3F3F46] dark:text-[#D4D6DC] leading-relaxed">
              <strong className="text-[#18181B] dark:text-white mr-1">白話解讀：</strong>
              {selectedMetric.note}
            </div>
          )}

          <div className="grid grid-cols-3 border-t border-black/[0.05] dark:border-white/[0.08] divide-x divide-black/[0.05] dark:divide-white/[0.08] text-center py-4">
            {[
              { label: '外資現貨', val: chips.foreignNetBn },
              { label: '投信現貨', val: chips.trustNetBn },
              { label: '自營商', val: chips.dealerNetBn },
            ].map((r) => (
              <div key={r.label}>
                <div className="text-[11px] text-[#8E8E93]">{r.label}</div>
                <div
                  className={`font-num text-[13.5px] font-bold mt-0.5 ${
                    r.val >= 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {r.val >= 0 ? '+' : ''}
                  {r.val} 億
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
