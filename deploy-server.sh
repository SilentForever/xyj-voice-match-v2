#!/bin/bash
# 一键部署脚本：声临其境·西游记后端
# 适用：Ubuntu 22.04/24.04，2C2G
# 在腾讯云 Workbench 终端以 ubuntu 用户执行

set -e

echo "===== 1. 安装基础依赖 ====="
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ca-certificates ufw

echo "===== 2. 安装 Docker ====="
if ! command -v docker &> /dev/null; then
  curl -fsSL https://get.docker.com -o /tmp/get-docker.sh
  sudo sh /tmp/get-docker.sh
  sudo usermod -aG docker $USER
  echo "Docker 安装完成，需重新登录生效"
fi

echo "===== 3. 配置防火墙 ====="
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 8000/tcp
sudo ufw --force enable
sudo ufw status

echo "===== 4. 克隆代码 ====="
cd ~
if [ -d "xyj-voice-match" ]; then
  cd xyj-voice-match
  git pull
else
  git clone https://github.com/SilentForever/xyj-voice-match-frontend.git xyj-voice-match
  cd xyj-voice-match
fi

echo "===== 5. 配置后端 .env ====="
cd backend
cp .env.example .env
# 默认配置（你需要按需修改）
cat > .env <<EOF
PORT=8000
HOST=0.0.0.0
INFERENCE_BACKEND=mock
ADMIN_USER=admin
ADMIN_PASS=ChangeThisPassword123!
CORS_ORIGINS=*
RATE_LIMIT_SECONDS=60
MAX_AUDIO_SECONDS=7
MAX_AUDIO_BYTES=4194304
EOF
echo ".env 已生成（密码为默认，请修改）"

echo "===== 6. 启动后端 ====="
# 用 sudo 启动 docker（usermod 还没生效时）
sudo docker compose up -d --build

echo "===== 7. 验证 ====="
sleep 5
curl -s http://127.0.0.1:8000/api/health
echo ""
curl -s http://49.235.112.72:8000/api/health
echo ""

echo "===== 8. 显示日志 ====="
sudo docker compose logs --tail 20

echo ""
echo "===== 部署完成 ====="
echo "后端地址：http://49.235.112.72:8000"
echo "管理后台：http://49.235.112.72:8000/api/admin/voices"
echo "用户名：admin  密码：ChangeThisPassword123!"
echo ""
echo "下一步：在 Vercel 部署前端，环境变量 NEXT_PUBLIC_API_BASE=http://49.235.112.72:8000"
