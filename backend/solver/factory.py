from __future__ import annotations

from solver.base import Solver
from solver.ortools_solver import ORToolsCVRPSolver


def get_solver(name: str = "ortools") -> Solver:
    normalized_name = name.lower().strip()
    if normalized_name == "ortools":
        return ORToolsCVRPSolver()
    raise ValueError(f"未対応のソルバーです: {name}")
