import { json, supabaseConfig } from "../auth/_shared";

type PagesContext = { request: Request; env: Record<string, unknown> };

function allowedOrigin(origin: string) {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    return (url.protocol === "https:" &&
      (host === "mahidol-lampang-portal.pages.dev" || host.endsWith(".mahidol-lampang-portal.pages.dev"))) ||
      ((url.protocol === "http:" || url.protocol === "https:") && ["localhost", "127.0.0.1"].includes(host));
  } catch { return false; }
}

async function handlePost({ request, env }: PagesContext): Promise<Response> {
  const { url, key, configured } = supabaseConfig(env);
  if (!configured) return json({ error: "ระบบยืนยันตัวตนยังไม่ได้ตั้งค่า Supabase Auth" }, 503);
  if (!allowedOrigin(new URL(request.url).origin)) return json({ error: "ไม่อนุญาตให้สมัครจากเว็บไซต์นี้" }, 403);

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return json({ error: "ข้อมูลสมัครสมาชิกไม่ถูกต้อง" }, 400); }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const organization = typeof body.organization === "string" ? body.organization.trim() : "";
  const position = typeof body.position === "string" ? body.position.trim() : "";
  const purpose = typeof body.purpose === "string" ? body.purpose.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!fullName || fullName.length > 160) return json({ error: "กรุณาระบุชื่อ-นามสกุล" }, 400);
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "กรุณาระบุอีเมลที่ถูกต้อง" }, 400);
  if (!organization || organization.length > 200) return json({ error: "กรุณาระบุหน่วยงาน" }, 400);
  if (position.length > 160 || !purpose || purpose.length > 1000) return json({ error: "กรุณาระบุตำแหน่งและเหตุผลในการขอใช้งานให้ถูกต้อง" }, 400);
  if (password.length < 8 || password.length > 128) return json({ error: "รหัสผ่านต้องมีความยาว 8–128 ตัวอักษร" }, 400);

  const redirectTo = new URL("/auth/confirm", new URL(request.url).origin).toString();
  const response = await fetch(`${url}/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({
      email, password,
      data: { account_type: "dashboard_viewer", full_name: fullName, organization, position, purpose }
    }),
  });
  const result = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const message = String(result.msg ?? result.message ?? result.error_description ?? "");
    if (/signup is disabled|signups not allowed/i.test(message)) return json({ error: "ขณะนี้ระบบยังไม่เปิดรับสมัครสมาชิก" }, 503);
    if (/password should be|weak_password/i.test(message)) return json({ error: "รหัสผ่านไม่ผ่านเกณฑ์ความปลอดภัยของระบบ" }, 400);
    return json({ error: "ไม่สามารถสมัครสมาชิกได้ กรุณาตรวจสอบอีเมลหรือทดลองอีกครั้ง" }, 400);
  }
  return json({ success: true, data: { email, confirmationRequired: true }, message: "สมัครสำเร็จ กรุณายืนยันอีเมล จากนั้นรอ Admin อนุมัติ" }, 201);
}

export async function onRequestPost(context: PagesContext) { return handlePost(context); }
export async function onRequest(context: PagesContext) {
  if (context.request.method === "POST") return handlePost(context);
  return json({ error: "Method Not Allowed" }, 405, { Allow: "POST" });
}
