import { getSupabaseUser, json, supabaseConfig } from "../auth/_shared";

type Context = { request: Request; env: Record<string, unknown> };

export async function onRequestGet({ request, env }: Context): Promise<Response> {
  const config = supabaseConfig(env);
  if (!config.configured) return json({ success: false, error: "Supabase Auth is not configured" }, 503);
  const user = await getSupabaseUser(request, env);
  if (!user) return json({ success: false, data: { authenticated: false } }, 401);
  if (user.app_metadata?.is_admin === true || user.app_metadata?.role === "ADMIN") {
    return json({ success: false, error: "บัญชี Admin กรุณาเข้าสู่ระบบผ่านหน้า Admin" }, 403);
  }
  const confirmed = Boolean((user as Record<string, unknown>).email_confirmed_at || (user as Record<string, unknown>).confirmed_at);
  if (!confirmed) return json({ success: false, error: "กรุณายืนยันอีเมลก่อนเข้าใช้งาน" }, 403);

  const token = request.headers.get("Cookie")?.split(";").map(v => v.trim()).find(v => v.startsWith("sb_access_token="))?.slice("sb_access_token=".length);
  if (!token) return json({ success: false, data: { authenticated: false } }, 401);
  const response = await fetch(`${config.url}/rest/v1/dashboard_viewer_access_requests?select=status,full_name,organization,position,purpose,review_note,submitted_at&user_id=eq.${encodeURIComponent(user.id)}&limit=1`, {
    headers: { apikey: config.key, Authorization: `Bearer ${decodeURIComponent(token)}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) return json({ success: false, error: "ไม่สามารถตรวจสอบสถานะ Viewer ได้" }, 502);
  const rows = await response.json() as Array<Record<string, unknown>>;
  const requestRow = rows[0];
  if (!requestRow) return json({ success: false, error: "ไม่พบคำขอ Dashboard Viewer", data: { authenticated: true, status: "not_requested" } }, 403);
  return json({ success: true, data: {
    authenticated: true,
    role: "dashboard_viewer",
    status: requestRow.status,
    dashboardAccess: requestRow.status === "approved",
    profile: { fullName: requestRow.full_name, organization: requestRow.organization, position: requestRow.position },
    reviewNote: requestRow.review_note ?? null,
    submittedAt: requestRow.submitted_at,
  }});
}

export async function onRequest(context: Context) {
  if (context.request.method === "GET") return onRequestGet(context);
  return json({ error: "Method Not Allowed" }, 405, { Allow: "GET" });
}
