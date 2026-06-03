# 声临其境 · 西游记 — 音色辨识匹配系统 设计文档

日期：2026-06-03
状态：草案 v1（待用户审阅）

---

## 1. 背景与目标

本项目服务于初中信息科技 Python 编程综合实训课《声临其境·西游记》。学生已学习 `if` / `for` / 列表等基础，需要完成"用编程 + AI 工具将主观声音特征量化为列表，再与《西游记》角色特征做 Jaccard 相似度匹配"这一完整问题解决流程。

教学现场需要一个**网页化的"AI 智能体"**替代原方案中的第三方智能体：
1. 学生进入网页 → 念一段固定普通话文本（约 5 秒）
2. 后端推理并返回 6 维特征：`[响度, 音调, 音色1, 音色2, 音色3, 音色4]`
3. 后端用 Jaccard 相似系数计算该学生声音与每个内置角色的匹配度
4. 前端以**国风卡片**形式展示结果（第一名突出 + 其余按序排列）
5. 老师可在 admin 页面**新增/编辑**角色，角色库可无限扩展

非目标：精确识别任意说话人身份；不识别文本内容（仅校验学生念的是不是给定文本）；不做性别/年龄等敏感推断。

---

## 2. 系统架构

### 2.1 拓扑

```
┌──────────────────────────────┐         HTTPS / IP:PORT         ┌────────────────────────────────────┐
│  Vercel 静态前端 (Next.js 14)│  ─── POST /api/analyze ───►    │ 腾讯云轻量 4C4G (Ubuntu 22.04)     │
│  - 录音 WebAudio             │   ◄── JSON {features,scores}── │  FastAPI + Uvicorn (1 worker)      │
│  - 实时波形 + 国风 UI         │                                  │  ├─ Paraformer-small (ASR + 韵律)   │
│  - 角色卡片结果              │                                  │  ├─ emotion2vec-base (情感)         │
│  - 简易 admin 页             │                                  │  ├─ librosa 声学特征                 │
└──────────────────────────────┘                                  │  ├─ 词表匹配 → 音色 top-4           │
                                                                  │  ├─ Jaccard 引擎                    │
                                                                  │  └─ SQLite (角色库 + 标签词表 + 记录)│
                                                                  └────────────────────────────────────┘
```

### 2.2 部署形态

| 角色 | 平台 | 备注 |
|---|---|---|
| 前端 | Vercel | Next.js 静态构建，`NEXT_PUBLIC_API_BASE` 指向腾讯云 IP:PORT |
| 后端 | 腾讯云 4C4G | FastAPI + Uvicorn 单 worker，Nginx 反代 80/443 |
| 持久化 | 同机 SQLite | 文件 `data/app.db`，挂载 volume |
| 录音文件 | 同机 `data/audios/` | 仅做"参考 + 调试"，长期可清理 |

### 2.3 资源约束

- **CPU 4 核 / 内存 4 GB**（硬约束）
- 单 worker 串行推理；模型常驻内存（Paraformer + emotion2vec + 词表 + librosa 共约 1.2 GB）
- 限流：每 client_uuid 60s 内最多 1 次；全局并发 ≤ 1（队列等待）

---

## 3. 模型与算法

### 3.1 推理链路

```
WAV 16k mono 5s
  │
  ├─ Paraformer-small (FunASR, int8 量化) ── text / 韵律 / 字级能量&基频
  │     └─ 文本校验：与 reference_text 不一致 → 返回 error: text_mismatch
  │
  ├─ librosa ── rms_mean, f0_mean, mfcc13, spectral_centroid, zcr
  │
  ├─ emotion2vec-base ── 8 类情感概率向量
  │
  └─ 标签映射（规则 + 词表 hard-mask）
       ├─ 响度 = 词表[大|中|小]        ← rms_mean 分档
       ├─ 音调 = 词表[高|中|低]        ← f0_mean 分档
       └─ 音色1..4 = 词表 top-4        ← (prosody + emotion + MFCC 距离) → 概率 → 词表内取 top-4
```

### 3.2 输出格式（严格在内置词表内）

