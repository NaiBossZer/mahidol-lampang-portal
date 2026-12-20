import { authFetch, getAccessToken, json, supabaseConfig } from "../_shared";

type Ctx = { request: Request; env: Record<string, unknown> };
type Factor = { id: string; factor_type?: string; type?: string; status?: string };

function userFactors(user: Record<string, any>): Factor[] {
  return Array.isArray(user?.factors) ? user.factors : [];
}

function isTotp(factor: Factor): boolean {
  return factor.factor_type === "totp" || factor.type === "totp";
}

export async function onRequestPost({ request, env }: Ctx) {
  if (!supabaseConfig(env).configured || !getAccessToken(request)) {
    return json({ error: "กรุณาเข้าสู่ระบบก่อน" }, 401);
  }

  // The authenticated /user response includes this user's MFA factors.
  const { response: userResponse, body: user } = await authFetch(request, env, "user");
  if (!userResponse?.ok) {
    return json(
      { error: "ไม่สามารถตรวจสอบปัจจัยยืนยันตัวตนได้" },
      userResponse?.status ?? 401,
    );
  }

  const factors = userFactors(user);
  const verified = factors.filter((factor) => isTotp(factor) && factor.status === "verified");

  // Never remove a verified factor here. It can only be removed after AAL2
  // (or by a separately authorized project-owner recovery procedure).
  if (verified.length) {
    return json(
      {
        error: "บัญชีนี้มี Authenticator ที่ยืนยันแล้ว กรุณาใช้รหัสจากแอปเพื่อเข้าสู่ระบบ",
        code: "MFA_FACTOR_EXISTS",
      },
      409,
    );
  }

  // A pending TOTP has no verified authenticator attached yet. Remove only
  // this signed-in user's unverified TOTP factors, then confirm cleanup.
  const pending = factors.filter(
    (factor) => isTotp(factor) && factor.status === "unverified" && factor.id,
  );

  for (const factor of pending) {
    const { response, body } = await authFetch(
      request,
      env,
      `factors/${encodeURIComponent(factor.id)}`,
      { method: "DELETE" },
    );
    if (!response?.ok) {
      return json(
        {
          error: String(body?.message ?? body?.msg ?? "ไม่สามารถยกเลิกการตั้งค่า Authenticator เดิมได้"),
          code: "MFA_PENDING_FACTOR_CLEANUP_FAILED",
        },
        response?.status ?? 400,
      );
    }
  }

  if (pending.length) {
    const { response, body } = await authFetch(request, env, "user");
    if (!response?.ok) {
      return json({ error: "ลบรายการตั้งค่าค้างแล้ว แต่ตรวจสอบสถานะอีกครั้งไม่สำเร็จ" }, 502);
    }
    const remaining = userFactors(body).filter(
      (factor) => isTotp(factor) && factor.status !== "verified",
    );
    if (remaining.length) {
      return json(
        { error: "ยังมีรายการ Authenticator ที่รอยืนยัน กรุณาลองเริ่มตั้งค่าใหม่อีกครั้ง", code: "MFA_PENDING_FACTOR_REMAINS" },
        409,
      );
    }
  }

  let friendlyName = "SOCIAL ENGAGEMENT @ MULP";
  try {
    const input = (await request.json()) as { friendlyName?: string };
    if (typeof input.friendlyName === "string" && input.friendlyName.trim()) {
      friendlyName = input.friendlyName.trim().slice(0, 64);
    }
  } catch {
    // Use the portal's default friendly name when no JSON body is provided.
  }

  const { response, body } = await authFetch(request, env, "factors", {
    method: "POST",
    // "issuer" controls the service/provider label encoded in the
    // otpauth:// URI shown by Google Authenticator. friendly_name alone
    // names the Supabase factor but does not replace the issuer.
    body: JSON.stringify({
      factor_type: "totp",
      friendly_name: friendlyName,
      issuer: "SOCIAL ENGAGEMENT @ MULP",
    }),
  });
  if (!response?.ok) {
    return json(
      { error: String(body?.message ?? body?.msg ?? "ไม่สามารถสร้าง QR Code ได้") },
      response?.status ?? 400,
    );
  }

  const totp = body?.totp ?? {};
  if (!body?.id || !totp?.qr_code || !totp?.secret) {
    return json({ error: "Supabase Auth ไม่ได้ส่งข้อมูล QR Code หรือ Secret Key กลับมา" }, 502);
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
