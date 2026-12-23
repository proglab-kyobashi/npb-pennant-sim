import React from 'react';
import { motion } from 'motion/react';
import { BaseState } from '../types/baseball';

interface DiamondProps {
  bases: BaseState;
  outs: number;
}

export const Diamond: React.FC<DiamondProps> = ({ bases, outs }) => {
  return (
    <div className="relative w-64 h-64 mx-auto bg-emerald-800 rounded-lg shadow-inner overflow-hidden border-4 border-emerald-950">
      {/* Field Lines */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-40 h-40 border-2 border-white/30 rotate-45 transform"></div>
      </div>

      {/* Bases */}
      {/* 1st Base */}
      <motion.div 
        animate={{ backgroundColor: bases.first ? "#4ade80" : "#d1d5db", scale: bases.first ? 1.2 : 1 }}
        className="absolute right-8 top-1/2 -translate-y-1/2 w-6 h-6 rotate-45 border-2 border-white/50"
      />
      {/* 2nd Base */}
      <motion.div 
        animate={{ backgroundColor: bases.second ? "#4ade80" : "#d1d5db", scale: bases.second ? 1.2 : 1 }}
        className="absolute top-8 left-1/2 -translate-x-1/2 w-6 h-6 rotate-45 border-2 border-white/50"
      />
      {/* 3rd Base */}
      <motion.div 
        animate={{ backgroundColor: bases.third ? "#4ade80" : "#d1d5db", scale: bases.third ? 1.2 : 1 }}
        className="absolute left-8 top-1/2 -translate-y-1/2 w-6 h-6 rotate-45 border-2 border-white/50"
      />
      {/* Home Plate */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-6 h-6 bg-white border-2 border-gray-400 rotate-45" />

      {/* Outs Display */}
      <div className="absolute bottom-2 left-2 flex gap-1 items-center">
        <span className="text-white font-bold text-xs mr-1">O</span>
        {[0, 1, 2].map(i => (
          <div 
            key={i}
            className={`w-3 h-3 rounded-full border border-white/50 ${i < outs ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]' : 'bg-gray-700'}`}
          />
        ))}
      </div>
    </div>
  );
};
