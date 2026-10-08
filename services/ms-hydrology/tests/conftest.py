"""Aislamiento de la caché en memoria entre tests."""
import pytest

from app.routers import river_flow


@pytest.fixture(autouse=True)
def _reset_module_cache():
    river_flow.cache._memory.clear()
    river_flow.cache._inflight.clear()
    yield
    river_flow.cache._memory.clear()
    river_flow.cache._inflight.clear()
