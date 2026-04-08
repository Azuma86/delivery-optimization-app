from __future__ import annotations

from abc import ABC, abstractmethod

from domain.models import ProblemDefinition
from matrix.models import MatrixData


class MatrixProviderError(Exception):
    pass


class MatrixProvider(ABC):
    @abstractmethod
    def build_matrices(self, problem: ProblemDefinition) -> MatrixData:
        raise NotImplementedError
