# 声临其境 · 西游记 —— 腾讯云 2C2G Ubuntu 24.04 部署实战

> 实战时间：2026-06-04
> 文档性质：**可复用模板**（替换 `<服务器公网IP>` 即可用于任意 Ubuntu 24.04 2C2G 服务器）
> 部署结果：✅ 后端 Docker 容器 `xyj-voice-match-backend-1` 已 `Up`，`/api/health` 返回 `{"ok":true,"backend":"mock"}`

### 占位符说明
文档中所有 `<服务器公网IP>` 需替换为你的腾讯云服务器公网 IP（例如 `49.235.112.72`）。

---

## 1. 整体架构

```
学生录音（浏览器麦克风）
    │
    ▼
后端（`<服务器公网IP>:8000`） ──→ 只做音频特征提取（6 维标签）
    │                              [响度, 音调, 音色×4]
    ▼
前端（Vercel） ──→ 本地计算 Jaccard + 角色卡片渲染
```

- **后端**：Node.js 20 + Fastify + Docker，2C2G 上跑得动
- **前端**：Next.js，部署到 Vercel（免运维、全球 CDN）
- **Jaccard 计算**：放在前端纯 TypeScript 实现，零后端压力

> 关键决策：2C2G 跑不动 GPU 推理，所以后端使用 `INFERENCE_BACKEND=mock`（基于规则的模拟推理），Jaccard 和卡片全部丢给前端。

---

## 2. 服务器目录结构

最终文件落在 `/opt/xyj-voice-match/`（不是 `$HOME`）：

```
/opt/xyj-voice-match/
├── docker-compose.yml
├── Dockerfile
├── package.json
├── package-lock.json
├── tsconfig.json
├── .env                  # 已创建，密码已改
└── src/
    ├── index.ts
    ├── core/
    ├── models/
    └── routes/
```

> 一开始用 `~/xyj-voice-match/` 也可以，但 `/opt/<app-name>/` 是更标准的 Linux 部署目录。

---

## 3. 部署流程（实际跑通的版本）

### 3.1 为什么用 zip + GitHub Release 中转？

腾讯云 Workbench 终端有个**坑**：往终端粘贴的 URL 会被自动加上一对反引号 ``` `...` ```，导致 `wget` / `curl` 把整段反引号当 shell 命令解析。

`git clone` 也失败：
- `GnuTLS recv error (-110)`：TLS 握手超时
- `fatal: Authentication failed`：Workbench 强制 PAT 认证
- `git://` 9418 端口被挡：防火墙限制

**解决方案**：沙箱里把后端打成 `backend-only.zip`（约 41 KB）→ 上传到 GitHub Release → 服务器用 `wget` 下载 GitHub Release 上的 zip（Release URL 不含反引号问题字符）。

```bash
# 沙箱里打包（前置步骤）
cd /workspace
zip -r backend-only.zip backend -x "backend/node_modules/*" "backend/data/*" "backend/.next/*"
# 上传 backend-only.zip 到 GitHub Release v0.1
# Release URL: https://github.com/SilentForever/xyj-voice-match-frontend/releases/download/v0.1/backend-only.zip
```

### 3.2 在服务器上下载并解压

```bash
cd /opt
sudo mkdir -p /opt/xyj-voice-match
cd /opt/xyj-voice-match
wget https://github.com/SilentForever/xyj-voice-match-frontend/releases/download/v0.1/backend-only.zip
unzip -o backend-only.zip
# 把 backend/ 里面的东西提到当前目录
shopt -s dotglob
mv backend/* .
rmdir backend
shopt -u dotglob
rm backend-only.zip
ls -la
```

### 3.3 配置 Docker 国内镜像

Docker Hub 直连经常超时（`failed to resolve source metadata for docker.io/library/node:20-alpine`），USTC 镜像 (`docker.mirrors.ustc.edu.cn`) 出现 `NXDOMAIN`（关停），最后用的是这两个：

```bash
sudo tee /etc/docker/daemon.json <<'EOF'
{
  "registry-mirrors": [
    "https://docker.1ms.run",
    "https://docker.ketches.cn"
  ]
}
EOF
sudo systemctl restart docker
```

验证：

```bash
docker info | grep -A 5 "Registry Mirrors"
# 应该看到:
#  Registry Mirrors:
#   https://docker.1ms.run/
#   https://docker.ketches.cn/
```

### 3.4 创建 `.env`（关键陷阱）

`cp .env.example .env` 在某些解压场景下会失败（`mv` 不匹配点开头文件）。**直接用 heredoc 手动写**：

```bash
cat > /opt/xyj-voice-match/.env <<'EOF'
INFERENCE_BACKEND=mock
ADMIN_USER=admin
ADMIN_PASS=YourStrongPass123!
CORS_ORIGINS=*
PORT=8000
HOST=0.0.0.0
RATE_LIMIT_SECONDS=60
MAX_AUDIO_SECONDS=7
MAX_AUDIO_BYTES=4194304
EOF
```

> `ADMIN_PASS` 一定要改成自己的强密码！`CORS_ORIGINS=*` 是为了方便联调，前端域名确定后改成具体域名。

### 3.5 Dockerfile（已验证）

