import React, { useEffect, useRef } from 'react';
import { PlayLogRow } from '../types/baseball';
import { motion, AnimatePresence } from 'motion/react';

interface PlayLogProps {
  logs: PlayLogRow[];
}

export const PlayLog: React.FC<PlayLogProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 rounded-lg border border-slate-700 shadow-xl overflow-hidden">
      <div className="bg-slate-800 px-4 py-2 border-b border-slate-700 flex justify-between items-center">
        <h3 className="font-bold text-sm text-blue-400 uppercase tracking-wider">Play-by-Play Log</h3>
        <span className="text-[10px] bg-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded border border-blue-500/30">LIVE</span>
      </div>
      
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-2 space-y-1 scroll-smooth font-mono text-xs">
        <AnimatePresence initial={false}>
          {logs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500 italic">
              待機中...
            </div>
          ) : (
            logs.map((log, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="border-l-2 border-blue-500 pl-3 py-1 bg-slate-800/50 rounded-r hover:bg-slate-800 transition-colors"
              >
                <div className="flex justify-between items-center mb-0.5">
                  <span className="text-[10px] font-bold text-blue-300">
                    {log.inning}回{log.isTop ? '表' : '裏'}
                  </span>
                  <span className="text-[10px] text-slate-500">{log.score}</span>
                </div>
                <div className="text-slate-200">
                  <span className="text-blue-400 font-bold mr-1 tracking-tighter">{log.batter}</span>
                  <span>{log.result}</span>
                </div>
                <div className="text-[9px] text-slate-500 mt-0.5 flex gap-2">
                  <span>OUT: {log.outs}</span>
                  <span>塁: {log.baseState}</span>
                </div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