```json
{
  "features": ["响度大", "音调高", "音色尖锐", "音色明亮", "音色清脆", "音色穿透力强"]
}
```

任何推理结果都必须落在 `tags` 表内，绝不输出未知标签。

### 3.3 Jaccard 计算

```python
def jaccard(a: list[str], b: list[str]) -> float:
    sa, sb = set(a), set(b)
    union = sa | sb
    if not union: return 0.0
    return len(sa & sb) / len(union)
```

对每个角色算 Jaccard 分数，附带交集、并集元素以便前端展示。

### 3.4 参考文本（5 秒普通话，无角色倾向）

> "春日的风拂过山岗，桃花瓣轻轻落在溪水里，远处传来几声鸟鸣。"

不绑定任何角色，包含多种元音/辅音组合，便于声学特征稳定提取。后端校验学生念的是不是这句话（与 `reference_text` 字级对齐 ≥ 80% 视为通过），不通过则报错让用户重录。

---

## 4. 数据模型

### 4.1 标签词表 `tags`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| tag | TEXT UNIQUE | 标签中文，如 "音色尖锐" |
| category | TEXT | `loudness` / `pitch` / `timbre` |
| usage_count | INT | 出现在多少角色里（热度） |

**预置词表**（从教案样例抽取 + 适度扩展）：

- loudness: 响度大, 响度中, 响度小
- pitch: 音调高, 音调中, 音调低
- timbre: 音色尖锐, 音色明亮, 音色清脆, 音色穿透力强, 音色柔和, 音色圆润, 音色沉稳, 音色字正腔圆, 音色低沉, 音色浑厚, 音色略带鼻音, 音色厚重, 音色质感沉稳, 音色威严, 音色庄重, 音色平稳, 音色略带官腔, 音色端庄, 音色空灵, 音色舒缓平和, 音色稚嫩

### 4.2 角色 `voices`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| name_cn | TEXT | "孙悟空" |
| name_en | TEXT | "Wukong" |
| avatar_url | TEXT | 角色立绘 URL |
| features | JSON TEXT | 6 元素数组 |
| created_at | TIMESTAMP | |

**预置 7 角色**（来自 `/workspace/智能判断声音属1.docx`）：

```python
Wukong      = ["响度大", "音调高", "音色尖锐",   "音色明亮",   "音色清脆",     "音色穿透力强"]
Tangseng    = ["响度小", "音调中", "音色柔和",   "音色圆润",   "音色沉稳",     "音色字正腔圆"]
Bajie       = ["响度中", "音调低", "音色低沉",   "音色圆润",   "音色浑厚",     "音色略带鼻音"]
Shaseng     = ["响度中", "音调低", "音色低沉",   "音色柔和",   "音色厚重",     "音色质感沉稳"]
Yuhuangdadi = ["响度中", "音调中", "音色威严",   "音色庄重",   "音色平稳",     "音色略带官腔"]
Guanyin     = ["响度中", "音调中", "音色柔和",   "音色端庄",   "音色空灵",     "音色舒缓平和"]
Nezha       = ["响度大", "音调极高","音色稚嫩",   "音色尖锐",   "音色清脆",     "音色穿透力强"]
```

> 注：教案原文有"音调极高"（非预置词表），admin 录入时系统会引导用户把它加入 pitch 词表（自动归类为 pitch）。

### 4.3 提交记录 `submissions`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INTEGER PK | |
| client_uuid | TEXT UNIQUE | 学生机 UUID，localStorage 持久化 |
| audio_path | TEXT | `data/audios/{uuid}.wav` |
| features | JSON TEXT | 学生推理结果 |
| scores | JSON TEXT | `[{role, jaccard, intersection, union}, ...]` |
| created_at | TIMESTAMP | |

唯一性约束：`client_uuid` —— 同一台学生机只能提交一份（最终录音），可多次预演但只保留最后一次正式提交（后端 upsert）。

### 4.4 API 协议

