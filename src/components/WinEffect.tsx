import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { FireworksEngine } from '@/utils/fireworks';

export default function WinEffect() {
  const phase = useGameStore(s => s.phase);
  const winner = useGameStore(s => s.winner);
  const playerColor = useGameStore(s => s.playerColor);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FireworksEngine | null>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (phase === 'finished' && winner) {
      // 初始化引擎（canvas 此时才渲染）
      if (canvasRef.current && !engineRef.current) {
        engineRef.current = new FireworksEngine(canvasRef.current);
      }

      // 100ms后开始烟花
      const t1 = setTimeout(() => {
        engineRef.current?.start();
      }, 100);

      // 1100ms后弹出提示
      const t2 = setTimeout(() => {
        setShowModal(true);
      }, 1100);

      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    } else {
      setShowModal(false);
      if (engineRef.current) {
        engineRef.current.stop();
      }
    }
  }, [phase, winner]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      engineRef.current?.stop();
    };
  }, []);

  const handleNewGame = () => {
    setShowModal(false);
    engineRef.current?.stop();
    engineRef.current = null;

    const state = useGameStore.getState();
    // AI赢了且连败达到3次 → 触发彩蛋面板
    if (state.winner && state.winner !== state.playerColor && state.consecutiveLosses >= 3) {
      useGameStore.setState({ easterEggActive: true, consecutiveLosses: 0 });
    } else {
      state.resetGame();
    }
  };

  if (phase !== 'finished' || !winner) return null;

  const isPlayerWin = winner === playerColor;
  const winText = isPlayerWin ? '你赢了！' : 'AI 赢了！';

  return (
    <>
      {/* 烟花 Canvas 层 */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-50"
        style={{ width: '100vw', height: '100vh' }}
      />

      {/* 胜利弹窗 - 遮罩半透明确保烟花隐约可见 */}
      {showModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.3)' }} />
          <div className="relative bg-white/95 backdrop-blur rounded-2xl shadow-2xl p-6 md:p-8 flex flex-col items-center gap-4 animate-bounce-in w-[85vw] max-w-sm" style={{ maxWidth: 380 }}>
            <span className="text-6xl">{isPlayerWin ? '🎉' : '😅'}</span>
            <h2 className={`text-3xl font-bold ${isPlayerWin ? 'text-amber-700' : 'text-red-600'}`}>
              {winText}
            </h2>
            <p className="text-gray-500 text-sm">
              {isPlayerWin ? '恭喜！你击败了AI！' : 'AI技高一筹，再试一次吧！'}
            </p>
            <button
              onClick={handleNewGame}
              className="mt-2 px-8 py-3 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-xl shadow-lg hover:shadow-xl active:scale-95 transition-all duration-200"
            >
              再来一局
            </button>
          </div>
        </div>
      )}
    </>
  );
}
