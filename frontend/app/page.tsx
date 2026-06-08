"use client";
import { useEffect, useState } from "react";
import { analyze, getOrCreateClientId, getReferenceText, getVoices } from "@/lib/api";
import { blobToWav } from "@/lib/wav-encoder";
import { withConcurrency } from "@/lib/concurrency";
import { matchAll } from "@/lib/jaccard";
import type { ScoreEntry } from "@/lib/jaccard";
import Recorder from "@/components/Recorder";
import RoleCard from "@/components/RoleCard";

type Phase = "idle" | "ready" | "recording" | "converting" | "uploading" | "analyzing" | "done" | "error";

const REC_MS = 10000; // 10s 录音

export default function Home() {
  const [phase, setPhase] = useState<Phase>("ready");
  const [text, setText] = useState<string>("（加载中...）");
  const [textLoaded, setTextLoaded] = useState(false);
  const [error, setError] = useState<string>("");
  const [features, setFeatures] = useState<string[]>([]);
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [copied, setCopied] = useState(false);

  // 复制声音特征为课堂备用格式：[响度小，音调极高，音色略带鼻音，...]
  async function copyFeatures() {
    if (features.length === 0) return;
    const payload = `[${features.join("，")}]`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
      } else {
        // 兜底：旧浏览器或非安全上下文
        const ta = document.createElement("textarea");
        ta.value = payload;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // 静默失败即可
    }
  }

  // 页面加载就拉参考文本 + 预加载所有角色头像（避免卡片出现时头像慢一拍）
  useEffect(() => {
    let cancelled = false;
    getReferenceText()
      .then((t) => {
        if (!cancelled) {
          setText(t);
          setTextLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setText("（无法加载参考文本）");
          setTextLoaded(true);
        }
      });

    // 7 个角色头像一次性预热到浏览器缓存
    const AVATAR_URLS = [
      "/avatars/wukong.webp",
      "/avatars/tangseng.webp",
      "/avatars/bajie.webp",
      "/avatars/shaseng.webp",
      "/avatars/yuhuangdadi.webp",
      "/avatars/guanyin.webp",
      "/avatars/nezha.webp",
      "/avatars/nverguoguowang.webp",
    ];
    AVATAR_URLS.forEach((src) => {
      const img = new Image();
      img.decoding = "async";
      // fetchpriority 是相对优先级 hint，告诉浏览器这是高优先级
      // （type assertion: 部分 TS lib 尚未包含此字段）
      (img as any).fetchPriority = "high";
      img.src = src;
    });

    return () => { cancelled = true; };
  }, []);

  async function onStart() {
    setError("");
    setFeatures([]);
    setScores([]);
    setPhase("recording");
  }

  async function onRecorded(blob: Blob) {
    const cid = getOrCreateClientId();
    setPhase("converting");
    try {
      // 1. 浏览器端 webm → 16kHz mono WAV（避免依赖 ffmpeg）
      const wav = await blobToWav(blob);

      // 2. 并发受控的提交（最多 3 路并发 + 8 路排队）
      setPhase("uploading");
      setPhase("analyzing");
      const r = await withConcurrency(() => analyze(wav.blob, cid, "recording.wav"));
      setFeatures(r.features);

      // 3. 前端本地获取所有角色特征，自己算 Jaccard
      const voices = await getVoices();
      const ranked = matchAll(r.features, voices);
      setScores(ranked);

      setPhase("done");
    } catch (e: any) {
      const code = e?.message || "未知错误";
      const map: Record<string, string> = {
        silent: "录音太安静，请大声一点再试一次。",
        text_mismatch: "和参考文本不太一样，请按文本朗读。",
        rate_limited: "60 秒内已提交过，请稍候。",
        no_client_id: "客户端未就绪，请刷新重试。",
        bad_format: "音频格式错误，请重试。",
        server_busy: "当前提交人数过多，请稍候 30 秒再试。",
      };
      setError(map[code] || `请求失败：${code}`);
      setPhase("error");
    }
  }

  function onRetry() {
    setFeatures([]);
    setScores([]);
    setError("");
    setPhase("ready");
  }

  return (
    <main className="relative max-w-3xl mx-auto px-4 py-8 sm:py-12">
      {/* 远山背景 */}
      <img src="/clouds.svg" alt="" className="pointer-events-none fixed inset-x-0 bottom-0 w-full opacity-90" />

      {/* 卷轴标题 */}
      <div className="relative h-32 sm:h-40 mb-8 flex items-center justify-center">
        {/* 卷轴素材：WebP 格式 + 从中间向两端展开动画 */}
        <img
          src="/scroll.webp"
          alt=""
          className="absolute inset-0 w-full h-full object-contain animate-scroll-unfurl"
        />
        {/* 标题文字：等卷轴基本展开后再淡入（延迟 500ms） */}
        <div
          className="relative z-10 flex flex-col items-center justify-center px-16 sm:px-24"
          style={{ animation: "fade-in 600ms ease-out 500ms both" }}
        >
          <h1 className="font-brush text-3xl sm:text-5xl text-vermilion tracking-widest drop-shadow-sm">
            声临其境 · 西游记
          </h1>
          <p className="font-seal text-ink/70 text-sm sm:text-base mt-1">开口即知 · 谁是你命中角色</p>
        </div>
      </div>

      {/* 固定文本 */}
      <section className="bg-rice/70 border border-gold/40 rounded-xl p-4 sm:p-6 mb-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <span className="seal text-xs">第一步</span>
          <span className="font-seal text-ink/70 text-sm">请开金口，念出下面这段话</span>
          {!textLoaded && (
            <span className="ml-auto text-xs text-ink/40 font-seal">加载中…</span>
          )}
        </div>
        <p className="font-serif text-lg sm:text-xl text-ink leading-loose min-h-[3.5rem]">
          {text}
        </p>
      </section>

      {/* 录音区 */}
      <section className="bg-rice/70 border border-vermilion/30 rounded-xl p-4 sm:p-6 mb-6 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <span className="seal text-xs">第二步</span>
          <span className="font-seal text-ink/70 text-sm">按下开始 · 朗读 {REC_MS / 1000} 秒</span>
        </div>

        {phase === "ready" && (
          <div className="flex justify-center py-4">
            <button
              onClick={onStart}
              className="px-8 py-4 rounded-full bg-vermilion text-rice font-brush text-2xl shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all"
            >
              请 开 金 口
            </button>
          </div>
        )}

        {(phase === "recording" || phase === "uploading" || phase === "analyzing" || phase === "converting") && (
          <>
            <Recorder active={phase === "recording"} durationMs={REC_MS} onDone={onRecorded} onError={(m) => { setError(m); setPhase("error"); }} />
            {phase === "converting" && (
              <div className="flex flex-col items-center mt-4 gap-2">
                <div className="w-10 h-10 rounded-full border-4 border-gold border-t-vermilion animate-spin-slow" />
                <div className="text-vermilion font-seal">正在转码音频…</div>
              </div>
            )}
            {phase === "analyzing" && (
              <div className="flex flex-col items-center mt-4 gap-2">
                <div className="w-10 h-10 rounded-full border-4 border-gold border-t-vermilion animate-spin-slow" />
                <div className="text-vermilion font-seal">AI 鉴声中…</div>
              </div>
            )}
          </>
        )}

        {phase === "done" && (
          <div className="mt-2">
            <div className="flex items-center gap-2 mb-3">
              <span className="seal text-xs">第三步</span>
              <span className="font-seal text-ink/70 text-sm">你的声音特征</span>
              <button
                type="button"
                onClick={copyFeatures}
                disabled={features.length === 0}
                aria-label="复制声音特征"
                className={[
                  "ml-auto inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-seal border transition-all",
                  copied
                    ? "bg-gold/20 text-ink border-gold"
                    : "bg-vermilion/10 text-vermilion border-vermilion/40 hover:bg-vermilion hover:text-rice",
                  features.length === 0 ? "opacity-40 cursor-not-allowed" : "active:scale-95",
                ].join(" ")}
              >
                {copied ? (
                  <>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    已复制
                  </>
                ) : (
                  <>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    复制列表
                  </>
                )}
              </button>
            </div>
            <div className="flex flex-wrap gap-2 mb-4">
              {features.map((f, i) => (
                <span
                  key={i}
                  className="px-3 py-1 rounded-full bg-vermilion/10 text-vermilion font-seal border border-vermilion/30 text-sm"
                >
                  {f}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 mb-3">
              <span className="seal text-xs">第四步</span>
              <span className="font-seal text-ink/70 text-sm">最匹配的角色</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {scores.slice(0, 4).map((s, i) => (
                <RoleCard key={s.role_id} entry={s} rank={i + 1} total={scores.length} top={i === 0} />
              ))}
            </div>

            <div className="flex justify-center mt-6">
              <button
                onClick={onRetry}
                className="px-6 py-2 rounded-full border-2 border-vermilion text-vermilion font-seal hover:bg-vermilion hover:text-rice transition-all"
              >
                再 试 一 次
              </button>
            </div>
          </div>
        )}

        {phase === "error" && (
          <div className="mt-2 p-4 rounded-lg bg-vermilion/10 border border-vermilion/30 text-vermilion">
            <div className="font-seal mb-2">出了点小问题</div>
            <div className="text-sm">{error}</div>
            <button onClick={onRetry} className="mt-3 px-4 py-1.5 rounded-full bg-vermilion text-rice font-seal text-sm">再来一次</button>
          </div>
        )}
      </section>

      <footer className="text-center text-ink/40 text-xs mt-12 font-seal">
        声临其境 · 西游记 · 教学演示项目
      </footer>
    </main>
  );
}
