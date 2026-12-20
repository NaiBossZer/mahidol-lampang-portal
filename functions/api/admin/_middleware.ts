import { getSupabaseUser, hasAal2, json, supabaseConfig } from "../auth/_shared";

type Context = { request: Request; env: Record<string, unknown> };

export async function onRequest({ request, env }: Context, next: () => Promise<Response>): Promise<Response> {
  try {
    if (!supabaseConfig(env).configured) {
      return json({ success: false, error: "Supabase Auth is not configured" }, 503);
    }

    const user = await getSupabaseUser(request, env);
    if (!user) return json({ success: false, error: "Unauthorized" }, 401);

    if (!hasAal2(request)) {
      return json(
        {
          success: false,
          error: "ต้องยืนยันตัวตนด้วย Authenticator ก่อนใช้งาน",
          code: "MFA_REQUIRED",
          aal: "aal1",
        },
        428,
      );
    }

    return await next();
  } catch (error) {
    const safeError =
      error instanceof Error
        ? { name: error.name, message: error.message.slice(0, 500) }
        : { name: "UnknownError", message: "Unexpected admin middleware failure" };
    console.error("Admin API middleware failure", safeError);
    return json({ success: false, error: "ไม่สามารถตรวจสอบสิทธิ์ผู้ดูแลระบบได้" }, 500);
  }
}