| Method | Path | 说明 |
|---|---|---|
| GET  | `/api/health` | 健康检查 |
| GET  | `/api/reference-text` | 返回学生要念的固定文本 |
| POST | `/api/analyze` | 接收 multipart `audio` + header `X-Client-Id`，返回 `{features, scores}` |
| GET  | `/api/voices` | 返回全部角色 |
| GET  | `/api/tags` | 返回词表 |
| POST | `/api/admin/voices` | 新增角色 (Basic Auth) |
| PUT  | `/api/admin/voices/{id}` | 编辑角色 |
| DELETE | `/api/admin/voices/{id}` | 删除角色 |
| POST | `/api/admin/tags` | 新增标签词条（自动推断 category） |

`/api/analyze` 响应示例：

```json
{
  "features": ["响度中","音调中","音色柔和","音色圆润","音色沉稳","音色字正腔圆"],
  "scores": [
    {"role_id":2,"name_cn":"唐僧","name_en":"Tangseng","jaccard":0.857,"intersection":["音色柔和","音色圆润","音色沉稳","音色字正腔圆","响度中","音调中"],"union":["响度中","音调中","音色柔和","音色圆润","音色沉稳","音色字正腔圆"]},
    ...
  ]
}
```

### 4.5 错误码

| code | http | 含义 |
|---|---|---|
| `silent` | 400 | 录音过小/无声音 |
| `text_mismatch` | 400 | 与参考文本相似度 < 80% |
| `too_long` | 413 | 音频 > 10s |
| `rate_limited` | 429 | 60s 内重复提交 |
| `internal` | 500 | 推理失败 |

---

## 5. 前端设计

### 5.1 技术栈

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS + 自定义 theme（朱红 / 鎏金 / 玄黑 / 宣纸米）
- WebAudio：`MediaRecorder` + `AnalyserNode` 实时波形
- 状态机：`idle → recording → uploading → analyzing → done`
- 无第三方组件库（自绘国风 UI）

### 5.2 页面结构

- `/`（学生主页面）
  1. 卷轴顶部标题
  2. 中央"请开金口"按钮 + 实时波形
  3. 固定文本展示
  4. 加载动画（朱砂印章 + 转圈）
  5. 结果区：4 张角色卡（第一名放大 + 金边光晕；其他三张正常 + 翻牌动效）
  6. 底部"再试一次"按钮
- `/admin`（角色管理）
  1. 角色列表（增删改）
  2. 标签词表查看 / 新增
  3. 提交记录查看（只读）

### 5.3 录音逻辑

- 点击按钮 → 调 `navigator.mediaDevices.getUserMedia({audio:true})`
- 倒计时 5s + 自动停止
- 编码 `audio/wav`（前端用 `webm` 上传，后端用 ffmpeg 转 16k mono）
- 实时波形：`AnalyserNode` 取 `getByteTimeDomainData` 画 canvas

### 5.4 UUID 与去重

```ts
const uuid = localStorage.getItem('xyj_client_id') ?? crypto.randomUUID();
localStorage.setItem('xyj_client_id', uuid);
fetch('/api/analyze', { headers: { 'X-Client-Id': uuid } });
```

学生可重录，但最终提交只保留 1 份（`submissions.client_uuid` 唯一）。

---

## 6. 美术方案

### 6.1 色调

| 名称 | 色值 | 用途 |
|---|---|---|
| 朱红 | `#C9302C` | 主色 / 按钮 / 强调 |
| 鎏金 | `#E8B96B` | 第一名卡边框 / 装饰 |
| 玄黑 | `#1B1B2F` | 文字 / 背景层次 |
| 宣纸米 | `#F4E9D8` | 背景 / 卡片底色 |
| 远山青 | `#5D7B8C` | 辅色 / 装饰 |

### 6.2 字体

- 标题：`Ma Shan Zheng`（演示夏行楷） / `Noto Serif SC` fallback
- 正文：`Noto Serif SC`
- 数字 / 分数：`ZCOOL XiaoWei` 或自定义篆刻感

### 6.3 视觉元素

- 背景：宣纸纹理 + 远山云雾 SVG（视差滚动）
- 边角：卷轴 / 祥云 / 火焰纹（SVG）
- 角色立绘：占位先用风格化剪影（CSS clip-path），后续可换图
- 第一名特效：鎏金边框 + 灵气粒子 + "天命所归"小印

