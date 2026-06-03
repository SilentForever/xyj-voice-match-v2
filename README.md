# 声临其境 · 西游记

一个用于初中信息科技课的网页应用：学生录 5 秒普通话 → 后端推理出 6 维声音特征 → 用 Jaccard 相似系数匹配《西游记》角色。

- **前端**：Next.js 14 (App Router) + TypeScript + Tailwind (国风 UI)
- **后端**：FastAPI + SQLite + librosa / Paraformer-small
- **部署**：前端 Vercel · 后端 腾讯云 4C4G (Docker)

## 目录结构

```
/workspace
├── docs/superpowers/specs/   设计文档
├── backend/                  FastAPI 后端
│   ├── app/
│   │   ├── main.py
│   │   ├── core/             配置 / DB / Jaccard / 限流 / seed
│   │   ├── models/           推理 (librosa / Paraformer / 词表映射)
│   │   └── routes/           analyze / voices / admin
│   ├── data/                 SQLite + 录音 (gitignore)
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
└── frontend/                 Next.js 前端
    ├── app/                  page.tsx · admin/page.tsx
    ├── components/           Recorder / RoleCard
    ├── lib/api.ts
    └── .env.example
```

## 本地开发

### 1) 后端

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
```

首次启动会自动建表 + 注入 28 个音色词表 + 7 个预置角色。

切换到真实模型推理：

```bash
echo "INFERENCE_BACKEND=real" >> .env
# 注意：首次会下载 paraformer-zh 模型，约 1GB
```

### 2) 前端

```bash
cd frontend
cp .env.example .env.local
# 把 NEXT_PUBLIC_API_BASE 改成后端地址
npm install
npm run dev
```

访问 `http://localhost:3000`。

## API 速查

| Method | Path | 说明 |
|---|---|---|
| GET  | `/api/health` | 健康检查 |
| GET  | `/api/reference-text` | 固定参考文本 |
| POST | `/api/analyze` | 录音 → 推理 → 匹配（需 `X-Client-Id` 头） |
| GET  | `/api/voices` | 公开：角色列表 |
| GET  | `/api/tags` | 公开：词表 |
| CRUD | `/api/admin/voices` | Admin (Basic Auth) |
| GET/POST | `/api/admin/tags` | Admin 词表 |
| GET | `/api/admin/submissions` | Admin 提交记录 |

## Admin 鉴权

默认账号：`admin / admin123`（修改 `backend/.env` 的 `ADMIN_USER/ADMIN_PASS`）。

前端在 `/admin` 页面顶部输入即可。

## 部署

### 前端 (Vercel)

```bash
cd frontend
vercel --prod
# 环境变量：
#   NEXT_PUBLIC_API_BASE = http://<腾讯云IP>:8000
```

### 后端 (腾讯云 4C4G)

```bash
cd backend
# 1) 安装 docker / docker-compose
# 2) 拷贝项目到 /opt/xyj-backend
# 3) 创建 .env
docker compose up -d
```

`docker-compose.yml`（示例）：

```yaml
version: "3.8"
services:
  api:
    build: .
    container_name: xyj-api
    restart: unless-stopped
    ports: ["8000:8000"]
    env_file: .env
    volumes:
      - ./data:/app/data
```

`/etc/nginx/sites-available/xyj`：

```nginx
server {
  listen 80;
  server_name <your-domain-or-ip>;
  client_max_body_size 10M;
  location / {
    proxy_pass http://127.0.0.1:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_read_timeout 60s;
  }
}
```

### CORS

后端 `.env`：

```
CORS_ORIGINS=https://your-vercel-domain.vercel.app
```

## 资源约束说明（4C4G）

- 单 Uvicorn worker · 串行推理
- Paraformer-small 约 600 MB + librosa 100 MB
- 限流：每 client_uuid 60s 1 次
- 音频硬限 10s / 8MB

## 角色扩展

通过 `/admin` 页面 → 「标签词表」先加新词 → 「角色」新建角色，从下拉里选 6 个特征（响度/音调/音色）。`tag.usage_count` 自动维护。

## 设计文档

[docs/superpowers/specs/2026-06-03-xyj-voice-match-design.md](docs/superpowers/specs/2026-06-03-xyj-voice-match-design.md)
