import React from 'react';
import { Team } from '../types/baseball';

interface ScoreboardProps {
  inning: number;
  isTop: boolean;
  teamA: Team;
  teamB: Team;
  gameStatus: string;
}

export const Scoreboard: React.FC<ScoreboardProps> = ({ inning, isTop, teamA, teamB, gameStatus }) => {
  const displayInnings = Math.max(9, inning);
  const inningsArray = Array.from({ length: displayInnings }, (_, i) => i + 1);

  return (
    <div className="bg-black text-white p-4 rounded-lg border-4 border-gray-700 shadow-2xl font-mono overflow-x-auto">
      <table className="w-full text-center border-collapse">
        <thead>
          <tr className="border-b border-gray-800">
            <th className="px-2 py-1 text-left">TEAM</th>
            {inningsArray.map(i => (
              <th key={i} className={`px-2 py-1 min-w-[30px] ${i === inning ? 'text-yellow-400 bg-gray-900' : 'text-gray-400'}`}>
                {i}
              </th>
            ))}
            <th className="px-2 py-1 text-red-500 border-l border-gray-800">R</th>
            <th className="px-2 py-1 text-gray-400">H</th>
            <th className="px-2 py-1 text-gray-400">E</th>
          </tr>
        </thead>
        <tbody>
          <tr className={`border-b border-gray-900 ${isTop && gameStatus === 'PLAYING' ? 'bg-blue-900/30' : ''}`}>
            <td className="px-2 py-2 text-left font-bold">{teamA.name}</td>
            {inningsArray.map((i, idx) => {
              const score = teamA.inningScores[idx];
              const isCurrent = isTop && i === inning && gameStatus === 'PLAYING';
              return (
                <td key={i} className={`px-2 py-2 ${isCurrent ? 'bg-yellow-400 text-black font-bold' : ''}`}>
                  {idx < inning || (idx === inning - 1 && isTop) ? score : ''}
                </td>
              );
            })}
            <td className="px-2 py-2 font-bold text-red-500 border-l border-gray-800 bg-gray-900">{teamA.score}</td>
            <td className="px-2 py-2">{teamA.hits}</td>
            <td className="px-2 py-2">{teamA.errors}</td>
          </tr>
          <tr className={`${!isTop && gameStatus === 'PLAYING' ? 'bg-blue-900/30' : ''}`}>
            <td className="px-2 py-2 text-left font-bold">{teamB.name}</td>
            {inningsArray.map((i, idx) => {
              const score = teamB.inningScores[idx];
              const isCurrent = !isTop && i === inning && gameStatus === 'PLAYING';
              const isFinished = (idx < inning - 1) || (idx === inning - 1 && !isTop) || gameStatus === 'GAME_OVER';
              
              let display = isFinished ? score : '';
              
              // Walk-off indicator
              if (gameStatus === 'GAME_OVER' && idx === inning - 1 && i >= 9 && teamB.score > teamA.score && !isTop) {
                 if (score > 0) display = `${score}x`;
                 else display = 'x';
              }

              return (
                <td key={i} className={`px-2 py-2 ${isCurrent ? 'bg-yellow-400 text-black font-bold' : ''}`}>
                  {display}
                </td>
              );
            })}
            <td className="px-2 py-2 font-bold text-red-500 border-l border-gray-800 bg-gray-900">{teamB.score}</td>
            <td className="px-2 py-2">{teamB.hits}</td>
            <td className="px-2 py-2">{teamB.errors}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};
