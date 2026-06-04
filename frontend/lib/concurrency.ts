// 客户端并发控制：限制同时进行的 analyze 请求
// 50 人同时点击录音时，避免压垮 Vercel 函数
// 策略：最多 3 个并发，第 4 个起进入队列（最多 8 个排队），超出直接返回"服务器繁忙"

const MAX_CONCURRENT = 3;
const MAX_QUEUE = 8;

let active = 0;
const queue: Array<() => void> = [];
let totalRejected = 0;

function pump() {
  while (active < MAX_CONCURRENT && queue.length > 0) {
    const job = queue.shift()!;
    active++;
    job();
  }
}

export interface ConcurrencyError extends Error {
  code: "server_busy" | "queue_overflow";
}

export async function withConcurrency<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) {
    if (queue.length >= MAX_QUEUE) {
      totalRejected++;
      const e: ConcurrencyError = Object.assign(
        new Error("当前提交人数过多，请 30 秒后再试"),
        { code: "server_busy" as const },
      );
      throw e;
    }
    await new Promise<void>((resolve) => queue.push(resolve));
  }
  active++;
  try {
    return await fn();
  } finally {
    active--;
    pump();
  }
}

export function getConcurrencyStats() {
  return { active, queued: queue.length, rejected: totalRejected };
}
