import {
  cookieHeaders,
  getCookie,
  getSupabaseUserForMfa,
  isAdminRole,
  json,
  supabaseConfig,
} from "./_shared";

type Env = Record<string, unknown>;
type Context = { request: Request; env: Env };

async function handle({ request, env }: Context): Promise<Response> {
  const { url, key, configured } = supabaseConfig(env);
  if (!configured) return json({ error: "Supabase Auth is not configured" }, 503);

  const session = await getSupabaseUserForMfa(request, env);
  if (!session) return json({ success: false, error: "กรุณาเข้าสู่ระบบก่อน" }, 401);
  if (!isAdminRole(session.app_metadata?.role)) {
    return json({ success: false, error: "ไม่มีสิทธิ์ใช้งาน 2FA สำหรับผู้ดูแลระบบ" }, 403);
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${session.accessToken}`,
    "Content-Type": "application/json",
  };

  if (request.method === "GET") {
    const response = await fetch(`${url}/auth/v1/user`, { headers });
    const result = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) {
      return json({ success: false, error: String(result.msg ?? result.message ?? result.error_description ?? "ไม่สามารถอ่านข้อมูล 2FA ได้") }, response.status);
    }
    // Supabase Auth returns the user's MFA factors from GET /user.
    // POST /factors is for enrolling a factor; it is not the List Factors API.
    const factors = Array.isArray(result.factors) ? result.factors : [];
    return json({
      success: true,
      data: {
        factors: factors
          .filter((factor) => (factor as Record<string, unknown>).factor_type === "totp")
          .map((factor) => {
            const item = factor as Record<string, unknown>;
            return { id: item.id, friendly_name: item.friendly_name, status: item.status, created_at: item.created_at };
          }),
      },
    });
  }

  if (request.method !== "POST") {
    return json({ success: false, error: "Method Not Allowed" }, 405, { Allow: "GET, POST" });
  }

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const action = typeof body?.action === "string" ? body.action : "";

  if (action === "enroll") {
    const response = await fetch(`${url}/auth/v1/factors`, {
      method: "POST",
      headers,
      body: JSON.stringify({ factor_type: "totp", friendly_name: "SOCIAL ENGAGEMENT @ MULP", issuer: "https://mahidol-lampang-portal.pages.dev" }),
    });
    const result = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) return json({ success: false, error: String(result.msg ?? result.message ?? result.error_description ?? result.error ?? "เริ่มลงทะเบียน Authenticator ไม่สำเร็จ") }, response.status);
    const totp = result.totp as Record<string, unknown> | undefined;
    return json({
      success: true,
      data: {
        id: result.id,
        qr_code: totp?.qr_code,
        secret: totp?.secret,
        uri: totp?.uri,
      },
    });
  }

  const factorId = typeof body?.factorId === "string" ? body.factorId : "";
  if (!factorId) return json({ success: false, error: "ไม่พบรหัสอุปกรณ์ 2FA" }, 400);

  if (action === "challenge") {
    const response = await fetch(`${url}/auth/v1/factors/${encodeURIComponent(factorId)}/challenge`, {
      method: "POST",
      headers,
      body: JSON.stringify({}),
    });
    const result = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) return json({ success: false, error: String(result.message ?? "ส่งคำขอยืนยันไม่สำเร็จ") }, response.status);
    return json({ success: true, data: { id: result.id ?? result.challenge_id } });
  }

  if (action === "verify") {
    const challengeId = typeof body?.challengeId === "string" ? body.challengeId : "";
    const code = typeof body?.code === "string" ? body.code.replace(/\s/g, "") : "";
    if (!challengeId || !/^\d{6}$/.test(code)) {
      return json({ success: false, error: "กรุณากรอกรหัส Authenticator 6 หลัก" }, 400);
    }

    const response = await fetch(`${url}/auth/v1/factors/${encodeURIComponent(factorId)}/verify`, {
      method: "POST",
      headers,
      body: JSON.stringify({ challenge_id: challengeId, code }),
    });
    const result = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) return json({ success: false, error: String(result.message ?? "รหัสยืนยันไม่ถูกต้อง") }, response.status);

    let accessToken = typeof result.access_token === "string" ? result.access_token : "";
    let refreshToken = typeof result.refresh_token === "string" ? result.refresh_token : getCookie(request, "sb_refresh_token") ?? "";
    let expiresIn = Number(result.expires_in ?? 28800);

    // Supabase may return the verified factor without rotating the session.
    // Refresh the existing session to obtain a JWT carrying the aal2 claim.
    if (!accessToken && refreshToken) {
      const refreshed = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      const refreshedResult = await refreshed.json().catch(() => ({})) as Record<string, unknown>;
      if (refreshed.ok) {
        accessToken = typeof refreshedResult.access_token === "string" ? refreshedResult.access_token : "";
        refreshToken = typeof refreshedResult.refresh_token === "string" ? refreshedResult.refresh_token : refreshToken;
        expiresIn = Number(refreshedResult.expires_in ?? expiresIn);
      }
    }

    if (!accessToken || !refreshToken) {
      return json({ success: false, error: "ยืนยัน 2FA แล้ว แต่ไม่สามารถต่ออายุ session ได้ กรุณาเข้าสู่ระบบใหม่" }, 502);
    }

    const responseHeaders = new Headers({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, private",
    });
    for (const cookie of cookieHeaders(accessToken, refreshToken, Number.isFinite(expiresIn) ? expiresIn : 28800)) {
      responseHeaders.append("Set-Cookie", cookie);
    }
    return new Response(JSON.stringify({ success: true, data: { verified: true } }), {
      status: 200,
      headers: responseHeaders,
    });
  }

  if (action === "unenroll") {
    const response = await fetch(`${url}/auth/v1/factors/${encodeURIComponent(factorId)}`, {
      method: "DELETE",
      headers,
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as Record<string, unknown>;
      return json({ success: false, error: String(result.message ?? "ยกเลิกอุปกรณ์ 2FA ไม่สำเร็จ") }, response.status);
    }
    return json({ success: true, data: { removed: true } });
  }

  return json({ success: false, error: "คำสั่ง 2FA ไม่ถูกต้อง" }, 400);
}

export async function onRequest(context: Context) {
  return handle(context);
}
