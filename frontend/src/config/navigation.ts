import {
  Activity,
  BarChart3,
  BriefcaseBusiness,
  CircleDollarSign,
  FileText,
  LayoutDashboard,
  Repeat2,
  Settings,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  roles: readonly ("super_admin" | "admin" | "staff" | "user")[];
};

const allRoles = ["super_admin", "admin", "staff", "user"] as const;
const managers = ["super_admin", "admin"] as const;
const financeAdmins = managers;

export const navigationItems: NavigationItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, roles: allRoles },
  { label: "Users", href: "/users", icon: Users, roles: managers },
  { label: "Income", href: "/income", icon: CircleDollarSign, roles: financeAdmins },
  { label: "Expenses", href: "/expenses", icon: CircleDollarSign, roles: financeAdmins },
  { label: "Clients", href: "/clients", icon: Users, roles: financeAdmins },
  { label: "Projects", href: "/projects", icon: BriefcaseBusiness, roles: ["super_admin", "admin", "staff"] },
  { label: "Invoices", href: "/invoices", icon: FileText, roles: financeAdmins },
  { label: "Categories", href: "/categories", icon: Tags, roles: financeAdmins },
  { label: "Budgets", href: "/budgets", icon: BarChart3, roles: financeAdmins },
  { label: "Recurring", href: "/recurring", icon: Repeat2, roles: financeAdmins },
  { label: "Payroll", href: "/payroll", icon: CircleDollarSign, roles: allRoles },
  { label: "Analytics", href: "/analytics", icon: BarChart3, roles: financeAdmins },
  { label: "Activity", href: "/activity", icon: Activity, roles: allRoles },
  { label: "Settings", href: "/settings", icon: Settings, roles: allRoles },
];
