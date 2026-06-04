# 部署到腾讯云服务器

## 服务器信息
- **公网 IP**：49.235.112.72
- **实例 ID**：lhins-7p5ivwhu
- **操作系统**：OpenCloudOS（基于 RHEL/CentOS，不是 Ubuntu）

---

## 步骤 1：登录 Workbench

腾讯云控制台 → 轻量应用服务器 → 你的实例 → **登录** → 选 **Workbench** 或 **免密登录**（推荐先用 Workbench，免配置）

## 步骤 2：粘贴以下脚本到 Workbench 终端

```bash
# === 检查系统 ===
cat /etc/os-release | head -5
# 应该看到 OpenCloudOS 或 CentOS Stream

# === 安装基础依赖（OpenCloudOS 用 dnf）===
sudo dnf update -y
sudo dnf install -y git curl ca-certificates firewalld

# === 启动防火墙 ===
sudo systemctl enable --now firewalld
sudo firewall-cmd --permanent --add-port=22/tcp
sudo firewall-cmd --permanent --add-port=80/tcp
sudo firewall-cmd --permanent --add-port=443/tcp
sudo firewall-cmd --permanent --add-port=8000/tcp
sudo firewall-cmd --reload
sudo firewall-cmd --list-ports

# === 安装 Docker（OpenCloudOS 可直接用 docker repo）===
if ! command -v docker &> /dev/null; then
  sudo dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
  sudo dnf install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
  sudo systemctl enable --now docker
  sudo usermod -aG docker $USER
fi

# 验证 docker
docker --version
docker compose version

# === 克隆代码 ===
cd ~
if [ -d "xyj-voice-match" ]; then
  cd xyj-voice-match
  git pull
else
  git clone https://github.com/SilentForever/xyj-voice-match-frontend.git xyj-voice-match
  cd xyj-voice-match
fi

# === 配置后端 ===
cd backend
cp .env.example .env

# 生成一个 .env（务必改 ADMIN_PASS！）
cat > .env <<'EOF'
PORT=8000
HOST=0.0.0.0
INFERENCE_BACKEND=mock
ADMIN_USER=admin
ADMIN_PASS=你的强密码123!
CORS_ORIGINS=*
RATE_LIMIT_SECONDS=60
MAX_AUDIO_SECONDS=7
MAX_AUDIO_BYTES=4194304
EOF

# 启动后端
docker compose up -d --build

# 等待启动
sleep 8

# === 验证 ===
echo "--- 内部测试 ---"
curl -s http://127.0.0.1:8000/api/health
echo ""

echo "--- 公网测试 ---"
curl -s http://49.235.112.72:8000/api/health
echo ""

echo "--- 角色列表 ---"
curl -s http://49.235.112.72:8000/api/voices | python3 -c 'import json,sys;d=json.load(sys.stdin);print(f"已部署 {len(d)} 个角色: "+", ".join(v[\"name_cn\"] for v in d))' 2>/dev/null || curl -s http://49.235.112.72:8000/api/voices | head -c 200

echo ""
echo "--- Docker 日志 ---"
docker compose logs --tail 20
```

## 步骤 3：验证部署成功

在**你的电脑**浏览器打开：
- `http://49.235.112.72:8000/api/health` → 应返回 `{"ok":true,"backend":"mock"}`
- `http://49.235.112.72:8000/api/voices` → 应返回 7 个角色 JSON

## 步骤 4：部署前端

1. 打开 https://vercel.com/new
2. Import `SilentForever/xyj-voice-match-frontend`
3. 配置环境变量：`NEXT_PUBLIC_API_BASE` = `http://49.235.112.72:8000`
4. Deploy

## 常见问题

### Q1: docker 启动报 "permission denied"
解决：脚本里加了 `usermod -aG docker $USER`，需重新登录（执行 `exit` 然后重新连）

### Q2: 49.235.112.72:8000 在外网访问不到
排查：
```bash
# 1. 检查监听
ss -tlnp | grep 8000

# 2. 检查腾讯云安全组
# 控制台 → 实例 → 防火墙 → 添加规则：放通 8000 端口

# 3. 检查服务器防火墙
sudo firewall-cmd --list-ports
```

### Q3: 腾讯云"防火墙"和"安全组"是两层
- **实例防火墙**（firewalld）= 服务器内 iptables
- **控制台防火墙**（轻量应用服务器）= 公网入口规则，**必须在这里放通 8000 端口**！
  - 控制台 → 轻量应用服务器 → 实例 → 防火墙 → 添加规则

## 后续维护

```bash
# 查看日志
cd ~/xyj-voice-match/backend
docker compose logs -f

# 重启
docker compose restart

# 停止
docker compose down

# 更新代码
cd ~/xyj-voice-match
git pull
cd backend
docker compose up -d --build
```
