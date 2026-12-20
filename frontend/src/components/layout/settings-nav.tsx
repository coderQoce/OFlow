import Link from "next/link";

const settingsLinks = [
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/account", label: "Account" },
  { href: "/settings/security", label: "Password" },
  { href: "/settings/business", label: "Business" },
];

export function SettingsNav({ canManageBusiness }: { canManageBusiness: boolean }) {
  const visibleLinks = canManageBusiness
    ? settingsLinks
    : settingsLinks.filter((item) => item.href !== "/settings/business");

  return (
    <nav aria-label="Settings" className="flex gap-1 overflow-x-auto border-b border-slate-200">
      {visibleLinks.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="shrink-0 rounded-t-lg px-4 py-3 text-sm font-medium text-slate-500 transition-colors hover:bg-white hover:text-slate-900"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
