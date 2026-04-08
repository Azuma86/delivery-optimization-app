from __future__ import annotations

from matrix.factory import get_matrix_provider
from solver.base import Solver
from solver.ortools_solver import ORToolsCVRPSolver


def get_solver(name: str = "ortools", matrix_provider_name: str = "osrm") -> Solver:
    normalized_name = name.lower().strip()
    if normalized_name == "ortools":
        return ORToolsCVRPSolver(matrix_provider=get_matrix_provider(matrix_provider_name))
    raise ValueError(f"未対応のソルバーです: {name}")
