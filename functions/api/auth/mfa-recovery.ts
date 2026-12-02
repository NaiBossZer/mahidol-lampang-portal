type Env = Record<string, unknown>;
type Factor = { id?: string; factor_type?: string };
type AdminUser = { id: string; email?: string; app_metadata?: { role?: string }; factors?: Factor[] };

const ALLOWED_TARGET_ROLES = ["SUPER_ADMIN", "CONTENT_ADMIN", "OPERATIONS_ADMIN", "FACILITY_ADMIN"];

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function parseFactors(value: unknown): Factor[] {
  if (Array.isArray(value)) return value as Factor[];
  if (value && typeof value === "object" && Array.isArray((value as { factors?: unknown }).factors)) {
    return (value as { factors: Factor[] }).factors;
  }
  return [];
}

async function secretMatches(provided: string, expected: string): Promise<boolean> {
  if (!provided || !expected) return false;
  const encoder = new TextEncoder();
  const a = encoder.encode(provided);
  const b = encoder.encode(expected);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * Break-glass recovery for the project owner only.
 * Requires a high-entropy MFA_RECOVERY_SECRET and Supabase service role secret,
 * both configured as Cloudflare Pages secrets. This endpoint is deliberately
 * separate from normal authenticated admin routes.
 */
export async function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method !== "POST") return reply({ success: false, error: "Method Not Allowed" }, 405);
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return reply({ success: false, error: "คำขอไม่ได้มาจากเว็บไซต์เดียวกัน" }, 403);
  }
  if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
    return reply({ success: false, error: "รูปแบบคำขอไม่ถูกต้อง" }, 415);
  }

  const recoverySecret = String(env.MFA_RECOVERY_SECRET ?? "");
  const service = String(env.SUPABASE_SERVICE_ROLE_KEY ?? "");
  const supabaseUrl = String(env.SUPABASE_URL ?? "").replace(/\/$/, "");
  const supabaseKey = String(env.SUPABASE_PUBLISHABLE_KEY ?? env.SUPABASE_ANON_KEY ?? "");
  if (!recoverySecret || recoverySecret.length < 32 || !service || !supabaseUrl || !supabaseKey) {
    return reply({ success: false, error: "ยังไม่ได้ตั้งค่า Recovery Secrets ใน Cloudflare Pages" }, 503);
  }

  const suppliedSecret = request.headers.get("X-MFA-Recovery-Key") ?? "";
  if (!(await secretMatches(suppliedSecret, recoverySecret))) {
    return reply({ success: false, error: "Recovery Key ไม่ถูกต้อง" }, 403);
  }

  const body = await request.json().catch(() => null) as
    | { email?: string; confirmEmail?: string; reason?: string; acknowledge?: boolean }
    | null;
  const email = body?.email?.trim().toLowerCase() ?? "";
  const confirmEmail = body?.confirmEmail?.trim().toLowerCase() ?? "";
  const reason = body?.reason?.trim() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || confirmEmail !== email) {
    return reply({ success: false, error: "กรุณากรอกและยืนยันอีเมลให้ตรงกัน" }, 400);
  }
  if (reason.length < 10 || body?.acknowledge !== true) {
    return reply({ success: false, error: "กรุณายืนยันการรีเซ็ตและระบุเหตุผลอย่างน้อย 10 ตัวอักษร" }, 400);
  }

  const headers = { apikey: service, Authorization: "Bearer " + service };
  try {
    const list = await fetch(
      supabaseUrl + "/auth/v1/admin/users?filter=" + encodeURIComponent(email) + "&page=1&per_page=1000",
      { headers, cache: "no-store" },
    );
    const listBody = await list.json().catch(() => ({})) as { users?: AdminUser[]; msg?: string; message?: string };
    if (!list.ok) return reply({ success: false, error: listBody.msg ?? listBody.message ?? "ค้นหาบัญชีไม่สำเร็จ" }, list.status);
    const target = (listBody.users ?? []).find((user) => user.email?.toLowerCase() === email);
    if (!target) return reply({ success: false, error: "ไม่พบบัญชีนี้" }, 404);
    if (!ALLOWED_TARGET_ROLES.includes(target.app_metadata?.role ?? "")) {
      return reply({ success: false, error: "บัญชีเป้าหมายไม่ใช่บัญชีผู้ดูแลระบบที่อนุญาต" }, 403);
    }

    let factors: Factor[];
    if (Array.isArray(target.factors)) {
      factors = target.factors;
    } else {
      const detail = await fetch(
        supabaseUrl + "/auth/v1/admin/users/" + encodeURIComponent(target.id) + "/factors",
        { headers, cache: "no-store" },
      );
      const raw = await detail.json().catch(() => null);
      if (!detail.ok) return reply({ success: false, error: "อ่านข้อมูล Factor ไม่สำเร็จ" }, detail.status);
      factors = parseFactors(raw);
    }

    const totpFactors = factors.filter((factor) => factor.factor_type === "totp" && factor.id);
    if (!totpFactors.length) return reply({ success: false, error: "ไม่พบ TOTP Factor ในบัญชีนี้" }, 409);

    let removedCount = 0;
    for (const factor of totpFactors) {
      const removed = await fetch(
        supabaseUrl + "/auth/v1/admin/users/" + encodeURIComponent(target.id) +
          "/factors/" + encodeURIComponent(factor.id!),
        { method: "DELETE", headers },
      );
      if (!removed.ok) {
        const detail = await removed.json().catch(() => ({})) as { msg?: string; message?: string };
        return reply({
          success: false,
          error: detail.msg ?? detail.message ?? "ลบ TOTP Factor ไม่สำเร็จ",
          removedCount,
        }, removed.status);
      }
      removedCount++;
    }

    console.log("Break-glass MFA recovery completed", {
      targetUserId: target.id,
      removedCount,
      reason,
      timestamp: new Date().toISOString(),
    });
    return reply({ success: true, data: { email: target.email, removedCount } });
  } catch (error) {
    console.error("MFA break-glass recovery failed", error);
    return reply({ success: false, error: "เกิดข้อผิดพลาดในการกู้คืน MFA" }, 500);
  }
}
