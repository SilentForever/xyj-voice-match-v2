// app/api/[...path]/route.ts
// 通用 API 代理：Vercel → 腾讯云后端
// 这样浏览器看到的是 HTTPS（同源），Vercel 服务端再走 HTTP 拉数据，避开 Mixed Content 限制
// 也不受 Vercel rewrite 跨网连接不稳的影响

const BACKEND_URL = process.env.BACKEND_URL || "http://49.235.112.72:8000";

const ALLOWED_REQUEST_HEADERS = [
  "content-type",
  "authorization",
  "x-client-id",
  "accept",
  "accept-language",
  "user-agent",
  "cookie",
];

async function proxy(
  request: Request,
  ctx: { params: { path: string[] } },
): Promise<Response> {
  const path = ctx.params.path.join("/");
  const incoming = new URL(request.url);
  const target = `${BACKEND_URL}/api/${path}${incoming.search}`;

  // 过滤请求头，避免把 host 等敏感头转给后端
  const headers = new Headers();
  for (const [k, v] of request.headers.entries()) {
    if (ALLOWED_REQUEST_HEADERS.includes(k.toLowerCase())) {
      headers.set(k, v);
    }
  }

  const init: RequestInit = {
    method: request.method,
    headers,
    // Node.js fetch 转发流式 body 需要 duplex
    // @ts-expect-error - duplex 在 lib.dom.d.ts 还没标准化
    duplex: "half",
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
  }

  try {
    const res = await fetch(target, init);

    // 透传后端响应头，加上 CORS 兜底
    const outHeaders = new Headers();
    const passthrough = [
      "content-type",
      "cache-control",
      "x-ratelimit-remaining",
      "x-ratelimit-reset",
      "etag",
    ];
    for (const [k, v] of res.headers.entries()) {
      if (passthrough.includes(k.toLowerCase())) {
        outHeaders.set(k, v);
      }
    }
    outHeaders.set("Access-Control-Allow-Origin", "*");

    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: outHeaders,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        detail: {
          code: "proxy_error",
          message: err instanceof Error ? err.message : String(err),
          target,
        },
      }),
      {
        status: 502,
        headers: {
          "content-type": "application/json",
          "access-control-allow-origin": "*",
        },
      },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Id",
      "Access-Control-Max-Age": "86400",
    },
  });
}
