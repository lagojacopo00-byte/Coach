import { describe, expect, it } from "vitest";
import { isFreshState, needsRefresh, parseSession, shouldUpload, stateCounts } from "./backup";
import { initialState, addRun } from "./state";

const run = { id: "r1", date: "2026-12-15", kind: "easy" as const, km: 8, durationSec: 2800, pain: 0 };

describe("backup nel cloud", () => {
  it("lo stato appena creato è vuoto e non va salvato", () => {
    const s = initialState();
    expect(isFreshState(s)).toBe(true);
    expect(shouldUpload(s, "x", undefined)).toBe(false);
  });
  it("con una corsa non è più vuoto: si salva solo se è cambiato", () => {
    const s = addRun(initialState(), run);
    expect(isFreshState(s)).toBe(false);
    expect(shouldUpload(s, "a", undefined)).toBe(true);
    expect(shouldUpload(s, "a", "a")).toBe(false);
    expect(shouldUpload(s, "b", "a")).toBe(true);
    expect(stateCounts(s)).toEqual({ runs: 1, gymLogs: 0 });
  });
  it("onboarding completato conta come dati", () => {
    expect(isFreshState({ ...initialState(), onboardingDone: true })).toBe(false);
  });
  it("legge la sessione di Supabase", () => {
    const s = parseSession({ access_token: "a", refresh_token: "r", expires_in: 3600, user: { id: "u1", email: "x@y.it" } }, 1000);
    expect(s).toEqual({ accessToken: "a", refreshToken: "r", expiresAt: 4600, userId: "u1", email: "x@y.it" });
    expect(parseSession({ access_token: "a" }, 1000)).toBeUndefined();
    expect(parseSession(null, 1000)).toBeUndefined();
  });
  it("rinnova il token un minuto prima della scadenza", () => {
    const s = { accessToken: "a", refreshToken: "r", expiresAt: 1000, userId: "u", email: "" };
    expect(needsRefresh(s, 900)).toBe(false);
    expect(needsRefresh(s, 950)).toBe(true);
  });
});
