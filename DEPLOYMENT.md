# 声临其境 · 西游记 - 2C2G 云服务器部署流程

## 架构说明

```
学生录音
    │
    ▼
后端（只做音频特征提取）→ 返回 [响度, 音调, 音色×4] 共6个标签
    │
    ▼
前端（本地计算 Jaccard + 卡片展示）
```

- **后端**：纯音频处理服务（特征提取），极轻量，适配 2C2G
- **前端**：Next.js，负责 Jaccard 计算和全部 UI 展示
- **Jaccard 计算**：纯 TypeScript，无需后端计算，减轻服务器压力

---

## 目录
1. 服务器环境准备
2. 后端部署（Node.js + Docker）
3. 前端部署（Vercel）
4. Nginx 反向代理 + HTTPS
5. 验证与后续维护

---

## 1. 服务器环境准备

### 1.1 安装基础依赖
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl wget ca-certificates gnupg lsb-release
```

### 1.2 安装 Docker 和 Docker Compose
```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
newgrp docker
docker --version && docker compose version
```

### 1.3 克隆仓库
```bash
cd ~
git clone https://github.com/SilentForever/xyj-voice-match-frontend.git xyj-voice-match
cd xyj-voice-match
```

---

## 2. 后端部署（Node.js + Docker，2C2G 优化版）

后端**只负责音频处理**，服务器压力极小。

```bash
cd ~/xyj-voice-match/backend
cp .env.example .env
# 按需修改 .env（必改项见下）
nano .env
```

### .env 必改项
```bash
ADMIN_PASS=你的密码        # 默认 admin123，务必修改
CORS_ORIGINS=https://你的前端域名  # 如 https://xyj.example.com
INFERENCE_BACKEND=mock    # mock=使用模拟推理（无需安装额外模型）
```

### 启动（Docker Compose）
```bash
docker compose up -d
# 查看日志
docker compose logs -f
# 重启
docker compose restart
# 停止
docker compose down
```

### 验证后端
```bash
curl http://127.0.0.1:8000/api/health
# 返回 {"ok":true,"backend":"mock"}

curl http://127.0.0.1:8000/api/voices | python3 -m json.tool | head -5
# 返回角色列表
```

---

## 3. 前端部署（Vercel，推荐）

Vercel 部署前端，后端 API 只需一个公网地址。

### 3.1 一键部署
```bash
cd ~/xyj-voice-match/frontend
npm install -g vercel
vercel login
vercel --prod
```

### 3.2 环境变量配置
在 Vercel 项目设置中添加：
- `NEXT_PUBLIC_API_BASE` = `https://api.你的域名`（后端地址）

### 3.3 直接从 GitHub 导入（最简单）
1. 访问 https://vercel.com/new
2. 选择 "Import Git Repository"
3. 选择 `SilentForever/xyj-voice-match-frontend`
4. 设置 `NEXT_PUBLIC_API_BASE` 环境变量
5. 点击 Deploy

---

## 4. Nginx 反向代理 + HTTPS（可选，替代 Vercel）

如果不用 Vercel，想把所有东西放在一台服务器上：

### 4.1 安装 Nginx + Certbot
```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

### 4.2 配置
```bash
sudo cp ~/xyj-voice-match/backend/nginx.conf.example /etc/nginx/sites-available/xyj-voice-match
sudo nano /etc/nginx/sites-available/xyj-voice-match
# 修改 server_name 为你的域名
sudo ln -sf /etc/nginx/sites-available/xyj-voice-match /etc/nginx/sites-enabled/
sudo nginx -t
```

### 4.3 申请 HTTPS 证书
```bash
sudo certbot --nginx -d your-domain.com
# 按提示完成
```

### 4.4 构建前端
```bash
cd ~/xyj-voice-match/frontend
npm ci && npm run build
# 将 .next/static 内容复制到 Nginx root 指定目录
```

---

## 5. 验证部署

### 后端 API
```bash
# 健康检查
curl http://127.0.0.1:8000/api/health

# 参考文本
curl http://127.0.0.1:8000/api/reference-text

# 角色列表
curl http://127.0.0.1:8000/api/voices | python3 -m json.tool | head -10
```

### 前端页面
- 访问你的域名，看到"声临其境 · 西游记"标题
- 看到参考文本"春日的风拂过山岗..."
- 点击"请 开 金 口"能启动录音

### 完整学生流程（用真浏览器测试）
1. 打开前端页面
2. 按文本朗读
3. 点击"请 开 金 口"开始录音
4. 等待 AI 分析
5. 看到 6 个特征标签 + 角色卡片

---

## 6. 目录结构
```
~/xyj-voice-match/
├── backend/                # Node.js 后端（2C2G 轻量版）
│   ├── src/
│   ├── Dockerfile
│   ├── docker-compose.yml   # 一键启动
│   ├── xyj-backend.service  # systemd 服务（非 Docker 模式用）
│   └── nginx.conf.example   # Nginx 配置模板
├── frontend/               # Next.js 前端
│   ├── app/page.tsx        # 学生主页
│   ├── app/admin/page.tsx  # 管理后台
│   └── tests/              # Playwright 测试
├── docs/                  # 设计文档
├── DEPLOYMENT.md          # 本文件
└── README.md              # 项目说明
```

---

## 7. 后续维护

### 查看后端日志
```bash
# Docker 模式
cd ~/xyj-voice-match/backend
docker compose logs -f backend

# 直接运行模式
journalctl -u xyj-backend -f
```

### 备份数据
```bash
cp ~/xyj-voice-match/backend/data/app.db ~/app.db.backup.$(date +%Y%m%d)
```

### 更新代码
```bash
cd ~/xyj-voice-match
git pull
# 前端重新部署
cd frontend && vercel --prod
# 后端重新构建
cd ../backend && docker compose up -d --build
```
