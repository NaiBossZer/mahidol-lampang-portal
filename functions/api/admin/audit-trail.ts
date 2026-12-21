import { getSupabaseUser, isAdminRole, json, supabaseConfig, hasAdminPermission, hasAal2 } from "../auth/_shared";
type Env = Record<string, unknown>;
function cookieValue(request: Request, name: string) {
  const part = (request.headers.get("Cookie") ?? "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}
async function sb(env: Env, token: string, path: string) {
  const { url, key, configured } = supabaseConfig(env);
  if (!configured) throw new Error("Supabase is not configured");
  const r = await fetch(`${url}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`Supabase REST ${r.status}`);
  return body;
}
export async function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method !== "GET")
    return json({ success: false, error: "Method Not Allowed" }, 405, { Allow: "GET" });
  try {
    const user = await getSupabaseUser(request, env);
    const role = user?.app_metadata?.role;
    const token = cookieValue(request, "sb_access_token");
    if (!user || !isAdminRole(role) || !token)
      return json({ success: false, error: "Unauthorized" }, 401);
    if (!hasAdminPermission(role, "system.read"))
      return json({ success: false, error: "Forbidden" }, 403);
    // Central Admin access is now represented by the single ADMIN role.
    // Audit data is protected by the same mandatory AAL2 requirement as other admin APIs.
    if (!hasAal2(request))
      return json({ success: false, error: "ต้องยืนยัน MFA ก่อนดูประวัติการเปลี่ยนแปลง", code: "MFA_REQUIRED" }, 428);
    const url = new URL(request.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100), 1), 250);
    const table = url.searchParams.get("table");
    const action = url.searchParams.get("action");
    const params = new URLSearchParams({
      select: "id,actor_id,action,table_name,record_id,old_data,new_data,created_at",
      order: "created_at.desc",
      limit: String(limit),
    });
    if (table) params.set("table_name", `eq.${table}`);
    if (action) params.set("action", `eq.${action}`);
    return json({ success: true, data: await sb(env, token, `audit_logs?${params.toString()}`) });
  } catch (error) {
    console.error("/api/admin/audit-trail", error);
    return json(
      {
        success: false,
        error: error instanceof Error ? error.message : "ไม่สามารถโหลด Audit Trail ได้",
      },
      500,
    );
  }
}
