# 声临其境 · 西游记 - 2C2G 云服务器部署流程

## 目录
1. 服务器环境准备
2. 后端部署（Node.js + Docker）
3. 前端部署（Vercel 或静态托管）
4. Nginx 反向代理配置
5. 验证与后续维护

---

## 1. 服务器环境准备

假设服务器为 **Ubuntu 22.04 / 24.04**，2C2G 配置。

### 1.1 安装基础依赖
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl wget ca-certificates gnupg lsb-release
```

### 1.2 安装 Node.js 20.x（推荐）
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v && npm -v  # 验证
```

### 1.3 安装 Docker 和 Docker Compose（可选但推荐）
```bash
# 安装 Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
newgrp docker

# 验证
docker --version
docker compose version
```

### 1.4 克隆仓库
```bash
cd ~
git clone https://github.com/SilentForever/xyj-voice-match-frontend.git xyj-voice-match
cd xyj-voice-match
```

---

## 2. 后端部署（2C2G 优化）

### 方案 A：使用 Docker Compose（推荐）
```bash
cd ~/xyj-voice-match/backend
cp .env.example .env
# 按需编辑 .env（主要改 ADMIN_PASS、CORS_ORIGINS）
nano .env

# 启动
docker compose up -d

# 查看日志
docker compose logs -f backend
```

### 方案 B：不使用 Docker，直接运行
```bash
cd ~/xyj-voice-match/backend
npm ci

# 构建
npm run build

# 先测试运行
node dist/index.js
```

---

## 3. 前端部署

### 方案 A：Vercel（最简单，推荐）
```bash
cd ~/xyj-voice-match/frontend
npm install -g vercel
vercel login
vercel --prod  # 一键部署
```

### 方案 B：Nginx 静态托管
```bash
cd ~/xyj-voice-match/frontend
npm ci
npm run build  # 生成 .next 或 out 目录（看 next.config.js）
```

---

## 4. Nginx 反向代理与 HTTPS

### 4.1 安装 Nginx
```bash
sudo apt install -y nginx
```

### 4.2 配置 Nginx
```bash
sudo nano /etc/nginx/sites-available/xyj-voice-match
```

### 4.3 申请免费 HTTPS（Let's Encrypt）
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

---

## 5. 验证部署

1. 访问前端域名/地址，确认页面正常
2. 测试学生录音流程（先模拟一个音频上传）
3. 访问 /admin 页面，用 Basic Auth 验证管理功能

---

## 6. 后续维护

- 查看后端日志（Docker）：`cd ~/xyj-voice-match/backend && docker compose logs -f`
- 查看后端日志（直接运行）：`journalctl -u xyj-backend -f`
- 备份数据库：`cp ~/xyj-voice-match/backend/data/app.db ~/app.db.backup.$(date +%Y%m%d)`
