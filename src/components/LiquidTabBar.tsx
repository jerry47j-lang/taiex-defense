import React, { useEffect, useRef, useState } from 'react';
import { motion, useSpring, useTransform, useVelocity } from 'framer-motion';
import { BookmarkCheck, History, SlidersHorizontal, TrendingUp } from 'lucide-react';

export type TabId = 'market' | 'history' | 'sim' | 'plan';

const ITEMS: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'market', label: '大盤', icon: TrendingUp },
  { id: 'history', label: '實證', icon: History },
  { id: 'sim', label: '試算', icon: SlidersHorizontal },
  { id: 'plan', label: '計畫', icon: BookmarkCheck },
];

interface LiquidTabBarProps {
  activeTab: TabId;
  onChange: (id: TabId) => void;
  wideMode: boolean;
}

export const LiquidTabBar: React.FC<LiquidTabBarProps> = ({
  activeTab,
  onChange,
  wideMode,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [trackW, setTrackW] = useState(356);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const activeIndex = ITEMS.findIndex((i) => i.id === activeTab);
  const pad = 6;
  const innerW = Math.max(200, trackW - pad * 2);
  const slotW = innerW / ITEMS.length;

  // Critically damped optical liquid physics (smooth glide, zero shaky bounce)
  const pillX = useSpring(activeIndex * slotW, {
    stiffness: 430,
    damping: 40,
    mass: 0.85,
  });

  // Velocity-driven Liquid Water-Droplet Squash & Stretch while gliding!
  const velocityX = useVelocity(pillX);
  const stretchX = useTransform(velocityX, [-1200, 0, 1200], [1.14, 1, 1.14]);
  const squashY = useTransform(velocityX, [-1200, 0, 1200], [0.92, 1, 0.92]);
  const smoothScaleX = useSpring(stretchX, { stiffness: 360, damping: 32 });
  const smoothScaleY = useSpring(squashY, { stiffness: 360, damping: 32 });

  useEffect(() => {
    const measure = () => {
      if (trackRef.current) setTrackW(trackRef.current.clientWidth);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [wideMode]);

  useEffect(() => {
    if (!isDragging) {
      pillX.set(activeIndex * slotW);
    }
  }, [activeIndex, slotW, isDragging, pillX]);

  const updateFromClientX = (clientX: number) => {
    if (!trackRef.current) return 0;
    const rect = trackRef.current.getBoundingClientRect();
    const relX = clientX - rect.left - pad - slotW / 2;
    const clamped = Math.max(0, Math.min(innerW - slotW, relX));
    pillX.set(clamped);
    const idx = Math.max(0, Math.min(ITEMS.length - 1, Math.round(clamped / slotW)));
    setHoverIdx(idx);
    return idx;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const idx = updateFromClientX(e.clientX);
    setIsDragging(false);
    setHoverIdx(null);
    pillX.set(idx * slotW);
    if (ITEMS[idx].id !== activeTab) {
      onChange(ITEMS[idx].id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const highlightedIdx = isDragging && hoverIdx !== null ? hoverIdx : activeIndex;

  return (
    <nav
      aria-label="主導覽"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full px-4 pb-4 pt-1 pointer-events-none"
    >
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          setIsDragging(false);
          setHoverIdx(null);
          pillX.set(activeIndex * slotW);
        }}
        className={`relative mx-auto pointer-events-auto rounded-full liquid-dock-shell p-[6px] grid grid-cols-4 select-none touch-none cursor-grab active:cursor-grabbing ${
          wideMode ? 'max-w-[388px]' : 'max-w-[360px]'
        }`}
      >
        {/* True Optical Transparent Liquid Glass Droplet with SDF Convex Rim + Squash & Stretch */}
        <motion.div
          style={{
            x: pillX,
            width: slotW,
            scaleX: smoothScaleX,
            scaleY: smoothScaleY,
          }}
          animate={{
            scale: isDragging ? 1.12 : 1,
          }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className={`absolute top-[5px] bottom-[5px] left-[6px] rounded-full pointer-events-none z-0 transition-shadow duration-150 ${
            isDragging ? 'liquid-lens-active' : 'liquid-lens'
          }`}
        >
          {/* Specular top curved glass reflection arc */}
          <div className="absolute inset-x-3 top-[1.5px] h-[1px] rounded-full bg-gradient-to-r from-transparent via-white/95 to-transparent opacity-90" />
        </motion.div>

        {ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const isFocus = highlightedIdx === idx;
          return (
            <button
              key={item.id}
              type="button"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onChange(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="relative z-10 flex flex-col items-center justify-center py-2 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-black/20 dark:focus-visible:ring-white/30"
            >
              <Icon
                className={`w-[17px] h-[17px] transition-all duration-150 ${
                  isFocus
                    ? 'text-[#18181B] dark:text-white scale-110'
                    : 'text-[#8E8E93] dark:text-white/45'
                }`}
                strokeWidth={isFocus ? 2.3 : 1.75}
              />
              <span
                className={`text-[10.5px] mt-0.5 transition-colors duration-150 ${
                  isFocus
                    ? 'font-bold text-[#18181B] dark:text-white'
                    : 'font-medium text-[#8E8E93] dark:text-white/45'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
