import { ProblemDefinition } from "../types/planning";

export const LOCAL_STORAGE_KEY = "delivery-planning-problem";

export function loadProblemFromStorage(): ProblemDefinition | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as ProblemDefinition;
  } catch {
    return null;
  }
}

export function saveProblemToStorage(problem: ProblemDefinition) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(problem));
}
