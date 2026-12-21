import { getSupabaseUser, hasAal2, isAdminRole, json, supabaseConfig } from "../auth/_shared";

type Context = { request: Request; env: Record<string, unknown> };

function accessToken(request: Request) {
  const value = request.headers.get("Cookie")?.split(";").map(v => v.trim()).find(v => v.startsWith("sb_access_token="));
  return value ? decodeURIComponent(value.slice("sb_access_token=".length)) : null;
}

async function callRpc(env: Record<string, unknown>, token: string, name: string, body: Record<string, unknown>) {
  const { url, key } = supabaseConfig(env);
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof data?.message === "string" ? data.message : "ไม่สามารถดำเนินการได้");
  return data;
}

export async function onRequest({ request, env }: Context): Promise<Response> {
  const config = supabaseConfig(env);
  if (!config.configured) return json({ success: false, error: "Supabase Auth is not configured" }, 503);
  const user = await getSupabaseUser(request, env);
  const token = accessToken(request);
  if (!user || !isAdminRole(user.app_metadata?.role) || !token) return json({ success: false, error: "Unauthorized" }, 401);
  if (!hasAal2(request)) return json({ success: false, error: "ต้องยืนยันตัวตนด้วย Authenticator ก่อนใช้งาน", code: "MFA_REQUIRED" }, 428);

  try {
    if (request.method === "GET") {
      const data = await callRpc(env, token, "list_dashboard_viewer_access_requests", {});
      return json({ success: true, data });
    }
    if (request.method === "PATCH") {
      const body = await request.json() as { requestId?: string; decision?: string; note?: string };
      if (!body.requestId || !["approve", "reject", "suspend", "revoke"].includes(body.decision ?? "")) {
        return json({ success: false, error: "ข้อมูลคำสั่งไม่ถูกต้อง" }, 400);
      }
      const data = await callRpc(env, token, "review_dashboard_viewer_access_request", {
        p_request_id: body.requestId,
        p_decision: body.decision,
        p_note: typeof body.note === "string" ? body.note.slice(0, 1000) : null,
      });
      return json({ success: true, data });
    }
    return json({ success: false, error: "Method Not Allowed" }, 405, { Allow: "GET, PATCH" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ไม่สามารถจัดการคำขอได้";
    const status = /MFA_REQUIRED/.test(message) ? 428 : /FORBIDDEN/.test(message) ? 403 : /NOT_FOUND/.test(message) ? 404 : 400;
    return json({ success: false, error: message }, status);
  }
}
