import { getAccessToken, hasAal2, json, supabaseConfig } from "../auth/_shared";

type Context = { request: Request; env: Record<string, unknown> };
type Factor = { id?: string; factor_type?: string; status?: string; friendly_name?: string; created_at?: string };
type AdminUser = { id: string; email?: string; app_metadata?: Record<string, unknown>; factors?: Factor[] };

const ADMIN_ROLES = new Set(["ADMIN", "SUPER_ADMIN", "CONTENT_ADMIN", "OPERATIONS_ADMIN", "FACILITY_ADMIN"]);

function isAdmin(user: AdminUser): boolean {
  return user.app_metadata?.is_admin === true ||
    (typeof user.app_metadata?.role === "string" && ADMIN_ROLES.has(user.app_metadata.role));
}

async function currentActor(request: Request, env: Record<string, unknown>) {
  const config = supabaseConfig(env);
  const token = getAccessToken(request);
  if (!config.configured || !token || !hasAal2(request)) return null;
  const response = await fetch(`${config.url}/auth/v1/user`, {
    headers: { apikey: config.key, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) return null;
  const user = await response.json() as AdminUser;
  return isAdmin(user) ? user : null;
}

export async function onRequest({ request, env }: Context) {
  if (request.method !== "POST") return json({ success: false, error: "Method Not Allowed" }, 405, { Allow: "POST" });

  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return json({ success: false, error: "คำขอไม่ได้มาจากเว็บไซต์เดียวกัน" }, 403);
  }
  if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
    return json({ success: false, error: "รูปแบบคำขอไม่ถูกต้อง" }, 415);
  }

  const config = supabaseConfig(env);
  const service = String(env.SUPABASE_SERVICE_ROLE_KEY ?? "");
  if (!config.configured || !service) {
    return json({ success: false, error: "ยังไม่ได้ตั้งค่า Supabase Service Role Secret" }, 503);
  }

  const actor = await currentActor(request, env);
  if (!actor) return json({ success: false, error: "ต้องเข้าสู่ระบบด้วยบัญชี Admin และยืนยัน MFA แล้ว" }, 403);

  const body = await request.json().catch(() => null) as { email?: string; confirmEmail?: string; reason?: string; acknowledge?: boolean } | null;
  const email = body?.email?.trim().toLowerCase() ?? "";
  const confirmEmail = body?.confirmEmail?.trim().toLowerCase() ?? "";
  const reason = body?.reason?.trim() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || confirmEmail !== email) {
    return json({ success: false, error: "กรุณากรอกและยืนยันอีเมลให้ตรงกัน" }, 400);
  }
  if (reason.length < 10 || body?.acknowledge !== true) {
    return json({ success: false, error: "กรุณายืนยันการรีเซ็ตและระบุเหตุผลอย่างน้อย 10 ตัวอักษร" }, 400);
  }

  const headers = { apikey: service, Authorization: `Bearer ${service}` };
  try {
    const list = await fetch(`${config.url}/auth/v1/admin/users?filter=${encodeURIComponent(email)}&page=1&per_page=1000`, { headers, cache: "no-store" });
    const listBody = await list.json().catch(() => ({})) as { users?: AdminUser[]; msg?: string; message?: string };
    if (!list.ok) return json({ success: false, error: listBody.msg ?? listBody.message ?? "ค้นหาบัญชีไม่สำเร็จ" }, list.status);

    const target = (listBody.users ?? []).find((user) => user.email?.toLowerCase() === email);
    if (!target) return json({ success: false, error: "ไม่พบบัญชีนี้" }, 404);
    if (target.id === actor.id) return json({ success: false, error: "ไม่อนุญาตให้รีเซ็ต Authenticator ของบัญชีตนเอง" }, 403);
    if (!isAdmin(target)) return json({ success: false, error: "บัญชีเป้าหมายไม่ใช่บัญชี Admin" }, 403);

    let factors = Array.isArray(target.factors) ? target.factors : [];
    if (!Array.isArray(target.factors)) {
      const detail = await fetch(`${config.url}/auth/v1/admin/users/${encodeURIComponent(target.id)}/factors`, { headers, cache: "no-store" });
      const result = await detail.json().catch(() => null);
      if (!detail.ok) return json({ success: false, error: "อ่านข้อมูล Authenticator ไม่สำเร็จ" }, detail.status);
      factors = Array.isArray(result) ? result as Factor[] : Array.isArray((result as { factors?: Factor[] } | null)?.factors) ? (result as { factors: Factor[] }).factors : [];
    }

    const totp = factors.filter((factor) => factor.factor_type === "totp" && factor.status === "verified" && factor.id);
    if (!totp.length) return json({ success: false, error: "ไม่พบ Authenticator ที่ต้องรีเซ็ต" }, 409);

    let removedCount = 0;
    for (const factor of totp) {
      const removed = await fetch(`${config.url}/auth/v1/admin/users/${encodeURIComponent(target.id)}/factors/${encodeURIComponent(factor.id!)}`, { method: "DELETE", headers });
      if (!removed.ok) {
        const detail = await removed.json().catch(() => ({})) as { msg?: string; message?: string };
        return json({ success: false, error: detail.msg ?? detail.message ?? "รีเซ็ต Authenticator ไม่สำเร็จ", removedCount }, removed.status);
      }
      removedCount++;
    }

    console.log("Admin-assisted MFA recovery", { actorId: actor.id, targetUserId: target.id, removedCount, reason, timestamp: new Date().toISOString() });
    return json({ success: true, data: { email: target.email, removedCount } });
  } catch (error) {
    console.error("Admin-assisted MFA recovery failed", error);
    return json({ success: false, error: "เกิดข้อผิดพลาดในการกู้คืน MFA" }, 500);
  }
}
