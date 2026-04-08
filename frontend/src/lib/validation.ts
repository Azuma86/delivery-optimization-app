import { ProblemDefinition } from "../types/planning";

export function validateProblem(problem: ProblemDefinition): string[] {
  const errors: string[] = [];

  if (!problem.depot) {
    errors.push("デポを設定してください。");
  }

  if (problem.customers.length === 0) {
    errors.push("配送先を1件以上登録してください。");
  }

  if (problem.vehicles.length === 0) {
    errors.push("車両を1台以上登録してください。");
  }

  if (problem.depot) {
    if (problem.depot.lat < -90 || problem.depot.lat > 90) {
      errors.push("デポの緯度が正しくありません。");
    }
    if (problem.depot.lng < -180 || problem.depot.lng > 180) {
      errors.push("デポの経度が正しくありません。");
    }
  }

  const customerIds = new Set<string>();
  let totalDemand = 0;
  for (const customer of problem.customers) {
    if (customerIds.has(customer.id)) {
      errors.push("配送先IDが重複しています。重複しないIDに変更してください。");
      break;
    }
    customerIds.add(customer.id);

    if (!customer.name.trim()) {
      errors.push(`配送先 ${customer.id} の名前を入力してください。`);
    }
    if (customer.demand <= 0) {
      errors.push(`配送先「${customer.name || customer.id}」の需要量は1以上で入力してください。`);
    }
    if (customer.lat < -90 || customer.lat > 90) {
      errors.push(`配送先「${customer.name || customer.id}」の緯度が正しくありません。`);
    }
    if (customer.lng < -180 || customer.lng > 180) {
      errors.push(`配送先「${customer.name || customer.id}」の経度が正しくありません。`);
    }
    totalDemand += Math.max(customer.demand, 0);
  }

  const vehicleIds = new Set<string>();
  let totalCapacity = 0;
  for (const vehicle of problem.vehicles) {
    if (vehicleIds.has(vehicle.id)) {
      errors.push("車両IDが重複しています。重複しないIDに変更してください。");
      break;
    }
    vehicleIds.add(vehicle.id);

    if (!vehicle.name.trim()) {
      errors.push(`車両 ${vehicle.id} の名前を入力してください。`);
    }
    if (vehicle.capacity <= 0) {
      errors.push(`車両「${vehicle.name || vehicle.id}」の積載量は1以上で入力してください。`);
    }
    totalCapacity += Math.max(vehicle.capacity, 0);
  }

  if (problem.vehicles.length > 0 && totalCapacity < totalDemand && !problem.options.allow_unassigned_customers) {
    errors.push(
      `車両容量が不足しています。総需要量 ${totalDemand} に対して、総積載量は ${totalCapacity} です。`
    );
  }

  if (problem.options.time_limit_seconds <= 0) {
    errors.push("計算時間は1秒以上で設定してください。");
  }

  return Array.from(new Set(errors));
}
