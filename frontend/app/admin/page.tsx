"use client";
import { useEffect, useState } from "react";
import {
  adminCreateTag,
  adminCreateVoice,
  adminDeleteVoice,
  adminListSubmissions,
  adminListTags,
  adminListVoices,
  adminUpdateVoice,
  SubmissionRow,
  TagItem,
  Voice,
} from "@/lib/api";

type Category = "loudness" | "pitch" | "timbre";

const FEATURE_SLOTS: Category[] = ["loudness", "loudness", "pitch", "timbre", "timbre", "timbre", "timbre"];
// slots: [响度, 响度备选, 音调, 音色1..4]

export default function AdminPage() {
  const [tab, setTab] = useState<"voices" | "tags" | "submissions">("voices");
  const [voices, setVoices] = useState<Voice[]>([]);
  const [tags, setTags] = useState<TagItem[]>([]);
  const [subs, setSubs] = useState<SubmissionRow[]>([]);
  const [err, setErr] = useState<string>("");

  async function refresh() {
    setErr("");
    try {
      if (tab === "voices") {
        setVoices(await adminListVoices());
      } else if (tab === "tags") {
        setTags(await adminListTags());
      } else {
        setSubs(await adminListSubmissions());
      }
    } catch (e: any) {
      setErr("加载失败：" + (e?.message || ""));
    }
  }
  useEffect(() => {
    refresh();
  }, [tab]);

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="font-brush text-3xl text-vermilion mb-2">角色库管理</h1>
      <p className="text-ink/60 text-sm mb-6">在这里增删改《西游记》角色与音色标签词表。</p>

      <div className="flex gap-2 mb-6 border-b border-gold/40">
        {(["voices", "tags", "submissions"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={[
              "px-4 py-2 font-seal",
              tab === t ? "text-vermilion border-b-2 border-vermilion" : "text-ink/50 hover:text-ink",
            ].join(" ")}
          >
            {t === "voices" ? "角色" : t === "tags" ? "标签词表" : "提交记录"}
          </button>
        ))}
      </div>

      {err && <div className="mb-4 p-3 rounded bg-vermilion/10 text-vermilion text-sm">{err}</div>}

      {tab === "voices" && (
        <VoicesPanel
          voices={voices}
          tags={tags}
          onChange={refresh}
          setErr={setErr}
        />
      )}
      {tab === "tags" && <TagsPanel tags={tags} onChange={refresh} setErr={setErr} />}
      {tab === "submissions" && <SubmissionsPanel subs={subs} />}
    </main>
  );
}

