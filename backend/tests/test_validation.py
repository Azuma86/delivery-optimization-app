from domain.models import Customer, Depot, ProblemDefinition, SolveOptions, Vehicle
from services.validation import validate_problem_definition


def build_problem(**overrides) -> ProblemDefinition:
    problem = ProblemDefinition(
        depot=Depot(id="depot-1", name="本社", lat=35.681236, lng=139.767125),
        customers=[
            Customer(id="c1", name="配送先1", lat=35.69, lng=139.76, demand=3),
            Customer(id="c2", name="配送先2", lat=35.7, lng=139.75, demand=4),
        ],
        vehicles=[
            Vehicle(id="v1", name="車両1", capacity=4),
            Vehicle(id="v2", name="車両2", capacity=5),
        ],
        options=SolveOptions(time_limit_seconds=5),
    )
    return problem.model_copy(update=overrides)


def test_validation_accepts_valid_problem() -> None:
    result = validate_problem_definition(build_problem())

    assert result.valid is True
    assert result.errors == []


def test_validation_rejects_missing_depot() -> None:
    result = validate_problem_definition(build_problem(depot=None))

    assert result.valid is False
    assert "デポを設定してください。" in result.errors


def test_validation_rejects_capacity_shortage() -> None:
    result = validate_problem_definition(
        build_problem(
            vehicles=[Vehicle(id="v1", name="車両1", capacity=3)],
            options=SolveOptions(time_limit_seconds=5, allow_unassigned_customers=False),
        )
    )

    assert result.valid is False
    assert any("車両容量が不足" in message for message in result.errors)
