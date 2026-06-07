import { useEffect, useState } from 'react';
import { useGameStore } from '@/store/gameStore';

export default function DrawCat() {
  const phase = useGameStore(s => s.phase);
  const isDraw = useGameStore(s => s.isDraw);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (phase === 'finished' && isDraw) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
      }, 3000);
      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [phase, isDraw]);

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 md:bottom-6 right-4 md:right-6 z-50 animate-slide-up w-[85vw] max-w-xs">
      <div className="bg-white/95 backdrop-blur rounded-2xl shadow-xl px-4 md:px-5 py-3 flex items-center gap-2 md:gap-3 border border-amber-200">
        <span className="text-3xl">😺</span>
        <span className="text-amber-800 font-medium text-sm whitespace-nowrap">
          平局也是一种缘分喵~
        </span>
      </div>
    </div>
  );
}
