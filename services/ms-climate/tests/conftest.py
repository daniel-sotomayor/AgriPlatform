"""Aislamiento de la caché en memoria entre tests.

La caché multinivel del router vive en la instancia de módulo
`climate.cache`: sin limpiarla, un test que llena la caché deja
respuestas vivas y hace fallar al siguiente (p. ej. el test 502).
"""
import pytest

from app.routers import climate


@pytest.fixture(autouse=True)
def _reset_module_cache():
    climate.cache._memory.clear()
    climate.cache._inflight.clear()
    yield
    climate.cache._memory.clear()
    climate.cache._inflight.clear()