function VoicesPanel({
  voices,
  tags,
  onChange,
  setErr,
}: {
  voices: Voice[];
  tags: { tag: string; category: Category }[];
  onChange: () => void;
  setErr: (s: string) => void;
}) {
  const [editing, setEditing] = useState<Voice | null>(null);
  const [showNew, setShowNew] = useState(false);

  const tagsByCat: Record<Category, string[]> = {
    loudness: tags.filter((t) => t.category === "loudness").map((t) => t.tag),
    pitch: tags.filter((t) => t.category === "pitch").map((t) => t.tag),
    timbre: tags.filter((t) => t.category === "timbre").map((t) => t.tag),
  };

  return (
    <div>
      <div className="flex justify-end mb-3">
        <button
          onClick={() => setShowNew(true)}
          className="px-4 py-1.5 rounded-full bg-vermilion text-rice font-seal text-sm"
        >
          + 新增角色
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {voices.map((v) => (
          <div key={v.id} className="bg-rice/80 border border-gold/30 rounded-lg p-3">
            <div className="flex items-baseline justify-between">
              <h3 className="font-brush text-xl text-vermilion">{v.name_cn}</h3>
              <span className="text-xs text-ink/50 italic">{v.name_en}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {v.features.map((f, i) => (
                <span key={i} className="text-xs px-2 py-0.5 rounded bg-vermilion/10 text-vermilion">
                  {f}
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2 text-xs">
              <button onClick={() => setEditing(v)} className="px-2 py-1 rounded bg-gold/30 text-ink hover:bg-gold/50">编辑</button>
              <button
                onClick={async () => {
                  if (!confirm(`删除 ${v.name_cn} ？`)) return;
                  try {
                    await adminDeleteVoice(v.id);
                    onChange();
                  } catch (e: any) {
                    setErr(e?.message || "删除失败");
                  }
                }}
                className="px-2 py-1 rounded bg-vermilion/20 text-vermilion hover:bg-vermilion/30"
              >
                删除
              </button>
            </div>
          </div>
        ))}
      </div>

      {(showNew || editing) && (
        <VoiceForm
          initial={editing}
          tagsByCat={tagsByCat}
          onClose={() => {
            setEditing(null);
            setShowNew(false);
          }}
          onSaved={() => {
            setEditing(null);
            setShowNew(false);
            onChange();
          }}
          setErr={setErr}
        />
      )}
    </div>
  );
}

function VoiceForm({
  initial,
  tagsByCat,
  onClose,
  onSaved,
  setErr,
}: {
  initial: Voice | null;
  tagsByCat: Record<Category, string[]>;
  onClose: () => void;
  onSaved: () => void;
  setErr: (s: string) => void;
}) {
  const [name_cn, setNameCn] = useState(initial?.name_cn || "");
  const [name_en, setNameEn] = useState(initial?.name_en || "");
  const [avatar_url, setAvatar] = useState(initial?.avatar_url || "");
  const [features, setFeatures] = useState<string[]>(initial?.features || ["", "", "", "", "", ""]);
  // 6 槽位：0 响度 1 音调 2..5 音色
  const slotCat: Category[] = ["loudness", "pitch", "timbre", "timbre", "timbre", "timbre"];

  async function save() {
    if (features.some((f) => !f)) {
      setErr("6 个特征必须全部填写");
      return;
    }
    try {
      if (initial) {
        await adminUpdateVoice(initial.id, { name_cn, name_en, avatar_url: avatar_url || null, features });
      } else {
        await adminCreateVoice({ name_cn, name_en, avatar_url: avatar_url || null, features });
      }
      onSaved();
    } catch (e: any) {
      const detail = e?.detail?.detail;
      if (detail?.code === "missing_tags") {
        setErr(`词表中缺少：${detail.missing.join("、")}。请先到「标签词表」中添加。`);
      } else {
        setErr(e?.message || "保存失败");
      }
    }
  }

  return (
    <div className="fixed inset-0 bg-ink/40 flex items-center justify-center p-4 z-50">
      <div className="bg-rice rounded-xl p-5 w-full max-w-md border-2 border-vermilion">
        <h2 className="font-brush text-2xl text-vermilion mb-3">
          {initial ? "编辑角色" : "新增角色"}
        </h2>
        <div className="space-y-2">
          <input
            value={name_cn}
            onChange={(e) => setNameCn(e.target.value)}
            placeholder="中文名，如 孙悟空"
            className="w-full px-3 py-2 rounded border border-gold/50 bg-rice"
          />
          <input
            value={name_en}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="英文名，如 Wukong"
            className="w-full px-3 py-2 rounded border border-gold/50 bg-rice"
          />
          <input
            value={avatar_url}
            onChange={(e) => setAvatar(e.target.value)}
            placeholder="头像 URL（可空）"
            className="w-full px-3 py-2 rounded border border-gold/50 bg-rice"
          />
          {features.map((f, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-20 text-xs text-ink/60 font-seal">特征 {i + 1} ({slotCat[i] === "loudness" ? "响度" : slotCat[i] === "pitch" ? "音调" : "音色"})</span>
              <select
                value={f}
                onChange={(e) => {
                  const v = e.target.value;
                  setFeatures((arr) => arr.map((x, k) => (k === i ? v : x)));
                }}
                className="flex-1 px-3 py-2 rounded border border-gold/50 bg-rice"
              >
                <option value="">-- 选择 --</option>
                {tagsByCat[slotCat[i]].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-1.5 rounded border border-ink/30 text-ink/70">取消</button>
          <button onClick={save} className="px-4 py-1.5 rounded bg-vermilion text-rice font-seal">保存</button>
        </div>
      </div>
    </div>
  );
}

function TagsPanel({ tags, onChange, setErr }: { tags: { id: number; tag: string; category: Category; usage_count: number }[]; onChange: () => void; setErr: (s: string) => void }) {
  const [tag, setTag] = useState("");
  const [cat, setCat] = useState<Category>("timbre");
  return (
    <div>
      <div className="bg-rice/80 border border-gold/30 rounded-lg p-3 mb-3 flex items-center gap-2">
        <input
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder="新标签，如 音色空灵"
          className="flex-1 px-3 py-2 rounded border border-gold/50 bg-rice"
        />
        <select value={cat} onChange={(e) => setCat(e.target.value as Category)} className="px-3 py-2 rounded border border-gold/50 bg-rice">
          <option value="loudness">响度</option>
          <option value="pitch">音调</option>
          <option value="timbre">音色</option>
        </select>
        <button
          onClick={async () => {
            try {
              if (!tag) return;
              await adminCreateTag(tag, cat);
              setTag("");
              onChange();
            } catch (e: any) {
              setErr(e?.message || "添加失败");
            }
          }}
          className="px-4 py-2 rounded bg-vermilion text-rice font-seal text-sm"
        >
          添加
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(["loudness", "pitch", "timbre"] as const).map((c) => (
          <div key={c} className="bg-rice/60 border border-gold/30 rounded-lg p-3">
            <h3 className="font-seal text-vermilion mb-2">{c === "loudness" ? "响度" : c === "pitch" ? "音调" : "音色"}</h3>
            <div className="flex flex-wrap gap-1">
              {tags.filter((t) => t.category === c).map((t) => (
                <span key={t.id} className="text-xs px-2 py-0.5 rounded bg-rice border border-vermilion/30 text-ink/80">
                  {t.tag} <span className="text-ink/40">×{t.usage_count}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SubmissionsPanel({ subs }: { subs: any[] }) {
  if (!subs.length) return <div className="text-ink/50 text-center py-12">暂无提交记录</div>;
  return (
    <div className="space-y-2">
      {subs.map((s) => (
        <div key={s.id} className="bg-rice/80 border border-gold/30 rounded-lg p-3 text-sm">
          <div className="flex justify-between">
            <span className="font-seal text-vermilion">#{s.id}</span>
            <span className="text-ink/50">{s.created_at}</span>
          </div>
          <div className="mt-1 text-ink/70">UUID: <code>{s.client_uuid}</code></div>
          <div className="mt-1 flex flex-wrap gap-1">
            {s.features.map((f: string, i: number) => (
              <span key={i} className="text-xs px-2 py-0.5 rounded bg-vermilion/10 text-vermilion">{f}</span>
            ))}
          </div>
          {s.top_role && (
            <div className="mt-2 text-ink/80">
              最匹配：<b className="text-vermilion">{s.top_role.name_cn}</b> · Jaccard {(s.top_role.jaccard * 100).toFixed(1)}%
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
