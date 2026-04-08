export type SolverName = "ortools";
export type SolveStatus = "success" | "warning" | "error";

export type Depot = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

export type Customer = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  demand: number;
  note?: string | null;
};

export type Vehicle = {
  id: string;
  name: string;
  capacity: number;
};

export type SolveOptions = {
  solver: SolverName;
  matrix_provider: "osrm";
  optimization_target: "distance" | "duration";
  time_limit_seconds: number;
  allow_unassigned_customers: boolean;
  drop_penalty: number;
  osrm_profile: string;
};

export type ProblemDefinition = {
  depot: Depot | null;
  customers: Customer[];
  vehicles: Vehicle[];
  options: SolveOptions;
};

export type RouteStop = {
  type: "depot" | "customer";
  id: string;
  name: string;
  lat: number;
  lng: number;
  demand?: number | null;
  note?: string | null;
};

export type LocationPoint = {
  lat: number;
  lng: number;
};

export type Route = {
  vehicle_id: string;
  vehicle_name: string;
  distance: number;
  duration_seconds: number;
  load: number;
  capacity: number;
  utilization_rate: number;
  stops: RouteStop[];
  path: LocationPoint[];
};

export type SolveSummary = {
  total_distance: number;
  total_duration_seconds: number;
  used_vehicles: number;
  total_deliveries: number;
  total_load: number;
};

export type SolveResponse = {
  status: SolveStatus;
  summary: SolveSummary;
  routes: Route[];
  unassigned_customers: Customer[];
  violations: string[];
  elapsed_ms: number;
};

export type ValidationResult = {
  valid: boolean;
  errors: string[];
};
