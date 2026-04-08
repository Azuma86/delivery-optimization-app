from __future__ import annotations

from abc import ABC, abstractmethod

from domain.models import ProblemDefinition, SolveResponse


class Solver(ABC):
    @abstractmethod
    def solve(self, problem: ProblemDefinition) -> SolveResponse:
        raise NotImplementedError
