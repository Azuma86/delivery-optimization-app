from domain.models import Customer, Depot, ProblemDefinition, SolveOptions, Vehicle
from solver.ortools_solver import ORToolsCVRPSolver, pywrapcp


def test_solver_creates_routes_for_small_problem() -> None:
    if pywrapcp is None:
        return

    problem = ProblemDefinition(
        depot=Depot(id="depot-1", name="本社", lat=35.681236, lng=139.767125),
        customers=[
            Customer(id="c1", name="配送先1", lat=35.6895, lng=139.6917, demand=2),
            Customer(id="c2", name="配送先2", lat=35.7101, lng=139.8107, demand=2),
            Customer(id="c3", name="配送先3", lat=35.6586, lng=139.7454, demand=1),
        ],
        vehicles=[
            Vehicle(id="v1", name="車両1", capacity=3),
            Vehicle(id="v2", name="車両2", capacity=3),
        ],
        options=SolveOptions(time_limit_seconds=3),
    )

    response = ORToolsCVRPSolver().solve(problem)

    assert response.status in {"success", "warning"}
    assert response.summary.total_deliveries == 3
    assert response.summary.used_vehicles >= 1
    assert response.summary.total_distance > 0
