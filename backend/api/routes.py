from __future__ import annotations

from fastapi import APIRouter

from domain.models import ProblemDefinition, SolveResponse, ValidationResult
from matrix.base import MatrixProviderError
from services.validation import validate_problem_definition
from solver.factory import get_solver

router = APIRouter(prefix="/api", tags=["planning"])


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/validate", response_model=ValidationResult)
def validate_problem(problem: ProblemDefinition) -> ValidationResult:
    return validate_problem_definition(problem)


@router.post("/solve", response_model=SolveResponse)
def solve_problem(problem: ProblemDefinition) -> SolveResponse:
    validation = validate_problem_definition(problem)
    if not validation.valid:
        return SolveResponse(status="error", violations=validation.errors)

    try:
        solver = get_solver(problem.options.solver, problem.options.matrix_provider)
        return solver.solve(problem)
    except ValueError:
        return SolveResponse(
            status="error",
            violations=[f"未対応の計算方法です: {problem.options.solver}"],
        )
    except MatrixProviderError as exc:
        return SolveResponse(status="error", violations=[str(exc)])
    except Exception:
        return SolveResponse(
            status="error",
            violations=["配送計画の作成中にエラーが発生しました。設定内容を見直して再実行してください。"],
        )
