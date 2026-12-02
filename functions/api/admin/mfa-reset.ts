import { getSupabaseUser, json, supabaseConfig } from "../auth/_shared";

type Env = Record<string, unknown>;
type Factor = {
  id?: string;
  factor_type?: string;
  status?: string;
  friendly_name?: string;
  created_at?: string;
};
type AdminUser = {
  id: string;
  email?: string;
  app_metadata?: { role?: string };
  factors?: Factor[];
};

const ALLOWED_TARGET_ROLES = [
  "SUPER_ADMIN",
  "CONTENT_ADMIN",
  "OPERATIONS_ADMIN",
  "FACILITY_ADMIN",
];

function parseFactors(value: unknown): Factor[] {
  // GoTrue Admin API currently returns the factor list as a JSON array.
  // Accept the wrapped form as well for compatibility with Auth versions.
  if (Array.isArray(value)) return value as Factor[];
  if (value && typeof value === "object") {
    const factors = (value as { factors?: unknown }).factors;
    if (Array.isArray(factors)) return factors as Factor[];
  }
  return [];
}

export async function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method !== "GET" && request.method !== "POST") {
    return json({ success: false, error: "Method Not Allowed" }, 405, { Allow: "GET, POST" });
  }

  // Only an independently authenticated SUPER_ADMIN at AAL2 may perform recovery.
  // Self-reset is deliberately blocked to avoid turning password-only access into
  // a way to bypass the second factor.
  const actor = await getSupabaseUser(request, env);
  if (!actor || actor.app_metadata?.role !== "SUPER_ADMIN") {
    return json({ success: false, error: "ต้องใช้ SUPER_ADMIN ที่ยืนยัน MFA แล้ว" }, 403);
  }

  const config = supabaseConfig(env);
  const service = String(env.SUPABASE_SERVICE_ROLE_KEY ?? "");
  if (!config.configured || !service) {
    return json(
      { success: false, error: "กรุณาตั้งค่า SUPABASE_SERVICE_ROLE_KEY ใน Cloudflare Pages Secrets" },
      503,
    );
  }

  if (request.method === "POST") {
    const origin = request.headers.get("Origin");
    if (!origin || origin !== new URL(request.url).origin) {
      return json({ success: false, error: "คำขอไม่ได้มาจากเว็บไซต์เดียวกัน" }, 403);
    }
    if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
      return json({ success: false, error: "รูปแบบคำขอไม่ถูกต้อง" }, 415);
    }
  }

  let email = new URL(request.url).searchParams.get("email")?.trim().toLowerCase() ?? "";
  let reason = "";
  if (request.method === "POST") {
    const body = await request.json().catch(() => null) as
      | { email?: string; confirmEmail?: string; reason?: string }
      | null;
    email = body?.email?.trim().toLowerCase() ?? "";
    if (!email || body?.confirmEmail?.trim().toLowerCase() !== email) {
      return json({ success: false, error: "กรุณายืนยันอีเมลให้ตรงกัน" }, 400);
    }
    reason = body?.reason?.trim() ?? "";
    if (reason.length < 10) {
      return json({ success: false, error: "กรุณาระบุเหตุผลอย่างน้อย 10 ตัวอักษร" }, 400);
    }
  }

  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    return json({ success: false, error: "อีเมลไม่ถูกต้อง" }, 400);
  }

  const headers = {
    apikey: service,
    Authorization: "Bearer " + service,
  };

  try {
    const list = await fetch(
      config.url + "/auth/v1/admin/users?filter=" + encodeURIComponent(email) + "&page=1&per_page=1000",
      { headers, cache: "no-store" },
    );
    const listBody = await list.json().catch(() => ({})) as {
      users?: AdminUser[];
      msg?: string;
      message?: string;
    };
    if (!list.ok) {
      return json(
        { success: false, error: listBody.msg ?? listBody.message ?? "ค้นหาบัญชีไม่สำเร็จ" },
        list.status,
      );
    }

    const target = (listBody.users ?? []).find(
      (user) => user.email?.toLowerCase() === email,
    );
    if (!target) return json({ success: false, error: "ไม่พบบัญชีนี้" }, 404);
    if (target.id === actor.id) {
      return json({ success: false, error: "ไม่อนุญาตให้รีเซ็ตบัญชีผู้อนุมัติเอง" }, 403);
    }
    if (!ALLOWED_TARGET_ROLES.includes(target.app_metadata?.role ?? "")) {
      return json({ success: false, error: "บัญชีเป้าหมายไม่ใช่ผู้ดูแลระบบ" }, 400);
    }

    let factors: Factor[];
    if (Array.isArray(target.factors)) {
      factors = target.factors;
    } else {
      const detail = await fetch(
        config.url + "/auth/v1/admin/users/" + encodeURIComponent(target.id) + "/factors",
        { headers, cache: "no-store" },
      );
      const rawFactors = await detail.json().catch(() => null);
      if (!detail.ok) {
        return json({ success: false, error: "อ่านข้อมูล Factor ไม่สำเร็จ" }, detail.status);
      }
      // Important: GoTrue Admin's raw REST response is an array. Older code
      // expected { factors: [...] }, silently showing zero factors for affected users.
      factors = parseFactors(rawFactors);
    }

    const totp = factors.filter((factor) => factor.factor_type === "totp" && factor.id);
    if (request.method === "GET") {
      return json({
        success: true,
        data: {
          email: target.email,
          role: target.app_metadata?.role,
          factorCount: totp.length,
          factors: totp.map((factor) => ({
            friendlyName: factor.friendly_name ?? "Authenticator",
            status: factor.status ?? "unknown",
            createdAt: factor.created_at ?? null,
          })),
        },
      });
    }

    if (!totp.length) {
      return json({ success: false, error: "ไม่พบ TOTP Factor ที่ต้องรีเซ็ต" }, 409);
    }

    let removed = 0;
    for (const factor of totp) {
      const result = await fetch(
        config.url + "/auth/v1/admin/users/" + encodeURIComponent(target.id) +
          "/factors/" + encodeURIComponent(factor.id!),
        { method: "DELETE", headers },
      );
      if (!result.ok) {
        const detail = await result.json().catch(() => ({})) as { msg?: string; message?: string };
        return json({
          success: false,
          error: detail.msg ?? detail.message ?? "ลบ Factor ไม่สำเร็จ",
          removedCount: removed,
        }, result.status);
      }
      removed++;
    }

    console.log("Admin MFA factor reset", {
      actorId: actor.id,
      targetUserId: target.id,
      removed,
      reason,
    });
    return json({
      success: true,
      data: { email: target.email, removedCount: removed },
    });
  } catch (error) {
    console.error("/api/admin/mfa-reset", error);
    return json({
      success: false,
      error: error instanceof Error ? error.message : "รีเซ็ต MFA ไม่สำเร็จ",
    }, 500);
  }
}
