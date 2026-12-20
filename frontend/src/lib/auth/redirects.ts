export function getSafeInternalPath(value: string | null, baseUrl: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";

  const destination = new URL(value, baseUrl);
  if (destination.origin !== new URL(baseUrl).origin) return "/dashboard";
  return `${destination.pathname}${destination.search}${destination.hash}`;
}
