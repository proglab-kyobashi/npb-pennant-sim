import React from 'react';
import { Play, Pause, RotateCcw, FastForward, Download } from 'lucide-react';
import { GameStatus } from '../types/baseball';

interface ControlPanelProps {
  onNext: () => void;
  onAutoToggle: () => void;
  onReset: () => void;
  onDownload: () => void;
  isAuto: boolean;
  status: GameStatus;
  speed: number;
  setSpeed: (s: number) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({ 
  onNext, 
  onAutoToggle, 
  onReset, 
  onDownload,
  isAuto, 
  status,
  speed,
  setSpeed
}) => {
  const isGameOver = status === GameStatus.GAME_OVER;

  return (
    <div className="bg-slate-100 p-4 rounded-xl border border-slate-300 shadow-md flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <button
          onClick={onNext}
          disabled={isGameOver || isAuto}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold transition-all ${
            isGameOver || isAuto
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95 shadow-md hover:shadow-lg'
          }`}
        >
          <Play size={20} />
          <span>次の打席</span>
        </button>

        <button
          onClick={onAutoToggle}
          disabled={isGameOver}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold transition-all ${
            isGameOver
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : isAuto
              ? 'bg-amber-500 text-white hover:bg-amber-600 active:scale-95 shadow-md'
              : 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95 shadow-md'
          }`}
        >
          {isAuto ? <Pause size={20} /> : <FastForward size={20} />}
          <span>{isAuto ? '自動停止' : '自動進行'}</span>
        </button>
      </div>

      <div className="flex items-center gap-6 flex-1 min-w-[200px] justify-center bg-slate-200/50 p-2 rounded-lg">
        <div className="flex flex-col w-full max-w-[150px]">
          <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
             <span>速い</span>
             <span>進行速度(ms)</span>
             <span>遅い</span>
          </div>
          <input
            type="range"
            min="50"
            max="1500"
            step="50"
            value={speed}
            onChange={(e) => setSpeed(parseInt(e.target.value))}
            className="w-full h-2 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-indigo-600"
          />
        </div>
        <div className="flex gap-1">
          {[1, 2, 4].map(mult => (
            <button
              key={mult}
              onClick={() => {
                const base = 500;
                setSpeed(base / mult);
              }}
              className={`text-[10px] px-2 py-1 rounded font-bold transition-colors ${
                Math.round(500 / speed) === mult 
                  ? 'bg-indigo-600 text-white' 
                  : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-50'
              }`}
            >
              {mult}x
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {isGameOver && (
          <button
            onClick={onDownload}
            className="flex items-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-all active:scale-95 shadow-md"
          >
            <Download size={20} />
            <span>CSV出力</span>
          </button>
        )}
        
        <button
          onClick={onReset}
          className="flex items-center gap-2 px-4 py-3 bg-slate-700 text-white rounded-lg font-bold hover:bg-slate-800 transition-all active:scale-95 shadow-md"
        >
          <RotateCcw size={20} />
          <span>リセット</span>
        </button>
      </div>
    </div>
  );
};
