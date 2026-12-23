import { useState, useCallback, useRef, useEffect } from 'react';
import { Team, BaseState, PlayLogRow, GameStatus } from '../types/baseball';

const DEFAULT_INNINGS = 9;
const MAX_INNINGS = 12;

export const useBaseballGame = () => {
  const [inning, setInning] = useState(1);
  const [isTop, setIsTop] = useState(true);
  const [outs, setOuts] = useState(0);
  const [bases, setBases] = useState<BaseState>({ first: false, second: false, third: false });
  const [teamA, setTeamA] = useState<Team>({
    name: "Aチーム",
    batters: Array.from({ length: 9 }, (_, i) => ({ name: `A打者${i + 1}` })),
    score: 0,
    hits: 0,
    errors: 0,
    inningScores: Array(MAX_INNINGS).fill(0),
    batterIndex: 0,
  });
  const [teamB, setTeamB] = useState<Team>({
    name: "Bチーム",
    batters: Array.from({ length: 9 }, (_, i) => ({ name: `B打者${i + 1}` })),
    score: 0,
    hits: 0,
    errors: 0,
    inningScores: Array(MAX_INNINGS).fill(0),
    batterIndex: 0,
  });
  const [status, setStatus] = useState<GameStatus>(GameStatus.PLAYING);
  const [playLog, setPlayLog] = useState<PlayLogRow[]>([]);
  
  // Use status ref to handle stop in auto loop
  const statusRef = useRef(status);
  useEffect(() => { statusRef.current = status; }, [status]);

  const resetBases = () => ({ first: false, second: false, third: false });

  const getBaseString = (b: BaseState) => {
    let s = "";
    if (b.third) s += "三";
    if (b.second) s += "二";
    if (b.first) s += "一";
    return s || "なし";
  };

  const step = useCallback(() => {
    if (statusRef.current === GameStatus.GAME_OVER) return;

    let currentTeam = isTop ? teamA : teamB;
    let otherTeam = isTop ? teamB : teamA;
    const batter = currentTeam.batters[currentTeam.batterIndex];
    
    let resultLog = "";
    let runsScored = 0;
    let newOuts = outs;
    let newBases = { ...bases };
    let newHits = currentTeam.hits;
    let isWalkOff = false;

    const rand = Math.random();

    // Logic based on the user's Python code
    if (rand < 0.12 && newOuts <= 1 && newBases.first) {
      // Ground into Double Play
      newOuts += 2;
      newBases.first = false;
      if (newBases.third) {
        // In user logic third was handled differently but usually 1 out scores on 6-4-3?
        // Staying close to User's Python logic
        if (!newBases.second) {
          // 2-6-3 style from Python
          newBases.third = false;
          resultLog = `${batter.name} ホーム併殺！！（2-6-3）`;
        } else {
          resultLog = `${batter.name} 併殺打！（6-4-3）`;
        }
      } else {
        resultLog = `${batter.name} 併殺打！（6-4-3）`;
      }
    } else if (rand < 0.7) {
      // Out
      newOuts += 1;
      resultLog = `${batter.name} アウト！`;
    } else if (rand < 0.88) {
      // Single
      newHits += 1;
      runsScored = newBases.third ? 1 : 0;
      newBases = {
        third: newBases.second,
        second: newBases.first,
        first: true
      };
      resultLog = `${batter.name} ヒット！`;
    } else if (rand < 0.94) {
      // Double
      newHits += 1;
      runsScored = (newBases.third ? 1 : 0) + (newBases.second ? 1 : 0);
      newBases = {
        third: newBases.first,
        second: true,
        first: false
      };
      resultLog = `${batter.name} 二塁打！`;
    } else if (rand < 0.96) {
      // Triple
      newHits += 1;
      runsScored = (newBases.first ? 1 : 0) + (newBases.second ? 1 : 0) + (newBases.third ? 1 : 0);
      newBases = { first: false, second: false, third: true };
      resultLog = `${batter.name} 三塁打！！！`;
    } else {
      // Homerun
      newHits += 1;
      runsScored = 1 + (newBases.first ? 1 : 0) + (newBases.second ? 1 : 0) + (newBases.third ? 1 : 0);
      newBases = { first: false, second: false, third: false };
      resultLog = `${batter.name} ホームラン！！！`;
    }

    // Update Team Score
    const updatedInningScores = [...currentTeam.inningScores];
    updatedInningScores[inning - 1] += runsScored;
    const newTotalScore = currentTeam.score + runsScored;

    // Check Walk-off
    if (inning >= 9 && !isTop) {
      if (newTotalScore > otherTeam.score) {
        setStatus(GameStatus.GAME_OVER);
        resultLog += " → サヨナラゲーム！！";
        isWalkOff = true;
      }
    }

    // Advance Batter Index
    const nextBatterIndex = (currentTeam.batterIndex + 1) % 9;

    let nextInning = inning;
    let nextIsTop = isTop;
    let finalOuts = newOuts;
    let finalBases = newBases;

    // Check for 3 outs or inning transition
    if (!isWalkOff && newOuts >= 3) {
      finalOuts = 0;
      finalBases = resetBases();

      // End of Top 9th?
      if (inning >= 9 && isTop) {
        if (teamB.score > newTotalScore) { // Team B leads after Top finishes
          setStatus(GameStatus.GAME_OVER);
          resultLog += " (ゲームセット！)";
        }
      }

      // End of Bottom?
      if (!isTop) {
        if (inning >= 12) {
          setStatus(GameStatus.GAME_OVER);
          resultLog += " (12回引き分け)";
        } else if (inning >= 9 && newTotalScore !== teamA.score) {
          setStatus(GameStatus.GAME_OVER);
          resultLog += " (ゲームセット！)";
        }
        
        if (statusRef.current !== GameStatus.GAME_OVER) {
          nextInning = Math.min(MAX_INNINGS, inning + 1);
        }
      }

      nextIsTop = !isTop;
    }

    // Update States
    if (isTop) {
      setTeamA({
        ...teamA,
        score: newTotalScore,
        hits: newHits,
        inningScores: updatedInningScores,
        batterIndex: nextBatterIndex
      });
    } else {
      setTeamB({
        ...teamB,
        score: newTotalScore,
        hits: newHits,
        inningScores: updatedInningScores,
        batterIndex: nextBatterIndex
      });
    }

    setOuts(finalOuts);
    setBases(finalBases);
    setInning(nextInning);
    setIsTop(nextIsTop);

    // Save Log
    const logEntry: PlayLogRow = {
      inning,
      isTop,
      batter: batter.name,
      result: resultLog,
      outs: newOuts,
      baseState: getBaseString(newBases),
      score: isTop ? `${newTotalScore}-${teamB.score}` : `${teamA.score}-${newTotalScore}`
    };
    setPlayLog(prev => [...prev, logEntry]);

    return resultLog;
  }, [inning, isTop, outs, bases, teamA, teamB, status]);

  const resetGame = () => {
    setInning(1);
    setIsTop(true);
    setOuts(0);
    setBases(resetBases());
    setTeamA(prev => ({
      ...prev,
      score: 0,
      hits: 0,
      errors: 0,
      inningScores: Array(MAX_INNINGS).fill(0),
      batterIndex: 0,
    }));
    setTeamB(prev => ({
      ...prev,
      score: 0,
      hits: 0,
      errors: 0,
      inningScores: Array(MAX_INNINGS).fill(0),
      batterIndex: 0,
    }));
    setStatus(GameStatus.PLAYING);
    setPlayLog([]);
  };

  return {
    inning,
    isTop,
    outs,
    bases,
    teamA,
    teamB,
    status,
    playLog,
    step,
    resetGame
  };
};
