export function normalizeHostname(hostHeader: string | null | undefined): string {
  return (hostHeader ?? "").split(":")[0].trim().toLowerCase();
}

export function isAdminHostname(
  hostHeader: string | null | undefined,
  configuredAdminHost = process.env.ADMIN_DOMAIN ?? "admin.bersihinnih.com",
): boolean {
  const hostname = normalizeHostname(hostHeader);
  if (!hostname) return false;
  const target = configuredAdminHost.trim().toLowerCase();
  return hostname === target || hostname.startsWith("admin.");
}

export function getAdminRoutePrefix(
  hostHeader: string | null | undefined,
  configuredAdminHost = process.env.ADMIN_DOMAIN ?? "admin.bersihinnih.com",
): "" | "/admin" {
  return isAdminHostname(hostHeader, configuredAdminHost) ? "" : "/admin";
}

export function isPublicProductionHostname(
  hostHeader: string | null | undefined,
  siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "",
): boolean {
  const hostname = normalizeHostname(hostHeader);
  if (!hostname || !siteUrl) return false;
  try {
    const publicHost = new URL(siteUrl).hostname.toLowerCase();
    return hostname === publicHost || hostname === `www.${publicHost}`;
  } catch {
    return false;
  }
}
