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
  "女儿国国王": "nverguoguowang",
};

// 根据相似度区间挑选评语（不展示具体百分比）
// 同一角色每次结果稳定（用 role_id 取模），但不同角色/不同相似度会落到不同句
type CommentBucket = { min: number; lines: string[] };
const COMMENT_POOL: CommentBucket[] = [
  {
    min: 0.7,
    lines: [
      "形神兼备，分明是 TA 本尊再临。",
      "音韵气质高度契合，仿佛从书页中走出。",
      "入木三分，这一开口便知归宿。",
    ],
  },
  {
    min: 0.5,
    lines: [
      "神韵已具，再添几分气力便能乱真。",
      "颇有 TA 的影子，假以时日定能登堂入室。",
      "音色有模有样，继续琢磨必有所成。",
    ],
  },
  {
    min: 0.3,
    lines: [
      "可窥见一丝端倪，仍需多听多练。",
      "略沾 TA 的神采，细节处尚待打磨。",
      "声音轮廓初现，TA 的精髓尚未完全展现。",
    ],
  },
  {
    min: 0,
    lines: [
      "缘分未到，先听一段原声，悟其精髓再试。",
      "气质尚未相合，权当识 TA 之始。",
      "暂未得其神，但认识一位新角色也是收获。",
    ],
  },
];

function pickComment(jaccard: number, roleId: number): string {
  const bucket = COMMENT_POOL.find((b) => jaccard >= b.min) || COMMENT_POOL[COMMENT_POOL.length - 1];
  // 用 role_id 作种子，同一角色同一相似度总落同一句；不同角色会落在不同句
  return bucket.lines[Math.abs(roleId) % bucket.lines.length];
}

export default function RoleCard({ entry, rank, total, top }: Props) {
  const avatarFile = AVATAR_MAP[entry.name_cn] || "wukong";
  const comment = pickComment(entry.jaccard, entry.role_id);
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
            // 显式 eager，配合 page.tsx 预加载，4 张卡片出现时头像立即可见
            loading="eager"
            decoding="async"
            draggable={false}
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
          <div className="mb-2">
            <span className="seal text-xs">{RANK_TITLE[rank] || "参考"}</span>
          </div>
        </div>
      </div>

      {/* 评语（按相似度区间随机挑选，不展示具体百分比） */}
      <p className="mt-1 text-sm text-ink/80 font-serif italic leading-relaxed">
        “{comment}”
      </p>

      {/* 命中特征 - 仍展示，便于课堂讲解 */}
      {entry.intersection.length > 0 && (
        <div className="mt-3 text-xs text-ink/70">
          <span className="text-vermilion font-seal">命中特征：</span>
          {entry.intersection.join("、")}
        </div>
      )}
    </div>
  );
}
