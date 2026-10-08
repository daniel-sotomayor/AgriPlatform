"""Caché multinivel con single-flight por clave (anti-stampede).

Niveles:
  1. Memoria in-process con TTL — siempre activa; en producción es el
     único nivel útil (Redis está deshabilitado en Render).
  2. Redis — opcional: solo si `connect()` logra ping (en prod no).

`get_or_set(key, factory, ttl)` deduplica las peticiones concurrentes de
la misma clave: solo una ejecuta `factory` y el resto espera su resultado
(compartido). Si `factory` falla, todos los espera reciben la excepción y
la clave se libera para reintentos posteriores.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import time
from typing import Any, Awaitable, Callable, Optional

import redis.asyncio as redis

logger = logging.getLogger(__name__)


class CacheService:
    def __init__(self):
        self.redis: Optional[redis.Redis] = None
        self._memory: dict[str, tuple[float, Any]] = {}
        self._inflight: dict[str, asyncio.Task] = {}

    async def connect(self):
        try:
            self.redis = redis.Redis(
                host=os.getenv("REDIS_HOST", "localhost"),
                port=int(os.getenv("REDIS_PORT", "6379")),
                decode_responses=True,
                socket_connect_timeout=5,
            )
            await self.redis.ping()
            logger.info("[Cache] Connected to Redis")
        except Exception as e:
            logger.warning(
                f"[Cache] Redis unavailable ({e}); usando solo caché en memoria"
            )
            self.redis = None

    async def disconnect(self):
        if self.redis:
            await self.redis.close()
        self._memory.clear()
        self._inflight.clear()

    # ------------------------------------------------------------------ #
    # Nivel memoria (in-process, siempre disponible)
    # ------------------------------------------------------------------ #
    def _mem_get(self, key: str) -> Optional[Any]:
        hit = self._memory.get(key)
        if not hit:
            return None
        expires_at, value = hit
        if time.time() >= expires_at:
            self._memory.pop(key, None)
            return None
        return value

    def _mem_set(self, key: str, value: Any, ttl_seconds: int) -> None:
        # Límite defensivo: si llegan muchas claves, no crecer sin control
        if len(self._memory) > 10_000:
            now = time.time()
            expired = [k for k, (exp, _) in self._memory.items() if exp <= now]
            for k in expired:
                self._memory.pop(k, None)
            while len(self._memory) > 10_000:
                self._memory.pop(next(iter(self._memory)))
        self._memory[key] = (time.time() + ttl_seconds, value)

    # ------------------------------------------------------------------ #
    # API básica (compatibilidad con routers existentes)
    # ------------------------------------------------------------------ #
    async def get(self, key: str) -> Optional[Any]:
        value = self._mem_get(key)
        if value is not None:
            return value
        if not self.redis:
            return None
        try:
            data = await self.redis.get(key)
            if data:
                value = json.loads(data)
                # rehidratar el nivel memoria
                self._mem_set(key, value, 300)
                return value
            return None
        except Exception as e:
            logger.error(f"[Cache] Get error: {e}")
            return None

    async def set(self, key: str, value: Any, ttl_seconds: int = 3600) -> bool:
        self._mem_set(key, value, ttl_seconds)
        if not self.redis:
            return False
        try:
            await self.redis.set(key, json.dumps(value, default=str), ex=ttl_seconds)
            return True
        except Exception as e:
            logger.error(f"[Cache] Set error: {e}")
            return False

    async def delete(self, key: str) -> bool:
        self._memory.pop(key, None)
        if not self.redis:
            return False
        try:
            await self.redis.delete(key)
            return True
        except Exception as e:
            logger.error(f"[Cache] Delete error: {e}")
            return False

    async def exists(self, key: str) -> bool:
        if self._mem_get(key) is not None:
            return True
        if not self.redis:
            return False
        try:
            return await self.redis.exists(key) > 0
        except Exception as e:
            logger.error(f"[Cache] Exists error: {e}")
            return False

    # ------------------------------------------------------------------ #
    # Single-flight: una sola ejecución de factory por clave
    # ------------------------------------------------------------------ #
    async def get_or_set(
        self,
        key: str,
        factory: Callable[[], Awaitable[Any]],
        ttl_seconds: int = 3600,
    ) -> tuple[Any, bool]:
        """Devuelve (value, cached)."""
        cached = await self.get(key)
        if cached is not None:
            return cached, True

        task = self._inflight.get(key)
        if task is None:
            task = asyncio.create_task(self._produce(key, factory, ttl_seconds))
            self._inflight[key] = task

            def _done(t: asyncio.Task, _key: str = key) -> None:
                if self._inflight.get(_key) is t:
                    self._inflight.pop(_key, None)

            task.add_done_callback(_done)

        # await compartido: todos los concurrentes reciben el mismo resultado
        # (o la misma excepción); cancelar un wait no cancela el task.
        value = await task
        return value, False

    async def _produce(
        self,
        key: str,
        factory: Callable[[], Awaitable[Any]],
        ttl_seconds: int,
    ) -> Any:
        value = await factory()
        if value is not None:
            await self.set(key, value, ttl_seconds=ttl_seconds)
        return value
