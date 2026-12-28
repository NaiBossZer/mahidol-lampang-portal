import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

export function MfaFactorResetPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [reason, setReason] = useState("");
  const [acknowledge, setAcknowledge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/admin/mfa-reset", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email, confirmEmail, reason, acknowledge }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; data?: { email?: string; removedCount?: number } };
      if (!response.ok) throw new Error(body.error ?? "รีเซ็ต Authenticator ไม่สำเร็จ");
      setSuccess(`รีเซ็ต Authenticator ของ ${body.data?.email ?? email} แล้ว จำนวน ${body.data?.removedCount ?? 0} รายการ ผู้ใช้ต้องลงทะเบียนใหม่หลังเข้าสู่ระบบ`);
      setEmail("");
      setConfirmEmail("");
      setReason("");
      setAcknowledge(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "เกิดข้อผิดพลาด");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <Link to="/admin/settings" className="text-sm font-semibold text-brand-blue">← กลับการตั้งค่าระบบ</Link>
      <section className="mt-5 rounded-2xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Account recovery · Admin only</p>
        <h1 className="mt-2 text-2xl font-black text-brand-navy">กู้คืนอุปกรณ์ Authenticator</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">ใช้เมื่อผู้ดูแลรายอื่นสูญเสียอุปกรณ์ 2FA เท่านั้น ผู้ดำเนินการต้องเข้าสู่ระบบและยืนยัน MFA (AAL2) แล้ว และไม่สามารถรีเซ็ตบัญชีตนเองได้</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-slate-700">อีเมลบัญชี Admin เป้าหมาย
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value.trim())} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" autoComplete="off" />
          </label>
          <label className="block text-sm font-semibold text-slate-700">ยืนยันอีเมลอีกครั้ง
            <input type="email" required value={confirmEmail} onChange={(e) => setConfirmEmail(e.target.value.trim())} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" autoComplete="off" />
          </label>
          <label className="block text-sm font-semibold text-slate-700">เหตุผลในการกู้คืน (อย่างน้อย 10 ตัวอักษร)
            <textarea required minLength={10} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <input type="checkbox" checked={acknowledge} onChange={(e) => setAcknowledge(e.target.checked)} className="mt-1" />
            <span>ยืนยันว่าได้รับคำร้องจากเจ้าของบัญชีแล้ว และเข้าใจว่าการดำเนินการนี้จะลบ TOTP Factor ของบัญชีเป้าหมายทั้งหมด</span>
          </label>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {success && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
          <button type="submit" disabled={busy || !acknowledge || email.toLowerCase() !== confirmEmail.toLowerCase() || reason.trim().length < 10} className="w-full rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "กำลังดำเนินการ…" : "ยืนยันและรีเซ็ต Authenticator"}</button>
        </form>
      </section>
    </main>
  );
}
