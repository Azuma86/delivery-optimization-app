from __future__ import annotations

from matrix.base import MatrixProvider
from matrix.osrm_provider import OSRMMatrixProvider


def get_matrix_provider(name: str = "osrm") -> MatrixProvider:
    normalized_name = name.lower().strip()
    if normalized_name == "osrm":
        return OSRMMatrixProvider()
    raise ValueError(f"未対応の行列プロバイダーです: {name}")
