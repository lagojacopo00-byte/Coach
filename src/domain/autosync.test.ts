import { describe, expect, it } from "vitest";
import { parsePrefs, shouldAutoSync, syncSinceSec } from "./autosync";

const T = Date.UTC(2026, 11, 16, 10, 0, 0);
describe("import automatico", () => {
  it("parte la prima volta, poi al massimo ogni 10 minuti", () => {
    expect(shouldAutoSync(T, {})).toBe(true);
    expect(shouldAutoSync(T, { lastAt: T - 5 * 60_000 })).toBe(false);
    expect(shouldAutoSync(T, { lastAt: T - 11 * 60_000 })).toBe(true);
  });
  it("se è spento non parte mai", () => {
    expect(shouldAutoSync(T, { off: true })).toBe(false);
  });
  it("chiede le corse da due giorni prima dell'ultimo import, mai oltre 30 giorni", () => {
    expect(syncSinceSec(T, {})).toBe(Math.floor((T - 30 * 86_400_000) / 1000));
    expect(syncSinceSec(T, { lastAt: T - 3600_000 })).toBe(Math.floor((T - 3600_000 - 2 * 86_400_000) / 1000));
    expect(syncSinceSec(T, { lastAt: T - 90 * 86_400_000 })).toBe(Math.floor((T - 30 * 86_400_000) / 1000));
  });
  it("legge le preferenze anche se rovinate", () => {
    expect(parsePrefs(null)).toEqual({});
    expect(parsePrefs("{rotto")).toEqual({});
    expect(parsePrefs('{"off":true,"lastAt":5}')).toEqual({ off: true, lastAt: 5 });
  });
});