### 6.4 动效

- 录音中：朱砂色音波 + 脉冲呼吸
- 加载：朱砂印章 360° 旋转
- 卡片入场：卷轴展开 + stagger fade
- 翻牌：3D rotateY 600ms

---

## 7. 项目结构

```
/workspace
├── docs/superpowers/specs/2026-06-03-xyj-voice-match-design.md  (本文件)
├── backend/
│   ├── app/
│   │   ├── main.py            FastAPI 入口
│   │   ├── routes/
│   │   │   ├── analyze.py
│   │   │   ├── voices.py
│   │   │   └── admin.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── db.py          SQLite + SQLAlchemy
│   │   │   ├── limiter.py     限流
│   │   │   └── jaccard.py
│   │   ├── models/            声学特征 + 推理
│   │   │   ├── paraformer.py
│   │   │   ├── librosa_feats.py
│   │   │   ├── emotion2vec.py
│   │   │   └── tag_mapping.py
│   │   └── seed.py            初始化 7 角色 + 词表
│   ├── data/                  (gitignore)
│   │   ├── app.db
│   │   └── audios/
│   ├── tests/
│   ├── requirements.txt
│   ├── Dockerfile
│   └── docker-compose.yml
├── frontend/
│   ├── app/
│   │   ├── page.tsx           学生主页
│   │   ├── admin/page.tsx     角色管理
│   │   └── layout.tsx
│   ├── components/
│   │   ├── Recorder.tsx
│   │   ├── Waveform.tsx
│   │   ├── RoleCard.tsx
│   │   └── TopRoleHero.tsx
│   ├── lib/
│   │   ├── api.ts
│   │   └── uuid.ts
│   ├── public/                SVG 装饰 / 字体
│   ├── tailwind.config.ts
│   ├── next.config.mjs
│   ├── vercel.json
│   └── package.json
└── README.md
```

---

## 8. 风险与应对

| 风险 | 应对 |
|---|---|
| 4G 内存打爆 | 串行推理 + 队列限流 + 模型 int8 量化 + 音频长度硬限 5s |
| emotion2vec 给出非中文标签 | 词表 hard-mask，仅保留中文标签 |
| 录错/录环境音 | 文本校验 + 静音检测（rms 阈值）双重把关 |
| 新增角色标签不在词表 | admin 录入时提示"是否加入候选词表"，自动归类 |
| Vercel 跨域 | FastAPI 配 CORSMiddleware，仅放行 Vercel 域名 |
| 教师/学生误访问 /admin | Basic Auth，账号密码在 env 配置 |
| 国风字体加载慢 | `next/font` 自托管 + 字体子集 |

---

## 9. 里程碑

1. **W1（已完成）**：本设计文档
2. **W2 后端**：
   - FastAPI 框架 + SQLite + 预置数据
   - librosa 特征 + 词表映射（mock 推理）
   - Paraformer 接入 + 文本校验
   - emotion2vec 接入 + Jaccard
3. **W3 前端**：
   - Next.js 项目脚手架
   - 录音 + 波形 + 主流程
   - 国风 UI（卡片 + 动效）
4. **W4 联调 & 部署**：
   - Vercel 部署 + 腾讯云 Docker 部署
   - admin 页 + 提交记录查看
   - 端到端压测（连续 10 次请求 / 内存观察）

---

## 10. 开放问题

- 教师/学生用谁的腾讯云账号？需 IP/域名/CORS 白名单确认
- admin 鉴权策略是否只接受 Basic Auth，还是要做单点登录
- 是否需要导出学生匹配结果（Excel）？目前仅在 DB 留存
- 角色立绘是否由美术提供？若暂缺，用 SVG 剪影占位

---

## 11. 参考

- 教案：`/workspace/表2-1教案（模版）.docx`
- 声音属性样例：`/workspace/智能判断声音属1.docx`
- FunASR Paraformer: https://github.com/modelscope/FunASR
- emotion2vec: https://github.com/ddlBoJack/emotion2vec
