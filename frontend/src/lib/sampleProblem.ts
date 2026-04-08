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
      matrix_provider: "osrm",
      optimization_target: "duration",
      time_limit_seconds: 10,
      allow_unassigned_customers: true,
      drop_penalty: 1_000_000_000,
      osrm_profile: "driving"
    }
  };
}

export function createSampleProblem(): ProblemDefinition {
  return {
    depot: {
      id: "depot-1",
      name: "Monaco Depot",
      lat: 43.7384,
      lng: 7.4246
    },
    customers: [
      { id: "c1", name: "Monte Carlo 1", lat: 43.7392, lng: 7.4261, demand: 3, note: "午前希望" },
      { id: "c2", name: "Port Hercule 2", lat: 43.7374, lng: 7.4274, demand: 4, note: "" },
      { id: "c3", name: "La Condamine 3", lat: 43.7351, lng: 7.4216, demand: 2, note: "" },
      { id: "c4", name: "Monaco-Ville 4", lat: 43.7313, lng: 7.4197, demand: 5, note: "納品口 B" },
      { id: "c5", name: "Larvotto 5", lat: 43.7502, lng: 7.4385, demand: 2, note: "" },
      { id: "c6", name: "Fontvieille 6", lat: 43.7279, lng: 7.4106, demand: 3, note: "" }
    ],
    vehicles: [
      { id: "vehicle-1", name: "車両1", capacity: 10 },
      { id: "vehicle-2", name: "車両2", capacity: 10 },
      { id: "vehicle-3", name: "車両3", capacity: 10 }
    ],
    options: {
      solver: "ortools",
      matrix_provider: "osrm",
      optimization_target: "duration",
      time_limit_seconds: 10,
      allow_unassigned_customers: true,
      drop_penalty: 1_000_000_000,
      osrm_profile: "driving"
    }
  };
}
