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
            <HelpCircle className="w-4 h-4 text-[#111111] dark:text-white shrink-0" />
            <h3 className="text-[15px] font-bold text-[#111111] dark:text-white">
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
          <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E]/70 p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#8E8E93]">
              這是什麼？
            </div>
            <p className="text-[#111111] dark:text-white/90">{topic.what}</p>
          </div>

          <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E]/70 p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#8E8E93]">
              怎麼幫我做決定？
            </div>
            <p className="text-[#111111] dark:text-white/90">{topic.howToUse}</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-xs font-semibold cursor-pointer"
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

const GUIDE_STEPS = [
  {
    eyebrow: '1 / 3',
    title: '大跌不敢買、大漲不敢追？',
    body: '新聞每天喊崩盤或創高，憑感覺進出最容易買高賣低。這個工具每天幫你檢查台股最關鍵的客觀數字，直接告訴你：今天該等、該分批買、還是先別追高。',
  },
  {
    eyebrow: '2 / 3',
    title: '看懂 6 項恐慌條件就夠了',
    body: '我們每天自動檢查：融資大減、季線乖離、外資大賣、維持率、週線超賣、美股恐慌。\n\n• 符合 2 項以上＝進入歷史恐慌便宜區\n• 低點反彈超過 12% 或過熱＝提醒你別追高',
  },
  {
    eyebrow: '3 / 3',
    title: '4 個分頁，動線很單純',
    body: '• 大盤：3 秒看今天結論，拖曳曲線回看歷史。\n• 實證：看 2008 至今 8 次股災實際 K 線與籌碼。\n• 試算：先算最慘浮虧，大跌才抱得住。\n• 計畫：預寫大跌備忘與設定通知管道。\n\n提示：底部懸浮玻璃列可以直接左右滑動切換分頁。',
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
        className="w-full max-w-[395px] rounded-[28px] bg-white dark:bg-[#1C1C1E] border border-black/10 dark:border-white/10 p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between text-xs text-[#8E8E93]">
          <span className="font-num font-semibold">{current.eyebrow}</span>
          <button onClick={onClose} className="hover:text-[#111111] dark:hover:text-white cursor-pointer">
            跳過
          </button>
        </div>

        <div className="space-y-3 min-h-[168px]">
          <h2 className="text-[19px] font-bold text-[#111111] dark:text-white leading-snug">
            {current.title}
          </h2>
          <p className="text-[13px] text-[#515154] dark:text-[#A1A1A6] leading-relaxed whitespace-pre-line">
            {current.body}
          </p>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-1.5">
            {GUIDE_STEPS.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setStep(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === step
                    ? 'w-5 bg-[#111111] dark:bg-white'
                    : 'w-1.5 bg-black/15 dark:bg-white/20'
                }`}
              />
            ))}
          </div>

          {step < GUIDE_STEPS.length - 1 ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-xs font-semibold cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-xs font-semibold cursor-pointer"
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
