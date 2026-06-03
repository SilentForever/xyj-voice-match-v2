"""进程内简单限流：每 client_uuid 60s 内最多 1 次。"""
from __future__ import annotations

import time
from typing import Dict


class RateLimiter:
    def __init__(self, window_seconds: int = 60) -> None:
        self.window = window_seconds
        self._last: Dict[str, float] = {}

    def allow(self, key: str) -> bool:
        now = time.time()
        last = self._last.get(key)
        if last is None or (now - last) >= self.window:
            self._last[key] = now
            return True
        return False


limiter = RateLimiter(window_seconds=60)
