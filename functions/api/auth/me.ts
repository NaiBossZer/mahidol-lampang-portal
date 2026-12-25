import { getSupabaseUser, hasAal2, isAdminRole, json, permissionsForRole, supabaseConfig } from "./_shared";

type PagesContext = { request: Request; env: Record<string, unknown> };

async function handleGet({ request, env }: PagesContext): Promise<Response> {
  const config = supabaseConfig(env);
  if (!config.configured) {
    console.error("Auth session check: Supabase environment is not configured", {
      hasSupabaseUrl: Boolean(config.url),
      hasSupabaseKey: Boolean(config.key),
    });
    return json({ success: false, error: "Supabase Auth is not configured for this deployment", code: "AUTH_NOT_CONFIGURED" }, 503);
  }

  const user = await getSupabaseUser(request, env);
  if (!user) return json({ success: false, data: { authenticated: false } }, 401);

  // Resolve the role before MFA. Non-admin accounts must never be mistaken
  // for Admin merely because their authenticated session is at AAL1.
  const roleValue = user.app_metadata?.role;
  const isAdmin = isAdminRole(roleValue);
  if (!isAdmin) {
    return json({ success: false, data: { authenticated: true, authorized: false, isAdmin: false } }, 403);
  }

  // AAL1 is an expected state before the Admin TOTP challenge.
  if (!hasAal2(request)) {
    return json({ success: false, data: { authenticated: true, authorized: false, isAdmin: true, mfaRequired: true, aal: "aal1", user: { id: user.id, email: user.email ?? null, fullName: String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").trim() || null } } }, 428);
  }

  return json({
    success: true,
    data: {
      authenticated: true,
      authorized: true,
      isAdmin: true,
      mfaRequired: false,
      aal: "aal2",
      user: { id: user.id, email: user.email ?? null, fullName: String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "").trim() || null },
      role: roleValue,
      permissions: permissionsForRole(roleValue),
    },
  });
}

export async function onRequestGet(context: PagesContext) {
  try {
    return await handleGet(context);
  } catch (error) {
    const detail = error instanceof Error
      ? { name: error.name, message: error.message.slice(0, 500) }
      : { name: "UnknownError", message: "Unexpected auth session check failure" };
    console.error("GET /api/auth/me failed", detail);
    return json({ success: false, error: "ไม่สามารถตรวจสอบ Session ได้", code: "SESSION_CHECK_FAILED" }, 500);
  }
}

export async function onRequest(context: PagesContext) {
  if (context.request.method === "GET") return onRequestGet(context);
  return json({ error: "Method Not Allowed" }, 405, { Allow: "GET" });
}
