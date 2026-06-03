# 声临其境 · 西游记 - 前端部署说明

## 方式一：Vercel（最简单，推荐）

### 步骤
1. 确保仓库已推送到 GitHub
2. 访问 https://vercel.com/new 导入仓库
3. 在项目设置里配置环境变量：
   - `NEXT_PUBLIC_API_BASE` = 你的后端地址（例如 `https://api.your-domain.com`）
4. 点击部署即可

---

## 方式二：Nginx 静态托管

### 步骤
1. 先构建前端：
```bash
cd frontend
npm ci
npm run build
```
2. 将 `.next/static` 和 `public` 目录正确配置到 Nginx（参考同目录下的 nginx.conf.example）
