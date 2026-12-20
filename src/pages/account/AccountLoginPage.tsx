import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

export function AccountLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({ email, password }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "เข้าสู่ระบบไม่สำเร็จ");

      const check = await fetch("/api/auth/user-me", {
        credentials: "include",
        cache: "no-store",
      });
      const checkBody = (await check.json().catch(() => ({}))) as { error?: string };
      if (!check.ok) {
        await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
        if (check.status === 403) {
          throw new Error(checkBody.error ?? "บัญชีนี้ไม่ใช่บัญชีผู้ใช้ทั่วไป กรุณาเข้าสู่ระบบผ่านหน้า Admin");
        }
        throw new Error(checkBody.error ?? "ไม่สามารถตรวจสอบบัญชีผู้ใช้ได้");
      }
      navigate("/", { replace: true, state: { accountSignedIn: true } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ไม่สามารถเชื่อมต่อระบบได้");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-4 py-8">
      <main className="w-full max-w-md rounded-2xl border border-panel-line bg-white p-6 shadow-xl sm:p-8">
        <header className="text-center">
          <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="mx-auto h-16 w-16 object-contain" />
          <h1 className="mt-3 text-2xl font-black text-brand-navy">เข้าสู่ระบบผู้ใช้งาน</h1>
          <p className="mt-2 text-sm text-muted-ink">ใช้อีเมลและรหัสผ่านที่ลงทะเบียนไว้</p>
        </header>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="account-email" className="mb-1.5 block text-sm font-semibold text-ink">อีเมล</label>
            <input id="account-email" type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" />
          </div>
          <div>
            <label htmlFor="account-password" className="mb-1.5 block text-sm font-semibold text-ink">รหัสผ่าน</label>
            <input id="account-password" type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" />
          </div>
          {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm leading-5 text-red-700">{error}</p>}
          <button type="submit" disabled={loading} className="w-full rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white disabled:opacity-60">{loading ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}</button>
        </form>

        <div className="mt-5 border-t border-surface-subtle pt-4 text-center text-sm">
          <p className="text-muted-ink">ยังไม่มีบัญชี? <Link to="/register" className="font-bold text-brand-blue hover:underline">สมัครสมาชิก</Link></p>
          <p className="mt-3 text-xs text-muted-ink">สำหรับผู้ดูแลระบบ <Link to="/login" className="font-semibold text-brand-blue hover:underline">เข้าสู่ระบบ Admin</Link></p>
          <Link to="/" className="mt-3 inline-flex min-h-10 items-center font-semibold text-muted-ink hover:text-brand-blue">← กลับสู่หน้าหลัก</Link>
        </div>
      </main>
    </div>
  );
}
