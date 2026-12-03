import React, { useState } from 'react';
import { ConditionEval } from '../data/realMarket';
import { Check, Copy, Download, X } from 'lucide-react';

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  date: string;
  price: number;
  pct: number;
  shortTag: string;
  metCount: number;
  items: ConditionEval[];
}

export const ShareSheet: React.FC<ShareSheetProps> = ({
  open,
  onClose,
  date,
  price,
  pct,
  shortTag,
  metCount,
  items,
}) => {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  if (!open) return null;

  const summaryText = `台股轉折王｜透視恐慌轉折區（${date}）
加權指數 ${price.toLocaleString()} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)
目前狀態：${shortTag}（6 項恐慌指標符合 ${metCount} 項）`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      // ignore
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clean Swiss Editorial Monochrome Card
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.fillStyle = '#6E6E73';
    ctx.font = '600 26px Inter, sans-serif';
    ctx.fillText(`TAIEX · ${date}`, 88, 120);

    ctx.fillStyle = '#111111';
    ctx.font = '700 112px monospace';
    ctx.fillText(price.toLocaleString('en-US', { minimumFractionDigits: 2 }), 88, 275);

    ctx.fillStyle = '#111111';
    ctx.font = '600 36px "Noto Sans TC", sans-serif';
    ctx.fillText(`${shortTag}  ·  恐慌條件符合 ${metCount} / 6 項`, 88, 355);

    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(88, 420);
    ctx.lineTo(992, 420);
    ctx.stroke();

    items.forEach((it, idx) => {
      const y = 510 + idx * 108;
      ctx.fillStyle = '#111111';
      ctx.font = '500 30px "Noto Sans TC", sans-serif';
      ctx.fillText(it.name, 88, y);

      ctx.fillStyle = '#111111';
      ctx.font = '600 30px monospace';
      ctx.fillText(`${it.value}${it.unit}`, 620, y);

      ctx.fillStyle = it.met ? '#111111' : '#8E8E93';
      ctx.font = '600 26px "Noto Sans TC", sans-serif';
      ctx.fillText(it.met ? '✓ 符合' : it.gapText, 840, y);

      ctx.strokeStyle = 'rgba(0,0,0,0.06)';
      ctx.beginPath();
      ctx.moveTo(88, y + 36);
      ctx.lineTo(992, y + 36);
      ctx.stroke();
    });

    ctx.fillStyle = '#8E8E93';
    ctx.font = '400 22px "Noto Sans TC", sans-serif';
    ctx.fillText('資料來源：TWSE / TAIFEX / CBOE 公開行情，僅供歷史統計參考', 88, 1260);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `taiex-${date}.png`;
    a.click();
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[390px] rounded-[28px] bg-white dark:bg-[#1C1C1E] border border-black/10 dark:border-white/10 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-[#111111] dark:text-white">分享今日摘要卡</span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#6E6E73] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F5F5F7] dark:bg-[#111113] border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-3">
          <div className="flex justify-between text-[11px] font-num text-[#6E6E73] dark:text-[#8E8E93]">
            <span>TAIEX</span>
            <span>{date}</span>
          </div>
          <div>
            <div className="font-num text-3xl font-bold text-[#111111] dark:text-white">
              {price.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
            <div className="text-xs text-[#515154] dark:text-[#A1A1A6] mt-1">
              {shortTag} · 恐慌條件符合 {metCount} / 6 項
            </div>
          </div>
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
            {items.map((it) => (
              <div key={it.id} className="flex justify-between">
                <span className="text-[#6E6E73] dark:text-[#8E8E93]">{it.shortName}</span>
                <span
                  className={`font-num ${
                    it.met
                      ? 'text-[#111111] dark:text-white font-bold'
                      : 'text-[#8E8E93]'
                  }`}
                >
                  {it.value}
                  {it.unit}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={handleDownload}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-xs font-semibold cursor-pointer"
          >
            {downloaded ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {downloaded ? '已下載圖片' : '儲存圖卡'}
          </button>
          <button
            onClick={handleCopy}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#111111] dark:text-white text-xs font-semibold cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? '已複製文字' : '複製文字'}
          </button>
        </div>
      </div>
    </div>
  );
};
