import React, { useEffect, useMemo, useState } from 'react';
import {
  CrashPreset,
  CURRENT_REBOUND_FROM_TROUGH_PCT,
  evaluateConditions,
  REAL_BARS,
  REAL_TROUGH_INDEX,
} from './data/realMarket';
import { HeroMarketView } from './components/HeroMarketView';
import { ChipsHistoryTab } from './components/ChipsHistoryTab';
import { SimulateTab } from './components/SimulateTab';
import { PersonalPlan, PlanTab } from './components/PlanTab';
import { ShareSheet } from './components/ShareSheet';
import { HelpSheet, OnboardingModal } from './components/HelpSheet';
import { LiquidTabBar, TabId } from './components/LiquidTabBar';
import { LiquidGlassFilter } from './components/LiquidGlassFilter';
import {
  HelpCircle,
  Monitor,
  Moon,
  Share2,
  Smartphone,
  Sun,
} from 'lucide-react';

const STORAGE_PLAN_KEY = 'taiex_personal_plan_v4';
const STORAGE_SEEN_GUIDE_KEY = 'taiex_seen_guide_v4';

const DEFAULT_PLAN: PersonalPlan = {
  triggerCount: 2,
  symbol: '0050 / 006208',
  rule: '符合 2 項買第一批 30%，再跌 5% 買第二批 30%，站回季線補滿剩餘 40%。',
  note: '大跌時新聞會很嚇人，但這是少數能用折價買進全市場的時刻。照原本寫好的分批節奏執行，不要在恐慌那天賣掉。',
  updatedAt: '2026/11/01',
};

