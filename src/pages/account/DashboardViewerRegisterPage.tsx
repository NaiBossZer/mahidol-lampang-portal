import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

export function DashboardViewerRegisterPage() {
  const [form, setForm] = useState({ fullName: "", email: "", organization: "", position: "", purpose: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const change = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (form.password !== form.confirmPassword) return setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
    setLoading(true);
    try {
      const response = await fetch("/api/viewer/signup", { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", body: JSON.stringify(form) });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "สมัครสมาชิกไม่สำเร็จ");
      setSubmitted(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ไม่สามารถสมัครสมาชิกได้"); }
    finally { setLoading(false); }
  }
  return <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-4 py-8"><main className="w-full max-w-xl rounded-2xl border border-panel-line bg-white p-6 shadow-xl sm:p-8">
    <header className="text-center"><img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="mx-auto h-16 w-16 object-contain"/><p className="mt-3 text-xs font-bold tracking-widest text-brand-blue">MAHIDOL UNIVERSITY · LAMPANG</p><h1 className="mt-2 text-2xl font-black text-brand-navy">สมัครสมาชิก Dashboard Viewer</h1><p className="mt-2 text-sm leading-6 text-muted-ink">สำหรับผู้ที่ต้องการติดตามและวิเคราะห์ผลการดำเนินงาน</p></header>
    {submitted ? <section className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center"><div className="text-3xl text-emerald-700">✓</div><h2 className="mt-2 text-lg font-bold text-emerald-900">ส่งคำขอสมัครแล้ว</h2><p className="mt-2 text-sm leading-6 text-emerald-800">กรุณายืนยันอีเมลจากลิงก์ที่ส่งไป จากนั้น Admin จะตรวจสอบและอนุมัติสิทธิ์ Dashboard Viewer คุณจะได้รับสิทธิ์เข้าดู Dashboard หลังอนุมัติเท่านั้น</p><Link to="/viewer/login" className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white">ไปหน้าเข้าสู่ระบบ</Link></section> :
    <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label htmlFor="viewer-name" className="mb-1 block text-sm font-semibold text-ink">ชื่อ - นามสกุล *</label><input id="viewer-name" required maxLength={160} value={form.fullName} onChange={e=>change("fullName",e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm" autoComplete="name"/></div>
      <div><label htmlFor="viewer-email" className="mb-1 block text-sm font-semibold text-ink">อีเมล *</label><input id="viewer-email" type="email" required maxLength={254} value={form.email} onChange={e=>change("email",e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm" autoComplete="email"/></div>
      <div><label htmlFor="viewer-org" className="mb-1 block text-sm font-semibold text-ink">หน่วยงาน / สังกัด *</label><input id="viewer-org" required maxLength={200} value={form.organization} onChange={e=>change("organization",e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm"/></div>
      <div className="sm:col-span-2"><label htmlFor="viewer-position" className="mb-1 block text-sm font-semibold text-ink">ตำแหน่ง</label><input id="viewer-position" maxLength={160} value={form.position} onChange={e=>change("position",e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm"/></div>
      <div className="sm:col-span-2"><label htmlFor="viewer-purpose" className="mb-1 block text-sm font-semibold text-ink">เหตุผลในการขอใช้งาน *</label><textarea id="viewer-purpose" required maxLength={1000} rows={3} value={form.purpose} onChange={e=>change("purpose",e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm"/></div>
      <div><label htmlFor="viewer-password" className="mb-1 block text-sm font-semibold text-ink">ตั้งรหัสผ่าน *</label><input id="viewer-password" type="password" required minLength={8} maxLength={128} value={form.password} onChange={e=>change("password",e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm" autoComplete="new-password"/></div>
      <div><label htmlFor="viewer-confirm" className="mb-1 block text-sm font-semibold text-ink">ยืนยันรหัสผ่าน *</label><input id="viewer-confirm" type="password" required minLength={8} maxLength={128} value={form.confirmPassword} onChange={e=>change("confirmPassword",e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm" autoComplete="new-password"/></div>
      {error && <p role="alert" className="sm:col-span-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="sm:col-span-2"><p className="mb-3 text-xs leading-5 text-muted-ink">การสมัครนี้เป็นการขอสิทธิ์ดู Dashboard เท่านั้น ไม่ใช่บัญชี Admin และไม่ต้องใช้ Authenticator (2FA)</p><button disabled={loading} className="w-full rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white disabled:opacity-60">{loading ? "กำลังส่งคำขอ…" : "สมัครและส่งคำขออนุมัติ"}</button></div>
    </form>}
    <div className="mt-5 border-t border-surface-subtle pt-4 text-center text-sm"><p className="text-muted-ink">มีบัญชีแล้ว? <Link to="/viewer/login" className="font-bold text-brand-blue">เข้าสู่ระบบ Dashboard</Link></p><Link to="/" className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-muted-ink">← กลับหน้าหลัก</Link></div>
  </main></div>;
}