`/opt/xyj-voice-match/Dockerfile`：

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src ./src
COPY .env.example ./.env
RUN npm run build
EXPOSE 8000
ENV NODE_ENV=production
CMD ["node", "dist/index.js"]
```

### 3.6 docker-compose.yml（已验证）

`/opt/xyj-voice-match/docker-compose.yml`：

```yaml
services:
  backend:
    build: .
    ports:
      - "8000:8000"
    env_file:
      - .env
    volumes:
      - ./data:/app/data
    restart: unless-stopped
    deploy:
      resources:
        limits:
          cpus: '2.0'
          memory: 2G
```

> 已去掉 `version: '3.8'`（Docker Compose v2 不再需要，避免 `WARN` 噪音）。

### 3.7 启动 + 验证

```bash
cd /opt/xyj-voice-match
docker compose up -d --build

# 看状态
docker compose ps

# 看日志
docker compose logs --tail 30

# 测健康检查
curl -s http://127.0.0.1:8000/api/health
# 预期: {"ok":true,"backend":"mock"}
```

预期日志（成功标志）：

```
backend-1  | [INFO] Server listening at http://127.0.0.1:8000
backend-1  | [INFO] listening on 0.0.0.0:8000 (backend=mock)
```

---

## 4. 腾讯云控制台放通 8000 端口

服务器内 ufw / iptables 是开的，但**腾讯云控制台防火墙是另一层**，必须单独配：

1. 登录 https://console.cloud.tencent.com/lighthouse
2. 轻量应用服务器 → 你的实例
3. 左侧 **防火墙** → **添加规则**
4. 配置：
   - 协议：`TCP`
   - 端口：`8000`
   - 策略：`允许`
   - 备注：`xyj-voice-match-backend`
5. 点确定

等 10 秒后，在自己电脑浏览器打开：

```
http://<服务器公网IP>:8000/api/health
```

应返回 `{"ok":true,"backend":"mock"}`。

---

## 5. 前端部署到 Vercel

### 5.1 一键导入

1. 打开 https://vercel.com/new
2. **Import Git Repository** → 选 `SilentForever/xyj-voice-match-frontend`
3. Framework Preset 选 **Next.js**（自动识别）
4. **Environment Variables** 加一项：
   - Name: `NEXT_PUBLIC_API_BASE`
   - Value: `http://<服务器公网IP>:8000`
5. 点 **Deploy**

### 5.2 验证前后端联通

部署完打开 Vercel 域名，看到：
- 标题"声临其境 · 西游记"
- 参考文本"春日的风拂过山岗..."
- 6 张角色卡片（孙悟空、唐僧、八戒等）
- 点击"请 开 金 口"能录音

---

## 6. 常用运维命令

```bash
# 进入部署目录
cd /opt/xyj-voice-match

# 看容器状态
docker compose ps

# 实时日志
docker compose logs -f

# 重启服务
docker compose restart

# 停服务
docker compose down

# 重新构建（代码更新后）
docker compose up -d --build

# 备份 SQLite 数据库
cp data/app.db data/app.db.backup.$(date +%Y%m%d)

# 备份录音文件
tar czf data/audios.backup.$(date +%Y%m%d).tar.gz data/audios/
```

---

## 7. 这次踩过的坑（备忘）

| 坑 | 原因 | 解决 |
|---|---|---|
| `sudo: dnf: command not found` | 以为是 OpenCloudOS，实际是 Ubuntu 24.04 | 用 `apt` / `ufw` |
| `GnuTLS recv error (-110)` | GitHub TLS 握手不稳 | 改用 zip + Release |
| `fatal: Authentication failed` | Workbench 强制 PAT | 改用 zip + Release |
| `git://` 9418 端口被挡 | 防火墙 | 改用 HTTPS / zip |
| `ERROR 404: Not Found` | Workbench 给 URL 加反引号，wget 实际拿到反引号 | Release URL 走 wget |
| Docker 拉镜像超时 | Docker Hub 不稳 | 配 `docker.1ms.run` |
| `docker.mirrors.ustc.edu.cn: NXDOMAIN` | USTC 关停了部分镜像 | 换 `docker.1ms.run` |
| `cp: cannot stat '.env.example'` | `mv *` 不匹配点开头文件 | 用 `cat > .env <<EOF` |
| `WARN: version is obsolete` | Docker Compose v2 不需要 | 从 yml 删除 `version` 行 |
| `listen EADDRINUSE :8000` | 端口被占 | `docker compose down` 再起 |

---

## 8. 后续路线图

- [ ] **短期**：HTTPS（用 Caddy 替代 Nginx，自动申请证书）
- [ ] **中期**：把 `INFERENCE_BACKEND` 从 `mock` 切到 `librosa` 真实推理
- [ ] **中期**：限制 `CORS_ORIGINS` 为具体的前端域名
- [ ] **长期**：迁移到腾讯云 CLS（日志）+ 监控告警

---

**部署成功状态**（截至 2026-06-04）：

| 组件 | 状态 | 地址 |
|---|---|---|
| 后端容器 | ✅ Up 1 min | `xyj-voice-match-backend-1` |
| 后端 API | ✅ 200 OK | `http://<服务器公网IP>:8000/api/health` |
| 防火墙 8000 | ⏳ 待用户在控制台放通 | — |
| 前端 Vercel | ⏳ 待用户导入部署 | — |
