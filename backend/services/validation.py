from __future__ import annotations

from domain.models import ProblemDefinition, ValidationResult


def _has_duplicate_ids(values: list[str]) -> bool:
    return len(values) != len(set(values))


def validate_problem_definition(problem: ProblemDefinition) -> ValidationResult:
    errors: list[str] = []

    if problem.depot is None:
        errors.append("デポを設定してください。")

    if not problem.customers:
        errors.append("配送先を1件以上登録してください。")

    if not problem.vehicles:
        errors.append("車両を1台以上登録してください。")

    if problem.depot is not None:
        if not -90 <= problem.depot.lat <= 90:
            errors.append("デポの緯度が正しくありません。")
        if not -180 <= problem.depot.lng <= 180:
            errors.append("デポの経度が正しくありません。")

    customer_ids = [customer.id for customer in problem.customers]
    if _has_duplicate_ids(customer_ids):
        errors.append("配送先IDが重複しています。重複しないIDに変更してください。")

    vehicle_ids = [vehicle.id for vehicle in problem.vehicles]
    if _has_duplicate_ids(vehicle_ids):
        errors.append("車両IDが重複しています。重複しないIDに変更してください。")

    total_demand = 0
    for customer in problem.customers:
        if not customer.name:
            errors.append(f"配送先 {customer.id} の名前を入力してください。")
        if customer.demand <= 0:
            errors.append(f"配送先「{customer.name or customer.id}」の需要量は1以上で入力してください。")
        if not -90 <= customer.lat <= 90:
            errors.append(f"配送先「{customer.name or customer.id}」の緯度が正しくありません。")
        if not -180 <= customer.lng <= 180:
            errors.append(f"配送先「{customer.name or customer.id}」の経度が正しくありません。")
        total_demand += max(customer.demand, 0)

    total_capacity = 0
    for vehicle in problem.vehicles:
        if not vehicle.name:
            errors.append(f"車両 {vehicle.id} の名前を入力してください。")
        if vehicle.capacity <= 0:
            errors.append(f"車両「{vehicle.name or vehicle.id}」の積載量は1以上で入力してください。")
        total_capacity += max(vehicle.capacity, 0)

    if problem.vehicles and total_capacity < total_demand and not problem.options.allow_unassigned_customers:
        errors.append(
            f"車両容量が不足しています。総需要量 {total_demand} に対して、総積載量は {total_capacity} です。"
        )

    if problem.options.time_limit_seconds <= 0:
        errors.append("計算時間は1秒以上で設定してください。")

    if problem.options.drop_penalty <= 0:
        errors.append("配送先未割当ペナルティは1以上で設定してください。")

    return ValidationResult(valid=not errors, errors=errors)
