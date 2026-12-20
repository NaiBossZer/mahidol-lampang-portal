import { authFetch, getAccessToken, json, jwtClaims, supabaseConfig } from "../_shared";

type Ctx = { request: Request; env: Record<string, unknown> };
type Factor = { id: string; factor_type?: string; type?: string; status?: string; friendly_name?: string };

function userFactors(user: Record<string, any>): Factor[] {
  return Array.isArray(user?.factors) ? user.factors : [];
}

export async function onRequestGet({ request, env }: Ctx) {
  if (!supabaseConfig(env).configured || !getAccessToken(request)) {
    return json({ error: "กรุณาเข้าสู่ระบบก่อน" }, 401);
  }

  // Supabase Auth in this project responds 405 to GET /factors.
  // GET /user is the supported endpoint and includes the user's MFA factors.
  const { response, body } = await authFetch(request, env, "user");
  if (!response?.ok) {
    return json(
      { error: String(body?.message ?? body?.msg ?? "ไม่สามารถตรวจสอบ MFA ได้") },
      response?.status ?? 401,
    );
  }

  const totp = userFactors(body).filter(
    (factor) => factor.factor_type === "totp" || factor.type === "totp",
  );
  const verified = totp.filter((factor) => factor.status === "verified");
  const pending = totp.filter((factor) => factor.status !== "verified");
  const claims = jwtClaims(getAccessToken(request)!);

  return json({
    success: true,
    data: {
      aal: claims?.aal === "aal2" ? "aal2" : "aal1",
      verifiedFactors: verified.map((factor) => ({
        id: factor.id,
        friendlyName: factor.friendly_name ?? "Authenticator",
      })),
      pendingFactors: pending.map((factor) => ({
        id: factor.id,
        friendlyName: factor.friendly_name ?? "Authenticator",
      })),
      enrollmentRequired: verified.length === 0,
    },
  });
}

export async function onRequest({ request, env }: Ctx) {
  if (request.method === "GET") return onRequestGet({ request, env });
  return json({ error: "Method Not Allowed" }, 405, { Allow: "GET" });
}
