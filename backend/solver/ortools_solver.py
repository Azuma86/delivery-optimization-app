from __future__ import annotations

from time import perf_counter

from domain.models import (
    Customer,
    LocationPoint,
    ProblemDefinition,
    Route,
    RouteStop,
    SolveResponse,
    SolveSummary,
)
from matrix.base import MatrixProvider, MatrixProviderError
from services.validation import validate_problem_definition
from solver.base import Solver

try:
    from ortools.constraint_solver import pywrapcp, routing_enums_pb2
except ImportError as exc:  # pragma: no cover - exercised only when dependency is missing
    pywrapcp = None
    routing_enums_pb2 = None
    ORTOOLS_IMPORT_ERROR = exc
else:
    ORTOOLS_IMPORT_ERROR = None


class ORToolsCVRPSolver(Solver):
    def __init__(self, matrix_provider: MatrixProvider) -> None:
        self.matrix_provider = matrix_provider

    def solve(self, problem: ProblemDefinition) -> SolveResponse:
        validation = validate_problem_definition(problem)
        if not validation.valid:
            return SolveResponse(status="error", violations=validation.errors)

        if pywrapcp is None or routing_enums_pb2 is None:
            return SolveResponse(
                status="error",
                violations=[
                    "最適化エンジンを起動できませんでした。OR-Tools のインストール状況を確認してください。"
                ],
            )

        start_time = perf_counter()
        try:
            matrix_data = self.matrix_provider.build_matrices(problem)
        except MatrixProviderError as exc:
            return SolveResponse(status="error", violations=[str(exc)])

        locations = [problem.depot, *problem.customers]
        objective_matrix = matrix_data.objective_matrix(problem.options.optimization_target)
        demands = [0, *[customer.demand for customer in problem.customers]]
        capacities = [vehicle.capacity for vehicle in problem.vehicles]

        manager = pywrapcp.RoutingIndexManager(len(locations), len(problem.vehicles), 0)
        routing = pywrapcp.RoutingModel(manager)

        def distance_callback(from_index: int, to_index: int) -> int:
            from_node = manager.IndexToNode(from_index)
            to_node = manager.IndexToNode(to_index)
            return objective_matrix[from_node][to_node]

        transit_callback_index = routing.RegisterTransitCallback(distance_callback)
        routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

        def demand_callback(from_index: int) -> int:
            from_node = manager.IndexToNode(from_index)
            return demands[from_node]

        demand_callback_index = routing.RegisterUnaryTransitCallback(demand_callback)
        routing.AddDimensionWithVehicleCapacity(
            demand_callback_index,
            0,
            capacities,
            True,
            "Capacity",
        )

        if problem.options.allow_unassigned_customers:
            for customer_index in range(1, len(locations)):
                routing.AddDisjunction(
                    [manager.NodeToIndex(customer_index)],
                    problem.options.drop_penalty,
                )

        search_parameters = pywrapcp.DefaultRoutingSearchParameters()
        search_parameters.first_solution_strategy = (
            routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
        )
        search_parameters.local_search_metaheuristic = (
            routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
        )
        search_parameters.time_limit.FromSeconds(problem.options.time_limit_seconds)

        solution = routing.SolveWithParameters(search_parameters)
        elapsed_ms = int((perf_counter() - start_time) * 1000)

        if solution is None:
            return SolveResponse(
                status="error",
                violations=[
                    "条件に合う配送計画を作成できませんでした。車両台数、積載量、配送先設定を確認してください。"
                ],
                elapsed_ms=elapsed_ms,
            )

        routes: list[Route] = []
        total_distance_m = 0
        total_duration_s = 0
        total_load = 0

        for vehicle_index, vehicle in enumerate(problem.vehicles):
            index = routing.Start(vehicle_index)
            route_distance_m = 0
            route_duration_s = 0
            route_load = 0
            route_stops = [
                RouteStop(
                    type="depot",
                    id=problem.depot.id,
                    name=problem.depot.name,
                    lat=problem.depot.lat,
                    lng=problem.depot.lng,
                )
            ]
            route_path = [LocationPoint(lat=problem.depot.lat, lng=problem.depot.lng)]
            visited_customers = 0

            while not routing.IsEnd(index):
                next_index = solution.Value(routing.NextVar(index))
                from_node = manager.IndexToNode(index)
                to_node = manager.IndexToNode(next_index)
                route_distance_m += matrix_data.distance_matrix_m[from_node][to_node]
                route_duration_s += matrix_data.duration_matrix_s[from_node][to_node]

                if not routing.IsEnd(next_index):
                    customer = problem.customers[to_node - 1]
                    route_stops.append(
                        RouteStop(
                            type="customer",
                            id=customer.id,
                            name=customer.name,
                            lat=customer.lat,
                            lng=customer.lng,
                            demand=customer.demand,
                            note=customer.note,
                        )
                    )
                    route_path.append(LocationPoint(lat=customer.lat, lng=customer.lng))
                    route_load += customer.demand
                    visited_customers += 1

                index = next_index

            if visited_customers == 0:
                continue

            route_stops.append(
                RouteStop(
                    type="depot",
                    id=problem.depot.id,
                    name=problem.depot.name,
                    lat=problem.depot.lat,
                    lng=problem.depot.lng,
                )
            )
            route_path.append(LocationPoint(lat=problem.depot.lat, lng=problem.depot.lng))

            total_distance_m += route_distance_m
            total_duration_s += route_duration_s
            total_load += route_load

            routes.append(
                Route(
                    vehicle_id=vehicle.id,
                    vehicle_name=vehicle.name,
                    distance=round(route_distance_m / 1000, 2),
                    duration_seconds=route_duration_s,
                    load=route_load,
                    capacity=vehicle.capacity,
                    utilization_rate=round((route_load / vehicle.capacity) * 100, 1),
                    stops=route_stops,
                    path=route_path,
                )
            )

        unassigned_customers = self._extract_unassigned_customers(problem, manager, routing, solution)
        violations: list[str] = []
        status = "success"
        if unassigned_customers:
            status = "warning"
            violations.append(
                "一部の配送先を割り当てできませんでした。車両容量や配送条件を見直してください。"
            )

        return SolveResponse(
            status=status,
            summary=SolveSummary(
                total_distance=round(total_distance_m / 1000, 2),
                total_duration_seconds=total_duration_s,
                used_vehicles=len(routes),
                total_deliveries=len(problem.customers) - len(unassigned_customers),
                total_load=total_load,
            ),
            routes=routes,
            unassigned_customers=unassigned_customers,
            violations=violations,
            elapsed_ms=elapsed_ms,
        )

    @staticmethod
    def _extract_unassigned_customers(
        problem: ProblemDefinition,
        manager: pywrapcp.RoutingIndexManager,
        routing: pywrapcp.RoutingModel,
        solution: pywrapcp.Assignment,
    ) -> list[Customer]:
        unassigned: list[Customer] = []
        for node_index, customer in enumerate(problem.customers, start=1):
            routing_index = manager.NodeToIndex(node_index)
            if solution.Value(routing.NextVar(routing_index)) == routing_index:
                unassigned.append(customer)
        return unassigned
