import { ProblemDefinition, SolveResponse, ValidationResult } from "../types/planning";

async function requestJson<T>(path: string, payload?: ProblemDefinition): Promise<T> {
  const response = await fetch(path, {
    method: payload ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json"
    },
    body: payload ? JSON.stringify(payload) : undefined
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export function validateRemotely(problem: ProblemDefinition) {
  return requestJson<ValidationResult>("/api/backend/validate", problem);
}

export function solveProblem(problem: ProblemDefinition) {
  return requestJson<SolveResponse>("/api/backend/solve", problem);
}
