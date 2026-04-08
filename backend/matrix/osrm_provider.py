from __future__ import annotations

import os

import httpx

from domain.models import LocationPoint, ProblemDefinition
from matrix.base import MatrixProvider, MatrixProviderError
from matrix.models import MatrixData

DEFAULT_OSRM_BASE_URL = "http://localhost:5000"
DEFAULT_OSRM_TIMEOUT_SECONDS = 30.0


class OSRMMatrixProvider(MatrixProvider):
    def __init__(self, base_url: str | None = None, timeout_seconds: float | None = None) -> None:
        self.base_url = (base_url or os.getenv("OSRM_BASE_URL") or DEFAULT_OSRM_BASE_URL).rstrip("/")
        self.timeout_seconds = timeout_seconds or float(
            os.getenv("OSRM_TIMEOUT_SECONDS", str(DEFAULT_OSRM_TIMEOUT_SECONDS))
        )

    def build_matrices(self, problem: ProblemDefinition) -> MatrixData:
        if problem.depot is None:
            raise MatrixProviderError("デポを設定してください。")

        locations = [problem.depot, *problem.customers]
        coordinates = ";".join(f"{location.lng},{location.lat}" for location in locations)
        url = f"{self.base_url}/table/v1/{problem.options.osrm_profile}/{coordinates}"
        params = {
            "annotations": "distance,duration",
        }

        try:
            response = httpx.get(url, params=params, timeout=self.timeout_seconds)
            response.raise_for_status()
        except httpx.RequestError as exc:
            raise MatrixProviderError(
                "道路距離サービスに接続できませんでした。OSRM コンテナが起動しているか確認してください。"
            ) from exc
        except httpx.HTTPStatusError as exc:
            raise MatrixProviderError(
                "道路距離サービスの応答を取得できませんでした。OSRM の設定を確認してください。"
            ) from exc

        payload = response.json()
        if payload.get("code") != "Ok":
            message = payload.get("message") or "道路距離行列を作成できませんでした。"
            raise MatrixProviderError(f"OSRM の行列生成に失敗しました: {message}")

        distances = payload.get("distances")
        durations = payload.get("durations")
        if not isinstance(distances, list) or not isinstance(durations, list):
            raise MatrixProviderError("OSRM から距離または所要時間の行列を取得できませんでした。")

        return MatrixData(
            distance_matrix_m=self._normalize_matrix(distances, locations, "距離"),
            duration_matrix_s=self._normalize_matrix(durations, locations, "所要時間"),
        )

    @staticmethod
    def _normalize_matrix(
        raw_matrix: list[list[float | int | None]],
        locations: list[LocationPoint],
        label: str,
    ) -> list[list[int]]:
        normalized: list[list[int]] = []
        expected_size = len(locations)
        if len(raw_matrix) != expected_size:
            raise MatrixProviderError(f"OSRM から受け取った{label}行列のサイズが正しくありません。")

        for row_index, row in enumerate(raw_matrix):
            if len(row) != expected_size:
                raise MatrixProviderError(f"OSRM から受け取った{label}行列のサイズが正しくありません。")

            normalized_row: list[int] = []
            for column_index, value in enumerate(row):
                if value is None:
                    origin = locations[row_index]
                    destination = locations[column_index]
                    raise MatrixProviderError(
                        "一部の地点間で道路経路を見つけられませんでした。"
                        f" 出発地点 ({origin.lat:.5f}, {origin.lng:.5f}) と"
                        f" 到着地点 ({destination.lat:.5f}, {destination.lng:.5f}) を見直してください。"
                    )
                normalized_row.append(int(round(value)))
            normalized.append(normalized_row)

        return normalized
