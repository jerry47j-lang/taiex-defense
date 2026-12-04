import React, { useState } from 'react';
import { LIVE_DATA } from '../data/realMarket';
import { Bell, Check, MessageCircle, Smartphone } from 'lucide-react';

export interface PersonalPlan {
  triggerCount: number;
  symbol: string;
  rule: string;
  note: string;
  updatedAt: string;
}

interface PlanTabProps {
  plan: PersonalPlan;
  onSavePlan: (p: PersonalPlan) => void;
}

export const PlanTab: React.FC<PlanTabProps> = ({ plan, onSavePlan }) => {
  const [editing, setEditing] = useState(false);
  const [triggerCount, setTriggerCount] = useState(plan.triggerCount);
  const [symbol, setSymbol] = useState(plan.symbol);
  const [rule, setRule] = useState(plan.rule);
  const [note, setNote] = useState(plan.note);
  const [savedToast, setSavedToast] = useState(false);

  // Real Browser Notification API state
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [testSentMsg, setTestSentMsg] = useState<string | null>(null);

  const handleRequestAndTestNotification = async () => {
    if (!('Notification' in window)) {
      setTestSentMsg('目前瀏覽器不支援網頁推播（若使用 iPhone，請先點 Safari「分享 → 加入主畫面」再開啟）。');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifStatus(perm);
      if (perm === 'granted') {
        new Notification('台股轉折王｜透視恐慌轉折區', {
          body: `加權指數 ${LIVE_DATA.latest.close.toLocaleString()}｜今日短線反彈偏多，先別追高（6 項恐慌指標符合 1 項）。`,
        });
        setTestSentMsg('已發送真實系統通知！未來正式上線搭配 Web Push，關掉網頁也能在鎖定畫面收到。');
      } else {
        setTestSentMsg('你尚未允許通知權限，請在瀏覽器網址列左側權限設定開啟。');
      }
    } catch {
      setTestSentMsg('無法觸發瀏覽器通知，建議改用下方的 LINE / Telegram 推播頻道。');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const d = new Date();
    const updatedAt = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(
      d.getDate()
    ).padStart(2, '0')}`;
    onSavePlan({ triggerCount, symbol, rule, note, updatedAt });
    setEditing(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div className="space-y-5 pb-8">
      {/* 1. Personal Buy-In Memo */}
      <section className="rounded-[24px] minimal-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-bold text-[#111111] dark:text-white">
              我的買進計畫
            </h2>
            <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5">
              趁冷靜先寫好規則，達標時會在首頁主動提醒你
            </p>
          </div>
          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="text-xs font-semibold text-[#111111] dark:text-white underline underline-offset-4 cursor-pointer"
            >
              編輯
            </button>
          )}
        </div>

        {!editing ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 py-3 border-y border-black/[0.05] dark:border-white/[0.06]">
              <div>
                <div className="text-[11px] text-[#8E8E93]">提醒門檻</div>
                <div className="text-[13.5px] font-bold text-[#111111] dark:text-white mt-0.5">
                  符合 ≥ {plan.triggerCount} / 6 項
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#8E8E93]">優先標的</div>
                <div className="font-num text-[13.5px] font-bold text-[#111111] dark:text-white mt-0.5">
                  {plan.symbol}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] text-[#8E8E93]">分批節奏</div>
              <p className="text-[13px] text-[#111111] dark:text-white/90 leading-relaxed">
                {plan.rule}
              </p>
            </div>

            <div className="rounded-2xl bg-[#FAF9F5] dark:bg-[#1E2129] border border-black/[0.07] dark:border-white/[0.1] px-4 py-3.5 space-y-1.5 shadow-[5px_7px_16px_-4px_rgba(24,24,27,0.14)] dark:shadow-[5px_8px_20px_-4px_rgba(0,0,0,0.72)]">
              <div className="text-[11px] text-[#71717A] dark:text-[#A1A1AA] font-semibold">
                給大跌那天的自己
              </div>
              <p className="text-[13px] text-[#18181B] dark:text-white/90 leading-relaxed">
                「{plan.note}」
              </p>
            </div>

            {savedToast && (
              <div className="inline-flex items-center gap-1.5 text-xs text-[#16A34A] font-semibold">
                <Check className="w-3.5 h-3.5" />
                已儲存在此裝置
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                  提醒門檻
                </label>
                <select
                  value={triggerCount}
                  onChange={(e) => setTriggerCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs text-[#111111] dark:text-white"
                >
                  <option value={1} className="text-black">符合 ≥ 1 項（提早預備）</option>
                  <option value={2} className="text-black">符合 ≥ 2 項（恐慌低點）</option>
                  <option value={3} className="text-black">符合 ≥ 3 項（深度恐慌）</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                  標的
                </label>
                <input
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs text-[#111111] dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                分批節奏
              </label>
              <input
                value={rule}
                onChange={(e) => setRule(e.target.value)}
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs text-[#111111] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#6E6E73] dark:text-[#8E8E93] mb-1">
                給大跌那天的自己
              </label>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs text-[#111111] dark:text-white leading-relaxed"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-xs font-bold cursor-pointer"
              >
                儲存計畫
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 text-xs text-[#6E6E73] dark:text-[#8E8E93] cursor-pointer"
              >
                取消
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2. Honest Multi-Channel Real Notification Center for Web URL */}
      <section className="rounded-[24px] minimal-card p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-bold text-[#111111] dark:text-white">
            網頁版怎麼真的收到通知？
          </h2>
          <p className="text-[12px] text-[#6E6E73] dark:text-[#8E8E93] mt-0.5 leading-relaxed">
            就算不下載 App，透過以下兩種方式也能在手機鎖定畫面即時收到 21:30 盤後與恐慌通知：
          </p>
        </div>

        {/* Channel 1: Real LINE / Telegram Bot (Recommended in Taiwan) */}
        <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#111111] dark:text-white shrink-0" />
              <span className="text-[13px] font-bold text-[#111111] dark:text-white">
                方式一：LINE / Telegram 機器人推播
              </span>
            </div>
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#111111] text-white dark:bg-white dark:text-[#111111] shrink-0">
              最穩定
            </span>
          </div>
          <p className="text-[12px] text-[#515154] dark:text-[#A1A1A6] leading-relaxed">
            台灣投資人最習慣的方式。後端排程在每天 21:30 結算或盤中達標時，直接呼叫 LINE Messaging API 或 Telegram Bot 推訊息到手機，完全不用開著網頁。
          </p>
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#141416] px-3 py-2 text-center text-[11.5px] font-semibold text-[#515154] dark:text-[#D1D1D6] whitespace-nowrap">
              LINE 官方帳號
            </div>
            <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#141416] px-3 py-2 text-center text-[11.5px] font-semibold text-[#515154] dark:text-[#D1D1D6] whitespace-nowrap">
              Telegram 頻道
            </div>
          </div>
        </div>

        {/* Channel 2: Real Browser / iOS PWA Web Push */}
        <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#1C1C1E] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#111111] dark:text-white shrink-0" />
              <span className="text-[13px] font-bold text-[#111111] dark:text-white">
                方式二：加入主畫面（PWA 系統推播）
              </span>
            </div>
            <span className="font-num text-[10.5px] text-[#8E8E93]">
              {notifStatus === 'granted' ? '已授權' : '未開啟'}
            </span>
          </div>
          <p className="text-[12px] text-[#515154] dark:text-[#A1A1A6] leading-relaxed">
            Android Chrome 與電腦瀏覽器可直接授權推播；<strong>iPhone 用戶</strong>只需點 Safari 底部「分享 → 加入主畫面」，從主畫面打開即可接收鎖定畫面推播。
          </p>

          <button
            onClick={handleRequestAndTestNotification}
            className="w-full py-2.5 rounded-xl bg-[#18181B] dark:bg-white text-white dark:text-[#18181B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            立即測試發送本機通知
          </button>

          {testSentMsg && (
            <p className="text-[11.5px] text-[#515154] dark:text-[#D1D1D6] leading-relaxed pt-1">
              {testSentMsg}
            </p>
          )}
        </div>
      </section>

      {/* 3. Data Update Schedule */}
      <section className="rounded-[24px] minimal-card p-5 space-y-3">
        <h2 className="text-[15px] font-bold text-[#111111] dark:text-white">每日自動更新節奏</h2>
        <div className="space-y-2 text-[12px]">
          {[
            ['09:17–13:07', '證交所即時指數與乖離率（每小時盤中試算）'],
            ['13:52–15:11', '證交所官方收盤價、季線與週線 RSI'],
            ['16:13–18:41', '證交所三大法人買賣超與期交所期權'],
            ['21:37–23:43', '證交所大盤融資餘額定案，鎖定正式狀態'],
          ].map(([time, desc]) => (
            <div key={time} className="flex items-start gap-3">
              <span className="font-num text-[11.5px] font-semibold text-[#111111] dark:text-white w-24 shrink-0">
                {time}
              </span>
              <span className="text-[#6E6E73] dark:text-[#8E8E93]">{desc}</span>
            </div>
          ))}
        </div>
        <div className="text-[11px] text-[#8E8E93] pt-2.5 border-t border-black/[0.05] dark:border-white/[0.06] space-y-1">
          <div>
            指數基準：<span className="font-num text-[#18181B] dark:text-white">{LIVE_DATA.latest.date}</span>
            {LIVE_DATA.session?.label ? `（${LIVE_DATA.session.label}）` : ''}
          </div>
          {LIVE_DATA.session?.chipsDate && (
            <div>
              籌碼 / 融資 / 期權基準：
              <span className="font-num text-[#18181B] dark:text-white">{LIVE_DATA.session.chipsDate}</span> 盤後定案
            </div>
          )}
          <div className="pt-0.5">
            上次同步：{LIVE_DATA.session?.updatedTaipei ?? LIVE_DATA.latest.date}（台北時間）。僅呈現客觀歷史資料統計，不構成任何投資建議。
          </div>
        </div>
      </section>
    </div>
  );
};
