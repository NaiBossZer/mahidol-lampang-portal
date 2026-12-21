import { getSupabaseUser, isAdminRole, json, supabaseConfig, hasAdminPermission, hasAal2 } from "../auth/_shared";
type Env = Record<string, unknown>;
const cookie = (r: Request) => {
  const x = (r.headers.get("Cookie") ?? "")
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith("sb_access_token="));
  return x ? decodeURIComponent(x.slice("sb_access_token=".length)) : null;
};
async function rpc<T>(env: Env, token: string, functionName: string, body: unknown): Promise<T> {
  const { url, key } = supabaseConfig(env);
  const r = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });
  const b = await r.json().catch(() => null);
  if (!r.ok) {
    const detail =
      typeof b?.message === "string"
        ? b.message
        : typeof b?.error_description === "string"
          ? b.error_description
          : typeof b?.error === "string"
            ? b.error
            : JSON.stringify(b);
    throw new Error(`Admin users RPC ${r.status}: ${detail?.slice(0, 300) || "request failed"}`);
  }
  return b as T;
}
export async function onRequest({ request, env }: { request: Request; env: Env }) {
  try {
    const u = await getSupabaseUser(request, env),
      actorRole = u?.app_metadata?.role,
      token = cookie(request);
    if (!u || !isAdminRole(actorRole) || !token)
      return json({ success: false, error: "Unauthorized" }, 401);
    if (!hasAdminPermission(actorRole, "system.read"))
      return json({ success: false, error: "Forbidden" }, 403);
    if (!hasAal2(request))
      return json({ success: false, error: "ต้องยืนยัน MFA ก่อนจัดการผู้ใช้งาน", code: "MFA_REQUIRED" }, 428);
    const { url, key } = supabaseConfig(env);
    const headers = { apikey: key, Authorization: `Bearer ${token}`, Accept: "application/json" };
    if (request.method === "GET") {
      const data = await rpc<unknown[]>(env, token, "list_central_admin_users", {});
      return json({ success: true, data });
    }
    if (request.method === "PATCH") {
      if (!hasAdminPermission(actorRole, "system.manage"))
        return json({ success: false, error: "Forbidden" }, 403);

      const body = (await request.json()) as { userId?: string; isAdmin?: unknown };
      if (!body.userId || typeof body.isAdmin !== "boolean")
        return json({ success: false, error: "userId and isAdmin are required" }, 400);
      if (body.userId === u.id && body.isAdmin === false)
        return json({ success: false, error: "You cannot remove Admin access from your active account." }, 409);

      return json({
        success: true,
        data: await rpc(env, token, "set_central_admin_access", {
          target_user_id: body.userId,
          is_admin: body.isAdmin,
        }),
      });
    }
    return json({ success: false, error: "Method Not Allowed" }, 405, { Allow: "GET, PATCH" });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Admin users failed";
    console.error("/api/admin/users", e);
    if (/MFA_REQUIRED|aal2/i.test(message))
      return json({ success: false, error: "ต้องยืนยัน MFA ก่อนจัดการผู้ใช้งาน", code: "MFA_REQUIRED" }, 428);
    if (/FORBIDDEN|permission denied/i.test(message))
      return json({ success: false, error: "ไม่มีสิทธิ์จัดการผู้ใช้งาน", code: "FORBIDDEN" }, 403);
    return json({ success: false, error: message }, 500);
  }
}
