"""Tests de la caché multinivel (memoria + single-flight)."""
import asyncio
import time

from app.services.cache import CacheService


def test_memory_get_set_roundtrip():
    cache = CacheService()

    async def run():
        assert await cache.get("k") is None
        await cache.set("k", {"a": 1}, ttl_seconds=60)
        return await cache.get("k")

    assert asyncio.run(run()) == {"a": 1}


def test_memory_ttl_expiry():
    cache = CacheService()

    async def run():
        await cache.set("k", "v", ttl_seconds=0)
        await asyncio.sleep(0.01)
        return await cache.get("k")

    assert asyncio.run(run()) is None


def test_get_or_set_miss_then_hit():
    cache = CacheService()
    calls = {"n": 0}

    async def factory():
        calls["n"] += 1
        return {"value": 42}

    async def run():
        first, cached_first = await cache.get_or_set("key", factory, ttl_seconds=60)
        second, cached_second = await cache.get_or_set("key", factory, ttl_seconds=60)
        return first, cached_first, second, cached_second

    first, cached_first, second, cached_second = asyncio.run(run())
    assert first == {"value": 42}
    assert cached_first is False
    assert second == {"value": 42}
    assert cached_second is True
    assert calls["n"] == 1


def test_get_or_set_single_flight_under_concurrency():
    """10 peticiones concurrentes de la misma clave → 1 sola ejecución."""
    cache = CacheService()
    calls = {"n": 0}

    async def factory():
        calls["n"] += 1
        await asyncio.sleep(0.05)
        return {"v": calls["n"]}

    async def run():
        return await asyncio.gather(
            *(cache.get_or_set("same", factory, ttl_seconds=60) for _ in range(10))
        )

    results = asyncio.run(run())
    assert calls["n"] == 1
    assert all(value == {"v": 1} for value, _ in results)
    assert [cached for _, cached in results].count(True) == 0


def test_get_or_set_different_keys_do_not_block_each_other():
    cache = CacheService()
    calls = {"n": 0}

    async def factory_a():
        calls["n"] += 1
        await asyncio.sleep(0.05)
        return "a"

    async def run():
        return await asyncio.gather(
            cache.get_or_set("ka", factory_a, ttl_seconds=60),
            cache.get_or_set("kb", factory_a, ttl_seconds=60),
        )

    asyncio.run(run())
    assert calls["n"] == 2


def test_get_or_set_failure_propagates_and_recovers():
    """Si la factory falla, todos los waiters reciben el error y la clave queda libre."""
    cache = CacheService()
    calls = {"n": 0}

    async def failing():
        calls["n"] += 1
        raise RuntimeError("upstream down")

    async def run():
        results = await asyncio.gather(
            *(cache.get_or_set("err", failing, ttl_seconds=60) for _ in range(3)),
            return_exceptions=True,
        )
        # reintento posterior con factory sana
        ok = await cache.get_or_set("err", lambda: asyncio.sleep(0, "ok"), ttl_seconds=60)
        return results, ok

    results, ok = asyncio.run(run())
    assert all(isinstance(r, RuntimeError) for r in results)
    assert calls["n"] == 1
    assert ok == ("ok", False)


def test_set_is_visible_to_get_without_redis():
    cache = CacheService()
    assert cache.redis is None

    async def run():
        await cache.set("x", [1, 2, 3], ttl_seconds=30)
        return await cache.get("x")

    assert asyncio.run(run()) == [1, 2, 3]


def test_exists_and_delete_on_memory_level():
    cache = CacheService()

    async def run():
        await cache.set("y", 1, ttl_seconds=30)
        exists_before = await cache.exists("y")
        await cache.delete("y")
        return exists_before, await cache.get("y"), await cache.exists("y")

    exists_before, after_delete, exists_after = asyncio.run(run())
    assert exists_before is True
    assert after_delete is None
    assert exists_after is False


def test_memory_cap_evicts_oldest():
    cache = CacheService()

    async def run():
        for i in range(10_100):
            await cache.set(f"k{i}", i, ttl_seconds=3600)
        return len(cache._memory)

    assert asyncio.run(run()) <= 10_001
    assert time.time() > 0


def test_cache_control_header_on_successful_get():
    """Los GET 200 llevan Cache-Control público de 30 s (nivel HTTP)."""
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)
    r = client.get("/health")
    assert r.status_code == 200
    assert r.headers.get("cache-control") == "public, max-age=30"


def test_cache_control_header_absent_on_error():
    from fastapi.testclient import TestClient
    from app.main import app

    client = TestClient(app)
    r = client.get("/ruta-que-no-existe")
    assert r.status_code == 404
    assert r.headers.get("cache-control") is None
