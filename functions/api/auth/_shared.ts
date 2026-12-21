import {
  ADMIN_PERMISSIONS,
  ADMIN_ROLES,
  hasAdminPermission,
  isAdminRole,
  permissionsForRole,
  type AdminPermission,
  type AdminRole,
} from "../../../src/auth/permissions";


const ACCESS_COOKIE = "sb_access_token";
const REFRESH_COOKIE = "sb_refresh_token";
const MAX_AGE = 60 * 60 * 8;

export { ADMIN_PERMISSIONS, ADMIN_ROLES, hasAdminPermission, isAdminRole, permissionsForRole };
export type { AdminPermission, AdminRole };

export function getCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return null;
}

export function cookieHeaders(access: string, refresh: string, maxAge = MAX_AGE): string[] {
  return [
    `${ACCESS_COOKIE}=${encodeURIComponent(access)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`,
    `${REFRESH_COOKIE}=${encodeURIComponent(refresh)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge * 2}`,
  ];
}

export function clearCookieHeaders(): string[] {
  return [
    `${ACCESS_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    `${REFRESH_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
  ];
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, private",
      ...headers,
    },
  });
}

export function supabaseConfig(env: Record<string, unknown>) {
  const url = String(env.SUPABASE_URL ?? "").replace(/\/$/, "");
  const key = String(env.SUPABASE_PUBLISHABLE_KEY ?? env.SUPABASE_ANON_KEY ?? "");
  return { url, key, configured: Boolean(url && key) };
}

export async function getSupabaseUser(request: Request, env: Record<string, unknown>) {
  const { url, key, configured } = supabaseConfig(env);
  if (!configured) return null;
  const accessToken = getCookie(request, ACCESS_COOKIE);
  if (!accessToken) return null;
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return null;
  const user = (await response.json()) as {
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
    app_metadata?: Record<string, unknown>;
    aal?: string;
    email_confirmed_at?: string | null;
    confirmed_at?: string | null;
  };

  // Keep compatibility with existing Admin accounts until the boolean-access
  // migration has been applied. Only the known legacy Admin designations are
  // accepted; ordinary staff/user role values never grant Central Admin access.
  const legacyRole = user.app_metadata?.role;
  const hasLegacyAdminRole =
    typeof legacyRole === "string" &&
    ["SUPER_ADMIN", "CONTENT_ADMIN", "OPERATIONS_ADMIN", "FACILITY_ADMIN"].includes(legacyRole);

  // The canonical authorization source is is_admin. Recognized legacy roles
  // are translated in memory only, so existing accounts continue working
  // during the migration window without storing or granting new role values.
  if (user.app_metadata?.is_admin === true || hasLegacyAdminRole) {
    user.app_metadata = { ...user.app_metadata, role: "ADMIN" };
  } else if (user.app_metadata) {
    const { role: _legacyRole, ...metadata } = user.app_metadata;
    user.app_metadata = metadata;
  }
  return user;
}

export function getAccessToken(request: Request): string | null {
  return getCookie(request, ACCESS_COOKIE);
}

export function jwtClaims(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="))) as Record<string, unknown>;
  } catch { return null; }
}

export function hasAal2(request: Request): boolean {
  const token = getAccessToken(request);
  if (!token) return false;
  return jwtClaims(token)?.aal === "aal2";
}

export async function authFetch(request: Request, env: Record<string, unknown>, path: string, init: RequestInit = {}) {
  const { url, key, configured } = supabaseConfig(env);
  const token = getAccessToken(request);
  if (!configured || !token) return { response: null, body: null };
  const response = await fetch(`${url}/auth/v1/${path.replace(/^\/+/, "")}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const body = await response.json().catch(() => ({}));
  return { response, body: body as Record<string, any> };
}
