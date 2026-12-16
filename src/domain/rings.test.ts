import { describe, expect, it } from "vitest";
import { ringFraction } from "./rings";

describe("ringFraction", () => {
  it("frazione fatta su prevista, limitata a 1", () => {
    expect(ringFraction(20, 40)).toBe(0.5);
    expect(ringFraction(50, 40)).toBe(1);
  });
  it("senza previsto o senza fatto è 0", () => {
    expect(ringFraction(5, 0)).toBe(0);
    expect(ringFraction(0, 4)).toBe(0);
    expect(ringFraction(-1, 4)).toBe(0);
    expect(ringFraction(Number.NaN, 4)).toBe(0);
  });
});
