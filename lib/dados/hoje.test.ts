import { describe, expect, it } from "vitest";
import { hojeLocal } from "./hoje";

describe("data de hoje no fuso de São Paulo", () => {
  it("23h30 ainda é o mesmo dia, mesmo já sendo amanhã em UTC", () => {
    expect(hojeLocal(new Date("2026-12-18T02:30:00Z"))).toBe("2026-12-17");
  });
  it("vira à meia-noite de São Paulo", () => {
    expect(hojeLocal(new Date("2026-12-18T02:59:59Z"))).toBe("2026-12-17");
    expect(hojeLocal(new Date("2026-12-18T03:00:00Z"))).toBe("2026-12-18");
  });
});
