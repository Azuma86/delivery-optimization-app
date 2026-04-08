import { ProblemDefinition } from "../types/planning";

export function createEmptyProblem(): ProblemDefinition {
  return {
    depot: null,
    customers: [],
    vehicles: [
      { id: "vehicle-1", name: "車両1", capacity: 12 },
      { id: "vehicle-2", name: "車両2", capacity: 12 }
    ],
    options: {
      solver: "ortools",
      time_limit_seconds: 10,
      allow_unassigned_customers: true,
      distance_unit: "haversine_km",
      drop_penalty: 1_000_000_000
    }
  };
}

export function createSampleProblem(): ProblemDefinition {
  return {
    depot: {
      id: "depot-1",
      name: "東京営業所",
      lat: 35.681236,
      lng: 139.767125
    },
    customers: [
      { id: "c1", name: "丸の内 1", lat: 35.6842, lng: 139.7638, demand: 3, note: "午前希望" },
      { id: "c2", name: "日本橋 2", lat: 35.6831, lng: 139.7742, demand: 4, note: "" },
      { id: "c3", name: "神田 3", lat: 35.6916, lng: 139.7709, demand: 2, note: "" },
      { id: "c4", name: "秋葉原 4", lat: 35.6984, lng: 139.773, demand: 5, note: "納品口 B" },
      { id: "c5", name: "上野 5", lat: 35.7138, lng: 139.7773, demand: 2, note: "" },
      { id: "c6", name: "浅草 6", lat: 35.711, lng: 139.7966, demand: 3, note: "" }
    ],
    vehicles: [
      { id: "vehicle-1", name: "車両1", capacity: 10 },
      { id: "vehicle-2", name: "車両2", capacity: 10 },
      { id: "vehicle-3", name: "車両3", capacity: 10 }
    ],
    options: {
      solver: "ortools",
      time_limit_seconds: 10,
      allow_unassigned_customers: true,
      distance_unit: "haversine_km",
      drop_penalty: 1_000_000_000
    }
  };
}
