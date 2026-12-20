import { json, supabaseConfig } from "./_shared";

type PagesContext = { request: Request; env: Record<string, unknown> };

async function handlePost({ request, env }: PagesContext): Promise<Response> {
  const { url, key, configured } = supabaseConfig(env);
  if (!configured) return json({ error: "ระบบยืนยันตัวตนยังไม่ได้ตั้งค่า Supabase Auth" }, 503);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "ข้อมูลยืนยันอีเมลไม่ถูกต้อง" }, 400);
  }

  const accessToken = typeof body.accessToken === "string" ? body.accessToken : "";
  if (!accessToken || accessToken.length > 8192) {
    return json({ error: "ลิงก์ยืนยันอีเมลไม่ถูกต้องหรือหมดอายุ" }, 400);
  }

  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) {
    return json({ error: "ลิงก์ยืนยันอีเมลไม่ถูกต้องหรือหมดอายุ กรุณาสมัครใหม่หรือติดต่อผู้ดูแลระบบ" }, 400);
  }

  const user = (await response.json().catch(() => ({}))) as {
    email?: string;
    email_confirmed_at?: string | null;
    confirmed_at?: string | null;
  };
  if (!user.email_confirmed_at && !user.confirmed_at) {
    return json({ error: "ยังไม่พบการยืนยันอีเมล กรุณาเปิดลิงก์จากอีเมลอีกครั้ง" }, 400);
  }

  return json({ success: true, data: { email: user.email ?? null, confirmed: true } });
}

export async function onRequestPost(context: PagesContext) {
  return handlePost(context);
}

export async function onRequest(context: PagesContext) {
  if (context.request.method === "POST") return handlePost(context);
  return json({ error: "Method Not Allowed" }, 405, { Allow: "POST" });
}
