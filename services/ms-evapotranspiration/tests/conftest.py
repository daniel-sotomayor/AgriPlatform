"""Aislamiento de la caché en memoria entre tests."""
import pytest

from app.routers import irrigation


@pytest.fixture(autouse=True)
def _reset_module_cache():
    irrigation.cache._memory.clear()
    irrigation.cache._inflight.clear()
    yield
    irrigation.cache._memory.clear()
    irrigation.cache._inflight.clear()
