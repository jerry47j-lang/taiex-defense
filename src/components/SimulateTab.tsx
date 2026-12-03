import React, { useMemo, useState } from 'react';
import {
  evaluateConditions,
  LIVE_DATA,
  VERIFICATION_EPISODES,
} from '../data/realMarket';
import { RotateCcw } from 'lucide-react';

export const SimulateTab: React.FC = () => {
  const latest = LIVE_DATA.latest;

  const [dropPct, setDropPct] = useState(-6);
  const [simVix, setSimVix] = useState(28);
  const [marginDeltaBn, setMarginDeltaBn] = useState(-150);

  const [symbol, setSymbol] = useState<'0050' | '006208' | '00631L' | '2330'>('0050');
  const [capitalWan, setCapitalWan] = useState(100);
  const [batches, setBatches] = useState<'3' | '5' | '1'>('3');

  const sim = useMemo(() => {
    const simPrice = Math.round(latest.close * (1 + dropPct / 100));
    const simBias = Number((((simPrice - latest.ma60) / latest.ma60) * 100).toFixed(1));
    const simMargin20 = Number(
      (latest.indicators.margin20dChange + (marginDeltaBn / 4300) * 100).toFixed(1)
    );
    const simMaint = Number(
      Math.max(115, latest.indicators.marginMaintenance * (1 + dropPct / 100)).toFixed(1)
    );
    const simRsi = Number(
      Math.max(18, Math.min(80, latest.indicators.weeklyRsi + dropPct * 1.35)).toFixed(1)
    );
    const simForeign = Number(
      Math.min(4, latest.indicators.foreign20dRatio + dropPct * 0.65).toFixed(1)
    );
    const evalRes = evaluateConditions({
      margin20dChange: simMargin20,
      vix: simVix,
      ma60Bias: simBias,
      weeklyRsi: simRsi,
      foreign20dRatio: simForeign,
      marginMaintenance: simMaint,
    });
    return { simPrice, simMaint, ...evalRes };
  }, [latest, dropPct, simVix, marginDeltaBn]);

  const calc = useMemo(() => {
    const beta =
      symbol === '00631L' ? 1.95 : symbol === '2330' ? 1.25 : symbol === '006208' ? 1.02 : 1.0;
    const ddFactor = batches === '1' ? 1 : batches === '3' ? 0.72 : 0.58;
    const retFactor = batches === '1' ? 1 : batches === '3' ? 0.96 : 0.89;

    const avg120 =
      (VERIFICATION_EPISODES.reduce((s, e) => s + e.return120d, 0) /
        VERIFICATION_EPISODES.length) *
      beta *
      retFactor;
    const worstDd =
      Math.min(...VERIFICATION_EPISODES.map((e) => e.maxDrawdown)) * beta * ddFactor;

    return {
      avg120: Number(avg120.toFixed(1)),
      estProfitWan: Math.round((capitalWan * avg120) / 100),
      worstDd: Number(worstDd.toFixed(1)),
      worstLossWan: Math.round((capitalWan * worstDd) / 100),
    };
  }, [symbol, capitalWan, batches]);

  return (
    <div className="space-y-5 pb-8">
      {/* 1. Tomorrow What-If Simulator */}
      <section className="rounded-[24px] minimal-card p-5 space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-[15px] font-bold text-[#111111] dark:text-white">
              如果明天繼續跌，會達標嗎？
            </h2>
            <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
              拖動滑桿，提前看會符合幾項恐慌條件
            </p>
          </div>
          <button
            onClick={() => {
              setDropPct(0);
              setSimVix(latest.indicators.vix);
              setMarginDeltaBn(0);
            }}
            className="inline-flex items-center gap-1 text-[11px] text-[#8E8E93] hover:text-[#111111] dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            歸零
          </button>
        </div>

        <div className="rounded-2xl bg-[#18181B] dark:bg-[#1C1C1F] text-white p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-white/55">模擬後加權指數</div>
            <div className="font-num text-[22px] font-bold mt-0.5">
              {sim.simPrice.toLocaleString()}
            </div>
            <div className="font-num text-[11px] text-white/55 mt-0.5">
              預估維持率 {sim.simMaint}%
            </div>
          </div>
          <div className="text-right">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/15 text-white">
              {sim.shortTag}
            </span>
            <div className="font-num text-xl font-bold text-white mt-1.5">
              符合 {sim.panicMetCount} / 6
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex justify-between text-[12px] mb-2">
              <span className="text-[#515154] dark:text-[#A1A1A6]">大盤再漲跌</span>
              <span
                className={`font-num font-bold ${
                  dropPct >= 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                }`}
              >
                {dropPct >= 0 ? '+' : ''}
                {dropPct}%
              </span>
            </div>
            <input
              type="range"
              min={-15}
              max={6}
              step={0.5}
              value={dropPct}
              onChange={(e) => setDropPct(Number(e.target.value))}
              className="mono-slider bg-black/10 dark:bg-white/15"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12px] mb-2">
              <span className="text-[#515154] dark:text-[#A1A1A6]">美國 VIX 恐慌指數</span>
              <span className="font-num font-bold text-[#111111] dark:text-white">
                {simVix.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={14}
              max={55}
              step={0.5}
              value={simVix}
              onChange={(e) => setSimVix(Number(e.target.value))}
              className="mono-slider bg-black/10 dark:bg-white/15"
            />
          </div>

          <div>
            <div className="flex justify-between text-[12px] mb-2">
              <span className="text-[#515154] dark:text-[#A1A1A6]">融資餘額單日增減</span>
              <span className="font-num font-bold text-[#111111] dark:text-white">
                {marginDeltaBn >= 0 ? '+' : ''}
                {marginDeltaBn} 億
              </span>
            </div>
            <input
              type="range"
              min={-400}
              max={150}
              step={10}
              value={marginDeltaBn}
              onChange={(e) => setMarginDeltaBn(Number(e.target.value))}
              className="mono-slider bg-black/10 dark:bg-white/15"
            />
          </div>
        </div>
      </section>

      {/* 2. Staged Buying Calculator */}
      <section className="rounded-[24px] minimal-card p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-bold text-[#111111] dark:text-white">
            分批買進歷史試算
          </h2>
          <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
            先看懂過去最慘浮虧，真正下跌才抱得住
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['0050', '006208', '00631L', '2330'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSymbol(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-num font-semibold border transition-colors cursor-pointer shrink-0 ${
                symbol === s
                  ? 'bg-[#18181B] text-white dark:bg-white dark:text-[#18181B] border-transparent'
                  : 'border-black/10 dark:border-white/15 text-[#52525B] dark:text-[#A1A1AA]'
              }`}
            >
              {s === '00631L' ? '00631L 正2' : s === '2330' ? '2330 台積電' : s}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1 bg-[#F2F2F7] dark:bg-[#1C1C1E] p-1 rounded-xl">
          {[
            { id: '3' as const, label: '分 3 批' },
            { id: '5' as const, label: '分 5 批' },
            { id: '1' as const, label: '單筆進場' },
          ].map((b) => (
            <button
              key={b.id}
              onClick={() => setBatches(b.id)}
              className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                batches === b.id
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#111111] dark:text-white shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#8E8E93]'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        <div>
          <div className="flex justify-between text-xs mb-2">
            <span className="text-[#515154] dark:text-[#A1A1A6]">預計投入資金</span>
            <span className="font-num font-bold text-[#111111] dark:text-white">
              NT$ {capitalWan} 萬
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={500}
            step={10}
            value={capitalWan}
            onChange={(e) => setCapitalWan(Number(e.target.value))}
            className="mono-slider bg-black/10 dark:bg-white/15"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
          <div>
            <div className="text-[11px] text-[#8E8E93]">120 日平均報酬</div>
            <div className="font-num text-[22px] font-bold text-[#DC2626] mt-0.5">
              +{calc.avg120}%
            </div>
            <div className="font-num text-[11px] text-[#8E8E93]">約 +{calc.estProfitWan} 萬</div>
          </div>
          <div>
            <div className="text-[11px] text-[#8E8E93]">期間最深浮虧</div>
            <div className="font-num text-[22px] font-bold text-[#16A34A] mt-0.5">
              {calc.worstDd}%
            </div>
            <div className="font-num text-[11px] text-[#8E8E93]">
              心理預備 {calc.worstLossWan} 萬
            </div>
          </div>
        </div>
      </section>

      {/* 3. Real Related Instruments */}
      <section className="rounded-[24px] minimal-card overflow-hidden">
        <div className="px-5 pt-5 pb-3 flex items-baseline justify-between">
          <h2 className="text-[15px] font-bold text-[#111111] dark:text-white">大盤關聯標的</h2>
          <span className="text-[11px] text-[#8E8E93]">即時報價 · 恐慌後60日均幅</span>
        </div>

        <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
          {LIVE_DATA.instruments.map((inst) => (
            <div key={inst.symbol} className="px-5 py-3.5 flex items-center justify-between gap-2">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-num text-[13.5px] font-bold text-[#111111] dark:text-white">
                    {inst.symbol}
                  </span>
                  <span className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93]">
                    {inst.name}
                  </span>
                </div>
                <div className="text-[10.5px] text-[#8E8E93] mt-0.5">
                  {inst.category} · 近一年第 {inst.yearPercentile}% 位階
                </div>
              </div>

              <div className="text-right font-num">
                <div className="text-[13.5px] font-bold text-[#111111] dark:text-white">
                  {inst.price.toLocaleString()}
                  <span
                    className={`ml-1.5 text-[12px] ${
                      inst.changePct >= 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                    }`}
                  >
                    {inst.changePct >= 0 ? '+' : ''}
                    {inst.changePct}%
                  </span>
                </div>
                <div className="text-[10.5px] text-[#8E8E93] mt-0.5">
                  恐慌後60日 {inst.avgRebound60d >= 0 ? '+' : ''}
                  {inst.avgRebound60d}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
