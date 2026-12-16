import { describe, expect, it } from "vitest";
import { widgetScript } from "./widget-script";

describe("script del widget", () => {
  const code = widgetScript({ url: "https://abc.supabase.co", key: "sb_publishable_x", token: "11111111-2222-3333-4444-555555555555" });
  it("è JavaScript valido (con await al livello alto)", () => {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (body: string) => unknown;
    expect(() => new AsyncFunction(code)).not.toThrow();
  });
  it("contiene i tre valori di configurazione e nient'altro di segreto", () => {
    expect(code).toContain("https://abc.supabase.co");
    expect(code).toContain("11111111-2222-3333-4444-555555555555");
    expect(code).not.toMatch(/service_role|password/i);
  });
  it("i valori non possono rompere lo script", () => {
    const evil = widgetScript({ url: 'x"; alert(1); "', key: "k", token: "t" });
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (body: string) => unknown;
    expect(() => new AsyncFunction(evil)).not.toThrow();
    expect(evil).toContain('x\\"; alert(1); \\"');
  });
});
