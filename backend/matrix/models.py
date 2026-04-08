from __future__ import annotations

from dataclasses import dataclass


@dataclass(slots=True)
class MatrixData:
    distance_matrix_m: list[list[int]]
    duration_matrix_s: list[list[int]]

    def objective_matrix(self, optimization_target: str) -> list[list[int]]:
        if optimization_target == "distance":
            return self.distance_matrix_m
        return self.duration_matrix_s
