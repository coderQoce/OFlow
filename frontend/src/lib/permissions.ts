import type { OrganizationRole } from "@/types/database";

const roleRank: Record<OrganizationRole, number> = {
  user: 1,
  staff: 2,
  admin: 3,
  super_admin: 4,
};

export function canManageMember(
  actorRole: OrganizationRole,
  targetRole: OrganizationRole,
  actorUserId: string,
  targetUserId: string,
) {
  if (actorUserId === targetUserId) return false;
  if (actorRole === "super_admin") return true;
  return actorRole === "admin" && targetRole !== "super_admin";
}

export function canAssignRole(actorRole: OrganizationRole, targetRole: OrganizationRole) {
  if (actorRole !== "super_admin" && actorRole !== "admin") return false;
  return roleRank[targetRole] <= roleRank[actorRole];
}
