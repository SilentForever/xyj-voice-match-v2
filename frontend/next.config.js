/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 默认同源（Vercel 部署后端到同项目）；本地 dev 时通过 NEXT_PUBLIC_API_BASE=http://127.0.0.1:8000 覆盖
  env: {
    NEXT_PUBLIC_API_BASE: process.env.NEXT_PUBLIC_API_BASE || "",
  },
};

module.exports = nextConfig;
