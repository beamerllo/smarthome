"""Простой лимит запросов по IP (в памяти одного процесса)."""
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request

_hits: dict[tuple[str, str], deque] = defaultdict(deque)
_lock = Lock()


def rate_limit(scope: str, limit: int, window: int = 60):
    def check(request: Request) -> None:
        ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        with _lock:
            hits = _hits[(scope, ip)]
            while hits and now - hits[0] >= window:
                hits.popleft()
            if len(hits) >= limit:
                retry = int(window - (now - hits[0])) + 1
                raise HTTPException(
                    429,
                    "Слишком много попыток. Подождите немного и повторите.",
                    headers={"Retry-After": str(retry)},
                )
            hits.append(now)

    return check
