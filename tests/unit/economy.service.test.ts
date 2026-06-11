import { describe, expect, it } from "vitest";
import { calculateAccrualAmount } from "../../src/modules/economy/economy.service.js";

describe("calculateAccrualAmount", () => {
  it("calculates base accrual for 1 coin/min over 60 seconds", () => {
    expect(calculateAccrualAmount(1, 60, 1, 1, 1)).toBe(1n);
  });

  it("applies channel multiplier", () => {
    expect(calculateAccrualAmount(2, 60, 0.5, 1, 1)).toBe(1n);
  });

  it("applies role and boost multipliers", () => {
    expect(calculateAccrualAmount(1, 60, 1, 1.5, 2)).toBe(3n);
  });

  it("returns zero for zero rate", () => {
    expect(calculateAccrualAmount(0, 60, 1, 1, 1)).toBe(0n);
  });

  it("floors fractional amounts", () => {
    expect(calculateAccrualAmount(1, 30, 1, 1, 1)).toBe(0n);
    expect(calculateAccrualAmount(2, 30, 1, 1, 1)).toBe(1n);
  });
});
