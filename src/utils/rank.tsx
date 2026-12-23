import React from "react";

export const getStatusRank = (val: number | undefined): string => {
  if (val === undefined) return "-";
  if (val >= 90) return "S";
  if (val >= 80) return "A";
  if (val >= 70) return "B";
  if (val >= 60) return "C";
  if (val >= 50) return "D";
  if (val >= 40) return "E";
  if (val >= 20) return "F";
  if (val >= 1) return "G";
  return "G";
};

export const renderColoredRank = (rank: string): React.ReactNode => {
  if (!rank || rank === "-") return <span className="text-gray-500 font-bold font-mono">-</span>;

  let colorClass = "text-gray-400";
  let glowClass = "";

  if (rank === "S") {
    colorClass = "text-amber-400 font-black";
    glowClass = "drop-shadow-[0_0_3px_rgba(250,204,21,0.65)]";
  } else if (rank === "A") {
    colorClass = "text-rose-400 font-black";
  } else if (rank === "B") {
    colorClass = "text-orange-400 font-extrabold";
  } else if (rank === "C") {
    colorClass = "text-yellow-300 font-bold";
  } else if (rank === "D") {
    colorClass = "text-emerald-400 font-semibold";
  } else if (rank === "E") {
    colorClass = "text-sky-400 font-medium";
  } else if (rank === "F") {
    colorClass = "text-slate-400";
  } else if (rank === "G") {
    colorClass = "text-slate-500";
  }

  return (
    <span className={`${colorClass} ${glowClass} font-mono tracking-wide`}>
      {rank}
    </span>
  );
};

export const getLogEntryColorClass = (type: string, result: string): string => {
  if (type === "strategy" || result.includes("作戦")) return "text-purple-300 border-purple-900/40";
  if (type === "error" || result.includes("エラー")) return "text-rose-300 border-rose-900/40";
  if (result.includes("本塁打") || result.includes("ホームラン")) return "text-orange-300 border-orange-900/40";
  if (result.includes("三振") || result.includes("アウト")) return "text-slate-400 border-slate-800/40";
  if (result.includes("安打") || result.includes("ヒット")) return "text-lime-300 border-lime-900/40";
  if (result.includes("得点") || result.includes("打点") || result.includes("サヨナラ")) return "text-yellow-300 border-yellow-900/40";
  if (result.includes("盗塁")) return "text-cyan-300 border-cyan-900/40";
  if (result.includes("四球") || result.includes("死球")) return "text-green-300 border-green-900/40";
  return "text-gray-300 border-gray-800/40";
};
