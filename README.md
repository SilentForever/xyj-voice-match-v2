# 声临其境·西游记 - 声音匹配系统

初中信息技术课综合实训项目：通过声音特征 + Jaccard 相似度匹配《西游记》角色。

## 架构

- **前端**：Next.js 14 + Tailwind CSS（国风主题）
- **后端**：Node.js + Fastify + TypeScript + better-sqlite3
- **Jaccard 相似度**：纯 TS 实现（适合 2C2G 云服务器）
- **推理特征**：rms/zcr/f0/spectral_centroid/MFCC-13（纯 JS，无需 Python）

## 目录结构

```
.
├── backend/           # Node.js 后端（生产用）
│   ├── src/
│   ├── Dockerfile
│   └── docker-compose.yml
├── backend-python-reference/  # Python 参考实现（教学用）
├── frontend/          # Next.js 前端
├── docs/
└── README.md
```

## 2C2G 适配调整

为适应 2 核 2G 云服务器，做了以下优化：
1. 音频时长限制：10s → 7s
2. 音频大小限制：8MB → 4MB
3. FFT 分析窗口：2s → 1.5s
4. Mel 滤波器：26 → 20
5. 基频估算只取前 1.5s 音频

## 快速开始

### 后端（Node.js）

```bash
cd backend
npm ci
npm run dev  # 开发
npm run build && npm start  # 生产
# 或 Docker
docker-compose up -d
```

### 前端

```bash
cd frontend
npm ci
npm run dev
```

## 预置角色

1. 孙悟空
2. 唐僧
3. 猪八戒
4. 沙僧
5. 白龙马
6. 观音菩萨
7. 白骨精

## API

- `GET /api/health` 健康检查
- `GET /api/reference-text` 学生需要念的文本
- `GET /api/voices` 获取所有角色特征
- `POST /api/analyze` 录音分析（需 `X-Client-Id`）
- `GET /api/admin/*` 管理后台（Basic Auth: admin/admin123）

## 许可证

MIT