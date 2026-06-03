"use client";
import { ScoreEntry } from "@/lib/api";

interface Props {
  entry: ScoreEntry;
  rank: number;
  total: number;
  top?: boolean;
}

const RANK_TITLE: Record<number, string> = {
  1: "天命所归",
  2: "形神兼备",
  3: "亦可一试",
  4: "仍需修炼",
};

export default function RoleCard({ entry, rank, total, top }: Props) {
  const pct = Math.round(entry.jaccard * 100);
  return (
    <div
      className={[
        "card-enter relative rounded-xl p-4 sm:p-5 transition-all",
        top ? "gold-border gold-glow bg-rice scale-100 sm:scale-105" : "bg-rice/80 border border-gold/30",
      ].join(" ")}
      style={{ animationDelay: `${rank * 90}ms` }}
    >
      <div className="flex items-start gap-3">
        {/* 头像占位 */}
        <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-full bg-rice border-2 border-vermilion overflow-hidden flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/avatar-placeholder.svg" alt={entry.name_cn} className="w-full h-full" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between">
            <h3 className="font-brush text-2xl sm:text-3xl text-vermilion truncate">
              {entry.name_cn}
            </h3>
            <span className="text-xs text-ink/60 font-seal tracking-widest">No.{rank}</span>
          </div>
          <div className="text-xs text-ink/50 italic mb-2">{entry.name_en}</div>
          <div className="flex items-center gap-2 mb-2">
            <span className="seal text-xs">{RANK_TITLE[rank] || "参考"}</span>
            <span className="text-vermilion font-seal text-xl">{pct}<span className="text-sm">%</span></span>
          </div>
        </div>
      </div>

      {/* 进度条 */}
      <div className="mt-2 h-2 rounded-full bg-ink/10 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-vermilion to-gold"
          style={{ width: `${pct}%`, transition: "width 800ms ease-out" }}
        />
      </div>

      {/* 交集 */}
      {entry.intersection.length > 0 && (
        <div className="mt-3 text-xs text-ink/70">
          <span className="text-vermilion font-seal">命中特征：</span>
          {entry.intersection.join("、")}
        </div>
      )}
    </div>
  );
}
