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

// name_cn -> 头像文件名（不含扩展名），与 public/avatars/*.webp 对应
const AVATAR_MAP: Record<string, string> = {
  "孙悟空": "wukong",
  "唐僧": "tangseng",
  "猪八戒": "bajie",
  "沙僧": "shaseng",
  "玉皇大帝": "yuhuangdadi",
  "观音": "guanyin",
  "哪吒": "nezha",
};

export default function RoleCard({ entry, rank, total, top }: Props) {
  const pct = Math.round(entry.jaccard * 100);
  // 仅第 1 名显示具体相似度；第 2-4 名只显示排序称号，便于课堂节奏控制
  const showScore = rank === 1;
  const avatarFile = AVATAR_MAP[entry.name_cn] || "wukong";
  return (
    <div
      className={[
        "card-enter relative rounded-xl p-4 sm:p-5 transition-all",
        top ? "gold-border gold-glow bg-rice scale-100 sm:scale-105" : "bg-rice/80 border border-gold/30",
      ].join(" ")}
      style={{ animationDelay: `${rank * 90}ms` }}
    >
      <div className="flex items-start gap-3">
        {/* 角色头像（WebP） */}
        <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-full bg-rice border-2 border-vermilion overflow-hidden flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/avatars/${avatarFile}.webp`}
            alt={entry.name_cn}
            className="w-full h-full object-cover"
            loading="lazy"
            decoding="async"
          />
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
            {showScore && (
              <span className="text-vermilion font-seal text-xl">
                {pct}<span className="text-sm">%</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 进度条 - 仅第 1 名显示 */}
      {showScore && (
        <div className="mt-2 h-2 rounded-full bg-ink/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-vermilion to-gold"
            style={{ width: `${pct}%`, transition: "width 800ms ease-out" }}
          />
        </div>
      )}

      {/* 交集 - 第 1 名才展示命中特征 */}
      {showScore && entry.intersection.length > 0 && (
        <div className="mt-3 text-xs text-ink/70">
          <span className="text-vermilion font-seal">命中特征：</span>
          {entry.intersection.join("、")}
        </div>
      )}
    </div>
  );
}
