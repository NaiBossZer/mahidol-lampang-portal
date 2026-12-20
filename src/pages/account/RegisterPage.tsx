import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

export function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
      return;
    }
    if (password.length < 8) {
      setError("กรุณาตั้งรหัสผ่านอย่างน้อย 8 ตัวอักษร");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ email, password }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "สมัครสมาชิกไม่สำเร็จ");
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ไม่สามารถเชื่อมต่อระบบสมัครสมาชิกได้");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-4 py-8">
      <main className="w-full max-w-md rounded-2xl border border-panel-line bg-white p-6 shadow-xl sm:p-8">
        <header className="text-center">
          <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="mx-auto h-16 w-16 object-contain" />
          <p className="mt-3 text-sm font-semibold text-brand-blue">MAHIDOL UNIVERSITY · LAMPANG</p>
          <h1 className="mt-2 text-2xl font-black text-brand-navy">สมัครเข้าใช้งาน</h1>
          <p className="mt-2 text-sm leading-6 text-muted-ink">สร้างบัญชีผู้ใช้งานด้วยอีเมลและรหัสผ่านของคุณ</p>
        </header>

        {submitted ? (
          <section className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700" aria-hidden="true">✓</div>
            <h2 className="mt-3 text-lg font-bold text-emerald-900">ส่งลิงก์ยืนยันแล้ว</h2>
            <p className="mt-2 break-all text-sm font-semibold text-emerald-900">{email}</p>
            <p className="mt-2 text-sm leading-6 text-emerald-800">กรุณาเปิดอีเมลและกดลิงก์ยืนยันเพื่อเปิดใช้งานบัญชี หากไม่พบอีเมล โปรดตรวจสอบใน Junk หรือ Spam</p>
            <Link to="/account/login" className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white">ไปหน้าเข้าสู่ระบบ</Link>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="register-email" className="mb-1.5 block text-sm font-semibold text-ink">อีเมล</label>
              <input id="register-email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" />
            </div>
            <div>
              <label htmlFor="register-password" className="mb-1.5 block text-sm font-semibold text-ink">ตั้งรหัสผ่าน</label>
              <input id="register-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" />
              <p className="mt-1 text-xs text-muted-ink">อย่างน้อย 8 ตัวอักษร</p>
            </div>
            <div>
              <label htmlFor="register-confirm-password" className="mb-1.5 block text-sm font-semibold text-ink">ยืนยันรหัสผ่าน</label>
              <input id="register-confirm-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" />
            </div>

            {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm leading-5 text-red-700">{error}</p>}

            <div className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
              บัญชีที่สมัครใหม่จะได้รับสิทธิ์ <strong>User</strong> โดยอัตโนมัติ การสมัครสมาชิกไม่สามารถกำหนดสิทธิ์ Admin ได้
            </div>
            <button type="submit" disabled={loading} className="w-full rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0F3553] disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? "กำลังสมัครสมาชิก…" : "สมัครสมาชิก"}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-surface-subtle pt-4 text-center text-sm">
          <p className="text-muted-ink">มีบัญชีอยู่แล้ว? <Link to="/account/login" className="font-bold text-brand-blue hover:underline">เข้าสู่ระบบ</Link></p>
          <Link to="/" className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-muted-ink hover:text-brand-blue">← กลับสู่หน้าหลัก</Link>
        </div>
      </main>
    </div>
  );
}
