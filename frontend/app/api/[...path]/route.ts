// app/api/[...path]/route.ts
// 通用 API 代理：Vercel → 腾讯云后端

// 强制函数跑在香港节点，离中国服务器近（避免跨境 RST/超时）
export const preferredRegion = "hkg1";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

const PASSTHROUGH_RESPONSE_HEADERS = [
  "content-type",
  "cache-control",
  "x-ratelimit-remaining",
  "x-ratelimit-reset",
  "etag",
];

async function proxy(
  request: Request,
  ctx: { params: { path: string[] } },
): Promise<Response> {
  // 诊断日志（Vercel → Project → Logs 能看到）
  console.log("[proxy] hit:", request.method, request.url);

  const path = (ctx.params?.path ?? []).join("/");
  const incoming = new URL(request.url);
  const target = `${BACKEND_URL}/api/${path}${incoming.search}`;

  console.log("[proxy] forwarding to:", target);

  // 过滤请求头
  const headers = new Headers();
  for (const [k, v] of request.headers.entries()) {
    if (ALLOWED_REQUEST_HEADERS.includes(k.toLowerCase())) {
      headers.set(k, v);
    }
  }

  const init: RequestInit = {
    method: request.method,
    headers,
  };

  if (request.method !== "GET" && request.method !== "HEAD" && request.body) {
    init.body = request.body;
    // Node.js fetch 转发流式 body 需要 duplex
    (init as any).duplex = "half";
  }

  const start = Date.now();
  try {
    const res = await fetch(target, init);
    const elapsed = Date.now() - start;
    console.log("[proxy] backend responded:", res.status, `in ${elapsed}ms`);

    const outHeaders = new Headers();
    for (const [k, v] of res.headers.entries()) {
      if (PASSTHROUGH_RESPONSE_HEADERS.includes(k.toLowerCase())) {
        outHeaders.set(k, v);
      }
    }
    outHeaders.set("Access-Control-Allow-Origin", "*");
    outHeaders.set("X-Proxy-Elapsed-Ms", String(elapsed));

    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: outHeaders,
    });
  } catch (err) {
    const elapsed = Date.now() - start;
    const message = err instanceof Error ? err.message : String(err);
    console.error("[proxy] fetch error after", elapsed, "ms:", message);

    return new Response(
      JSON.stringify({
        detail: {
          code: "proxy_error",
          message,
          target,
          elapsed_ms: elapsed,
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
