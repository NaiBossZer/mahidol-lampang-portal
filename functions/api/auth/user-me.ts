import { getSupabaseUser, isAdminRole, json, supabaseConfig } from "./_shared";

type PagesContext = { request: Request; env: Record<string, unknown> };

async function handleGet({ request, env }: PagesContext): Promise<Response> {
  const config = supabaseConfig(env);
  if (!config.configured) return json({ success: false, error: "Supabase Auth is not configured" }, 503);

  const user = await getSupabaseUser(request, env);
  if (!user) return json({ success: false, data: { authenticated: false } }, 401);

  const authUser = user as typeof user & {
    email_confirmed_at?: string | null;
    confirmed_at?: string | null;
  };
  if (!authUser.email_confirmed_at && !authUser.confirmed_at) {
    return json({ success: false, error: "กรุณายืนยันอีเมลก่อนเข้าใช้งาน" }, 403);
  }

  // This endpoint is exclusively for ordinary accounts. Admins must continue
  // through the existing Admin login and mandatory TOTP/AAL2 flow.
  if (isAdminRole(user.app_metadata?.role)) {
    return json({ success: false, error: "บัญชีผู้ดูแลระบบต้องเข้าสู่ระบบผ่านช่องทาง Admin" }, 403);
  }

  return json({
    success: true,
    data: {
      authenticated: true,
      role: "User",
      user: {
        id: user.id,
        email: user.email ?? null,
        fullName: String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").trim() || null,
      },
    },
  });
}

export async function onRequestGet(context: PagesContext) {
  try {
    return await handleGet(context);
  } catch {
    return json({ success: false, error: "ไม่สามารถตรวจสอบบัญชีผู้ใช้ได้" }, 500);
  }
}

export async function onRequest(context: PagesContext) {
  if (context.request.method === "GET") return onRequestGet(context);
  return json({ error: "Method Not Allowed" }, 405, { Allow: "GET" });
}
