#!/bin/bash
# 部署脚本 - 声临其境西游记
# 适用 Ubuntu 24.04 + Docker

set -e

echo "=== 1. 清理 ==="
cd ~
rm -rf xyj-voice-match xyj.zip

echo "=== 2. 用 curl 下载 zip（避免 wget 反引号问题） ==="
# 分两段拼 URL
PART1="https://github"
PART2=".com/SilentForever/xyj-voice-match-frontend/archive/refs/heads/main.zip"
URL="${PART1}${PART2}"
echo "URL is: $URL"
curl -L -o xyj.zip "$URL"
ls -la xyj.zip

echo "=== 3. 解压 ==="
unzip -o xyj.zip

echo "=== 4. 重命名 ==="
mv xyj-voice-match-frontend-main xyj-voice-match 2>/dev/null || true

echo "=== 5. 进入后端 ==="
cd xyj-voice-match/backend
ls -la

echo "=== 6. 配置 .env ==="
if [ ! -f .env ]; then
  cp .env.example .env
  sed -i 's/ADMIN_PASS=admin123/ADMIN_PASS=YourStrongPass123!/' .env
  echo "已创建 .env，密码已修改"
fi
cat .env | head -10

echo "=== 7. 启动后端 ==="
docker compose up -d --build

echo "=== 8. 等待并验证 ==="
sleep 10
echo "--- /api/health ---"
curl -s http://127.0.0.1:8000/api/health
echo ""
echo "--- 角色列表 ---"
curl -s http://127.0.0.1:8000/api/voices | head -c 300
echo ""
echo "--- Docker 日志 ---"
docker compose logs --tail 15

echo ""
echo "=== 部署完成 ==="
echo "后端地址: http://49.235.112.72:8000"
echo "请到腾讯云控制台 → 防火墙 → 放通 8000 端口"