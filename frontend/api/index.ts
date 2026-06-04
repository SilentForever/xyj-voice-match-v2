// Vercel Function 入口：把 Fastify 应用接到 Vercel 的 req/res
// Vercel 在 /api/* 收到请求时调用这个 handler

import type { VercelRequest, VercelResponse } from "@vercel/node";
import { buildApp } from "./_backend/app.js";

// 冷启动构建一次，热启动复用
let appPromise: Promise<any> | null = null;
function getApp() {
  if (!appPromise) appPromise = buildApp();
  return appPromise;
}

// 关键设置
export const config = {
  maxDuration: 10,  // Hobby 最大 10s（音频分析+FFT 约 3-5s，留足余量）
  api: {
    bodyParser: false, // 关闭 Vercel 默认 body 解析，让 @fastify/multipart 处理
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const app = await getApp();
  // Fastify 已 ready（buildApp 里 await ready()），直接把请求转给它
  app.server.emit("request", req, res);
}
