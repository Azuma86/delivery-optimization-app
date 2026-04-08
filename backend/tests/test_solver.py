from domain.models import Customer, Depot, ProblemDefinition, SolveOptions, Vehicle
from matrix.base import MatrixProvider
from matrix.models import MatrixData
from solver.ortools_solver import ORToolsCVRPSolver, pywrapcp


class StaticMatrixProvider(MatrixProvider):
    def build_matrices(self, problem: ProblemDefinition) -> MatrixData:
        return MatrixData(
            distance_matrix_m=[
                [0, 1_500, 1_000, 3_200],
                [1_500, 0, 900, 1_800],
                [1_000, 900, 0, 2_100],
                [3_200, 1_800, 2_100, 0],
            ],
            duration_matrix_s=[
                [0, 240, 180, 540],
                [240, 0, 150, 320],
                [180, 150, 0, 410],
                [540, 320, 410, 0],
            ],
        )


def build_problem(optimization_target: str = "duration") -> ProblemDefinition:
    return ProblemDefinition(
        depot=Depot(id="depot-1", name="営業所", lat=43.7384, lng=7.4246),
        customers=[
            Customer(id="c1", name="配送先1", lat=43.7392, lng=7.4261, demand=2),
            Customer(id="c2", name="配送先2", lat=43.7361, lng=7.4215, demand=2),
            Customer(id="c3", name="配送先3", lat=43.7420, lng=7.4290, demand=1),
        ],
        vehicles=[
            Vehicle(id="v1", name="車両1", capacity=3),
            Vehicle(id="v2", name="車両2", capacity=3),
        ],
        options=SolveOptions(time_limit_seconds=3, optimization_target=optimization_target),
    )


def test_solver_creates_routes_for_small_problem() -> None:
    if pywrapcp is None:
        return

    response = ORToolsCVRPSolver(matrix_provider=StaticMatrixProvider()).solve(build_problem())

    assert response.status in {"success", "warning"}
    assert response.summary.total_deliveries == 3
    assert response.summary.used_vehicles >= 1
    assert response.summary.total_distance > 0
    assert response.summary.total_duration_seconds > 0
    assert all(route.duration_seconds > 0 for route in response.routes)


def test_solver_supports_distance_objective() -> None:
    if pywrapcp is None:
        return

    response = ORToolsCVRPSolver(matrix_provider=StaticMatrixProvider()).solve(
        build_problem(optimization_target="distance")
    )

    assert response.status in {"success", "warning"}
    assert response.summary.total_distance > 0
