import { describe, expect, it } from "vitest";

import { createSampleProblem } from "./sampleProblem";
import { validateProblem } from "./validation";

describe("validateProblem", () => {
  it("accepts the sample problem", () => {
    expect(validateProblem(createSampleProblem())).toEqual([]);
  });

  it("reports missing depot", () => {
    const problem = createSampleProblem();
    problem.depot = null;

    expect(validateProblem(problem)).toContain("デポを設定してください。");
  });

  it("reports capacity shortages", () => {
    const problem = createSampleProblem();
    problem.vehicles = [{ id: "v1", name: "車両1", capacity: 1 }];
    problem.options.allow_unassigned_customers = false;

    expect(validateProblem(problem).some((message) => message.includes("車両容量が不足"))).toBe(true);
  });
});
