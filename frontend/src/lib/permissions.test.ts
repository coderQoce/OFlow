import { describe, expect, it } from "vitest";
import { canAssignRole, canManageMember } from "./permissions";

describe("organization permissions", () => {
  it("lets admins manage lower roles but not super admins or themselves", () => {
    expect(canManageMember("admin", "staff", "admin-id", "staff-id")).toBe(true);
    expect(canManageMember("admin", "super_admin", "admin-id", "owner-id")).toBe(false);
    expect(canManageMember("admin", "admin", "admin-id", "admin-id")).toBe(false);
  });

  it("only lets super admins assign the highest role", () => {
    expect(canAssignRole("admin", "admin")).toBe(true);
    expect(canAssignRole("admin", "staff")).toBe(true);
    expect(canAssignRole("admin", "super_admin")).toBe(false);
    expect(canAssignRole("staff", "user")).toBe(false);
    expect(canAssignRole("super_admin", "super_admin")).toBe(true);
  });
});
