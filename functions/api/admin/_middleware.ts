import { getSupabaseUser, hasAal2, json, supabaseConfig } from "../auth/_shared";

type Context = {
  request: Request;
  env: Record<string, unknown>;
  next: () => Promise<Response>;
};

function safeError(error: unknown) {
  return error instanceof Error
    ? { name: error.name, message: error.message.slice(0, 500) }
    : { name: "UnknownError", message: "Unexpected error" };
}

export async function onRequest(context: Context): Promise<Response> {
  const { request, env } = context;

  // Keep authentication failures separate from downstream handler failures so logs
  // identify the actual failing stage instead of mislabelling every error as MFA.
  try {
    const config = supabaseConfig(env);
    if (!config.configured) {
      console.error("Admin API auth configuration missing", {
        hasSupabaseUrl: Boolean(config.url),
        hasSupabaseKey: Boolean(config.key),
      });
      return json({ success: false, error: "Supabase Auth is not configured for this deployment", code: "AUTH_NOT_CONFIGURED" }, 503);
    }

    const user = await getSupabaseUser(request, env);
    if (!user) {
      return json({ success: false, error: "Session is missing, expired, or invalid", code: "UNAUTHENTICATED" }, 401);
    }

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
  } catch (error) {
    console.error("Admin API authentication middleware failure", safeError(error));
    return json(
      { success: false, error: "เกิดข้อผิดพลาดระหว่างตรวจสอบ Session หรือ MFA", code: "AUTH_CHECK_FAILED" },
      500,
    );
  }

  try {
    return await context.next();
  } catch (error) {
    const detail = safeError(error);
    // Return a small, redacted diagnostic because Preview logs may be unavailable.
    // Never expose request headers, cookies, tokens, or stack traces.
    const diagnosticMessage = detail.message
      .replace(/https?:\/\/[^\s"'<>]+/gi, "[redacted-url]")
      .replace(/Bearer\s+[^\s"'<>]+/gi, "Bearer [redacted]")
      .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[redacted-token]")
      .slice(0, 240);
    console.error("Admin API downstream handler failure", {
      name: detail.name,
      message: diagnosticMessage,
    });
    return json(
      {
        success: false,
        error: "เกิดข้อผิดพลาดภายใน API หลังผ่านการตรวจสอบสิทธิ์แล้ว",
        code: "ADMIN_HANDLER_FAILED",
        diagnostic: {
          stage: "middleware_next",
          errorType: detail.name,
          message: diagnosticMessage,
        },
      },
      500,
    );
  }
}