export function App() {
  const [tab, setTab] = useState<TabId>('market');
  const [historySubTab, setHistorySubTab] = useState<'crashes' | 'nsf' | 'overlay' | 'chips'>('crashes');
  // Modern Minimalist Light-First by default (Apple / Wealthsimple / Fugle feel), 1-tap OLED Dark!
  const [darkMode, setDarkMode] = useState(false);
  const [wideMode, setWideMode] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [helpTopic, setHelpTopic] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(STORAGE_SEEN_GUIDE_KEY);
    } catch {
      return false;
    }
  });

  const latestIdx = REAL_BARS.length - 1;
  const [selectedIndex, setSelectedIndex] = useState(latestIdx);
  const [activePreset, setActivePreset] = useState<CrashPreset | null>(null);

  const [plan, setPlan] = useState<PersonalPlan>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PLAN_KEY);
      return raw ? JSON.parse(raw) : DEFAULT_PLAN;
    } catch {
      return DEFAULT_PLAN;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const closeGuide = () => {
    setGuideOpen(false);
    try {
      localStorage.setItem(STORAGE_SEEN_GUIDE_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleSavePlan = (next: PersonalPlan) => {
    setPlan(next);
    localStorage.setItem(STORAGE_PLAN_KEY, JSON.stringify(next));
  };

  const bar = REAL_BARS[selectedIndex] ?? REAL_BARS[latestIdx];
  const prevBar = REAL_BARS[Math.max(0, selectedIndex - 1)] ?? bar;
  const displayDate = activePreset ? activePreset.date : bar.date;
  const displayPrice = activePreset ? activePreset.taiex : bar.close;
  const displayPct = activePreset
    ? activePreset.drawdown
    : Number((((bar.close - prevBar.close) / prevBar.close) * 100).toFixed(2));

  const reboundPct =
    activePreset !== null
      ? 0
      : selectedIndex > REAL_TROUGH_INDEX
      ? CURRENT_REBOUND_FROM_TROUGH_PCT
      : 0;

  const evalRes = useMemo(
    () =>
      evaluateConditions(
        activePreset ? activePreset.indicators : bar.indicators,
        reboundPct
      ),
    [activePreset, bar, reboundPct]
  );

  return (
    <div className="min-h-screen bg-[#EFEEEA] dark:bg-[#08090B] text-[#18181B] dark:text-[#F4F4F6] transition-colors">
      {/* Brightness-preserving SDF Crystal Rim Liquid Glass Filter */}
      <LiquidGlassFilter />

      {/* Main Responsive Shell */}
      <div
        className={`relative mx-auto min-h-screen flex flex-col transition-all duration-250 ${
          wideMode
            ? 'max-w-[1040px] bg-transparent'
            : 'max-w-[448px] bg-[#F7F6F3] dark:bg-[#0C0D10] sm:border-x sm:border-black/[0.06] dark:sm:border-white/[0.08]'
        }`}
      >
        {/* Warm Modern Editorial Header */}
        <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#F7F6F3]/85 dark:bg-[#0C0D10]/85 border-b border-black/[0.05] dark:border-white/[0.08] px-4 sm:px-5 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#18181B] dark:bg-white flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 text-white dark:text-[#18181B]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 16h18" strokeOpacity="0.45" />
                  <path d="M4 9l5.5 7 4.5-5.5L20 6" />
                </svg>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[15px] font-bold tracking-tight text-[#18181B] dark:text-white whitespace-nowrap">
                  台股轉折王
                </span>
                <span className="hidden min-[400px]:inline text-[#D4D4D8] dark:text-white/20 text-xs">｜</span>
                <span className="hidden min-[400px]:inline text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA] truncate">
                  透視恐慌轉折區
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setGuideOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.1] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] text-[11.5px] font-semibold text-[#18181B] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>說明</span>
              </button>

              <button
                onClick={() => setShareOpen(true)}
                aria-label="分享"
                className="p-2 rounded-full text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111111] dark:hover:text-white transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
              </button>

              <button
                onClick={() => setWideMode((v) => !v)}
                aria-label="切換版面"
                className="hidden md:inline-flex p-2 rounded-full text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111111] dark:hover:text-white transition-colors cursor-pointer"
              >
                {wideMode ? <Smartphone className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
              </button>

              <button
                onClick={() => setDarkMode((v) => !v)}
                aria-label="切換深淺色"
                className="p-2 rounded-full text-[#6E6E73] dark:text-[#8E8E93] hover:text-[#111111] dark:hover:text-white transition-colors cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 pt-4 pb-32">
          {tab === 'market' && (
            <HeroMarketView
              bars={REAL_BARS}
              selectedIndex={selectedIndex}
              onSelectIndex={setSelectedIndex}
              activePreset={activePreset}
              onSelectPreset={setActivePreset}
              personalMemo={{
                triggerCount: plan.triggerCount,
                symbol: plan.symbol,
                note: plan.note,
              }}
              onOpenPlan={() => setTab('plan')}
              onOpenCrashes={() => {
                setHistorySubTab('crashes');
                setTab('history');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenNsf={() => {
                setHistorySubTab('nsf');
                setTab('history');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenHelp={setHelpTopic}
              wideMode={wideMode}
            />
          )}

          {tab === 'history' && (
            <ChipsHistoryTab onOpenHelp={setHelpTopic} initialSubTab={historySubTab} />
          )}

          {tab === 'sim' && <SimulateTab />}

          {tab === 'plan' && <PlanTab plan={plan} onSavePlan={handleSavePlan} />}
        </main>

        {/* Real Draggable iOS 26 Liquid Glass Floating Bottom Dock */}
        <LiquidTabBar activeTab={tab} onChange={setTab} wideMode={wideMode} />
      </div>

      <OnboardingModal open={guideOpen} onClose={closeGuide} />
      <HelpSheet topicKey={helpTopic} onClose={() => setHelpTopic(null)} />
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        date={displayDate}
        price={displayPrice}
        pct={displayPct}
        shortTag={evalRes.shortTag}
        metCount={evalRes.panicMetCount}
        items={evalRes.panicItems}
      />
    </div>
  );
}

export default App;
