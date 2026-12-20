import { authFetch, getAccessToken, json, supabaseConfig } from "../_shared";

type Ctx = { request: Request; env: Record<string, unknown> };
type Factor = { id: string; factor_type?: string; type?: string; status?: string };

function userFactors(user: Record<string, any>): Factor[] {
  return Array.isArray(user?.factors) ? user.factors : [];
}

export async function onRequestPost({ request, env }: Ctx) {
  if (!supabaseConfig(env).configured || !getAccessToken(request)) {
    return json({ error: "กรุณาเข้าสู่ระบบก่อน" }, 401);
  }

  // Read existing factors from the authenticated user record.
  // GET /factors returns 405 on this project's current Supabase Auth API.
  const { response: userResponse, body: user } = await authFetch(request, env, "user");
  if (!userResponse?.ok) {
    return json(
      { error: "ไม่สามารถตรวจสอบปัจจัยยืนยันตัวตนได้" },
      userResponse?.status ?? 401,
    );
  }

  const factors = userFactors(user);
  const verified = factors.filter(
    (factor) =>
      (factor.factor_type === "totp" || factor.type === "totp") &&
      factor.status === "verified",
  );
  const pending = factors.filter(
    (factor) =>
      (factor.factor_type === "totp" || factor.type === "totp") &&
      factor.status !== "verified",
  );

  if (verified.length) {
    return json(
      {
        error: "บัญชีนี้มี Authenticator ที่ยืนยันแล้ว กรุณาใช้รหัสจากแอปเพื่อเข้าสู่ระบบ",
        code: "MFA_FACTOR_EXISTS",
      },
      409,
    );
  }
  if (pending.length) {
    return json(
      {
        error: "พบบัญชี Authenticator ที่รอยืนยันอยู่ เพื่อป้องกันการสร้าง Factor ซ้ำ กรุณาติดต่อผู้ดูแลระบบตรวจสอบก่อน",
        code: "MFA_PENDING_FACTOR_EXISTS",
      },
      409,
    );
  }

  let friendlyName = "SOCIAL ENGAGEMENT";
  try {
    const input = (await request.json()) as { friendlyName?: string };
    if (typeof input.friendlyName === "string" && input.friendlyName.trim()) {
      friendlyName = input.friendlyName.trim().slice(0, 64);
    }
  } catch {
    // Keep the default friendly name when the request has no JSON body.
  }

  const { response, body } = await authFetch(request, env, "factors", {
    method: "POST",
    body: JSON.stringify({ factor_type: "totp", friendly_name: friendlyName }),
  });
  if (!response?.ok) {
    return json(
      { error: String(body?.message ?? body?.msg ?? "ไม่สามารถสร้าง QR Code ได้") },
      response?.status ?? 400,
    );
  }

  const totp = body?.totp ?? {};
  if (!body?.id || !totp?.qr_code) {
    return json({ error: "Supabase Auth ไม่ได้ส่งข้อมูล QR Code กลับมา" }, 502);
  }

  return json({
    success: true,
    data: {
      factorId: body.id,
      qrCode: totp.qr_code,
      secret: totp.secret,
      uri: totp.uri,
      friendlyName: body.friendly_name ?? friendlyName,
    },
  });
}

export async function onRequest({ request, env }: Ctx) {
  if (request.method === "POST") return onRequestPost({ request, env });
  return json({ error: "Method Not Allowed" }, 405, { Allow: "POST" });
}
