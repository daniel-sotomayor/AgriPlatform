"""Caché en memoria con TTL y candado anti-stampede."""
from __future__ import annotations

import asyncio
import time
from typing import Any, Optional


class TTLCache:
    def __init__(self, default_ttl: float = 3600.0):
        self._items: dict[str, tuple[float, Any]] = {}
        self._locks: dict[str, asyncio.Lock] = {}
        self._default_ttl = default_ttl

    def get(self, key: str) -> Optional[Any]:
        hit = self._items.get(key)
        if not hit:
            return None
        ts, value = hit
        if time.time() - ts >= self._default_ttl:
            self._items.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Any) -> None:
        self._items[key] = (time.time(), value)

    def lock(self, key: str) -> asyncio.Lock:
        if key not in self._locks:
            self._locks[key] = asyncio.Lock()
        return self._locks[key]
