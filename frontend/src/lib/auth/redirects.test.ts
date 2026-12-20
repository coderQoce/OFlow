import { describe, expect, it } from "vitest";
import { getSafeInternalPath } from "./redirects";

describe("authentication callback redirects", () => {
  const baseUrl = "https://oflow.example.com/auth/confirm";

  it("preserves safe internal destinations", () => {
    expect(getSafeInternalPath("/reset-password?source=email", baseUrl)).toBe("/reset-password?source=email");
  });

  it("rejects external and protocol-relative redirect targets", () => {
    expect(getSafeInternalPath("https://attacker.example", baseUrl)).toBe("/dashboard");
    expect(getSafeInternalPath("//attacker.example", baseUrl)).toBe("/dashboard");
    expect(getSafeInternalPath("/\\\\attacker.example", baseUrl)).toBe("/dashboard");
  });
});
