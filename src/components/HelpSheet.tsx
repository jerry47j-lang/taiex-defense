import React, { useState } from 'react';
import { HELP_TOPICS } from '../data/realMarket';
import { ArrowRight, Check, HelpCircle, X } from 'lucide-react';

interface HelpSheetProps {
  topicKey: string | null;
  onClose: () => void;
}

export const HelpSheet: React.FC<HelpSheetProps> = ({ topicKey, onClose }) => {
  const topic = topicKey ? HELP_TOPICS[topicKey] : null;
  if (!topic) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[390px] rounded-[26px] bg-white dark:bg-[#1C1C1E] border border-black/10 dark:border-white/10 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#18181B] dark:text-white shrink-0" />
            <h3 className="text-[15px] font-bold text-[#18181B] dark:text-white">
              {topic.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#A1A1A6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-[13px] leading-relaxed">
          <div className="rounded-2xl bg-[#F5F4F0] dark:bg-[#242730] p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-[#71717A] dark:text-[#A1A1AA]">
              這是什麼？
            </div>
            <p className="text-[#18181B] dark:text-white/90">{topic.what}</p>
          </div>

          <div className="rounded-2xl bg-[#F5F4F0] dark:bg-[#242730] p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-[#71717A] dark:text-[#A1A1AA]">
              怎麼幫我做決定？
            </div>
            <p className="text-[#18181B] dark:text-white/90">{topic.howToUse}</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-[#18181B] dark:bg-white text-white dark:text-[#18181B] text-xs font-semibold cursor-pointer"
        >
          我懂了
        </button>
      </div>
    </div>
  );
};

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
}

const NumAccent: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="font-num font-bold text-[#D94E34] dark:text-[#F27457]">{children}</span>
);

const GUIDE_STEPS: {
  stepNum: number;
  title: React.ReactNode;
  content: React.ReactNode;
}[] = [
  {
    stepNum: 1,
    title: <>大跌不敢買、大漲不敢追？</>,
    content: (
      <p className="text-[13.5px] text-[#52525B] dark:text-[#C4C7D0] leading-relaxed">
        新聞每天喊崩盤或創高，憑感覺進出最容易買高賣低。
        <br />
        <br />
        <strong className="text-[#18181B] dark:text-white">台股轉折王</strong>
        每天用客觀數據幫你判斷區間，直接告訴你：今天該等、該分批買、還是先別追高。
      </p>
    ),
  },
  {
    stepNum: 2,
    title: (
      <>
        看懂 <NumAccent>6</NumAccent> 項恐慌條件就夠了
      </>
    ),
    content: (
      <div className="space-y-3 text-[13px] text-[#52525B] dark:text-[#C4C7D0] leading-relaxed">
        <p>
          每天自動檢查：融資大減、季線乖離、外資大賣、維持率、週線超賣、美股恐慌。
        </p>
        <div className="rounded-2xl bg-[#F5F4F0] dark:bg-[#242730] p-3.5 space-y-2 text-[12.5px]">
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D94E34] dark:bg-[#F27457] mt-1.5 shrink-0" />
            <span>
              符合 <NumAccent>2</NumAccent> 項以上＝進入歷史恐慌便宜區間
            </span>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] mt-1.5 shrink-0" />
            <span>
              低點反彈逾 <NumAccent>12%</NumAccent> 或過熱＝提醒先別追高
            </span>
          </div>
        </div>
      </div>
    ),
  },
  {
    stepNum: 3,
    title: (
      <>
        <NumAccent>4</NumAccent> 個分頁，動線很單純
      </>
    ),
    content: (
      <div className="space-y-2 text-[12.5px] text-[#52525B] dark:text-[#C4C7D0] leading-relaxed">
        <div className="space-y-1.5">
          <div>
            <strong className="text-[#18181B] dark:text-white">大盤</strong>：
            <NumAccent>3</NumAccent> 秒看今日結論，拖曳曲線回看歷史。
          </div>
          <div>
            <strong className="text-[#18181B] dark:text-white">實證</strong>：看{' '}
            <NumAccent>8</NumAccent> 次股災 K 線、國安基金進場點位與籌碼。
          </div>
          <div>
            <strong className="text-[#18181B] dark:text-white">試算</strong>
            ：先算最慘浮虧，真正下跌才抱得住。
          </div>
          <div>
            <strong className="text-[#18181B] dark:text-white">計畫</strong>
            ：預寫大跌備忘與設定通知管道。
          </div>
        </div>
        <p className="text-[11.5px] text-[#8E8E93] pt-1.5">
          小提示：底部透明玻璃列可直接左右滑動切換分頁。
        </p>
      </div>
    ),
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ open, onClose }) => {
  const [step, setStep] = useState(0);
  if (!open) return null;
  const current = GUIDE_STEPS[step];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[395px] rounded-[28px] bg-white dark:bg-[#1A1D24] border border-black/10 dark:border-white/12 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-num font-bold text-[#71717A] dark:text-[#A1A1AA]">
            <NumAccent>{current.stepNum}</NumAccent> / {GUIDE_STEPS.length}
          </span>
          <button
            onClick={onClose}
            className="text-[#8E8E93] hover:text-[#18181B] dark:hover:text-white cursor-pointer"
          >
            跳過
          </button>
        </div>

        <div className="space-y-3.5 min-h-[176px]">
          <h2 className="text-[19px] font-bold text-[#18181B] dark:text-white leading-snug">
            {current.title}
          </h2>
          {current.content}
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-1.5">
            {GUIDE_STEPS.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setStep(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === step
                    ? 'w-5 bg-[#D94E34] dark:bg-[#F27457]'
                    : 'w-1.5 bg-black/15 dark:bg-white/20'
                }`}
              />
            ))}
          </div>

          {step < GUIDE_STEPS.length - 1 ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] dark:bg-white text-white dark:text-[#18181B] text-xs font-semibold cursor-pointer"
            >
              下一步
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={() => {
                setStep(0);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] dark:bg-white text-white dark:text-[#18181B] text-xs font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              開始看大盤
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
