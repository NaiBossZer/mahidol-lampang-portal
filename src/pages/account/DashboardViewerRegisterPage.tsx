import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

export function DashboardViewerRegisterPage() {
  const [form, setForm] = useState({ fullName: "", email: "", organization: "", position: "", purpose: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const change = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) return setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
    setLoading(true);
    try {
      const response = await fetch("/api/viewer/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(form),
      });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "สมัครสมาชิกไม่สำเร็จ");
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ไม่สามารถสมัครสมาชิกได้");
    } finally {
      setLoading(false);
    }
  }

  const steps = [
    { number: "01", title: "กรอกข้อมูล", detail: "ระบุข้อมูลผู้สมัครและหน่วยงาน" },
    { number: "02", title: "ยืนยันอีเมล", detail: "กดยืนยันผ่านลิงก์ที่ส่งไปยังอีเมล" },
    { number: "03", title: "รอ Admin อนุมัติ", detail: "เจ้าหน้าที่ตรวจสอบคำขอสมัคร" },
    { number: "04", title: "เริ่มใช้งาน", detail: "เข้าสู่ Dashboard Viewer ได้หลังอนุมัติ" },
  ];

  return (
    <div className="min-h-dvh bg-surface-warm px-4 py-8 sm:px-6 lg:py-12">
      <main className="mx-auto w-full max-w-5xl">
        <header className="mb-7 flex items-center justify-center gap-3 sm:justify-start">
          <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="h-12 w-12 object-contain" />
          <div>
            <p className="text-sm font-black tracking-wide text-brand-navy">MAHIDOL UNIVERSITY</p>
            <p className="text-xs font-medium tracking-wider text-muted-ink">LAMPANG CAMPUS · SOCIAL ENGAGEMENT</p>
          </div>
        </header>

        <div className="grid overflow-hidden rounded-3xl border border-panel-line bg-white shadow-xl lg:grid-cols-[0.85fr_1.15fr]">
          <aside className="bg-brand-navy p-6 text-white sm:p-8 lg:p-10">
            <p className="text-xs font-bold tracking-[0.18em] text-blue-200">DASHBOARD VIEWER</p>
            <h1 className="mt-3 text-3xl font-black leading-tight">สมัครสมาชิก</h1>
            <p className="mt-3 text-sm leading-7 text-blue-100">
              ขอสิทธิ์เข้าใช้งาน Dashboard เพื่อติดตามข้อมูลกิจกรรมและผลการดำเนินงานที่เผยแพร่ของงานพันธกิจเพื่อสังคม
            </p>

            <div className="mt-9">
              <h2 className="text-sm font-bold text-white">ขั้นตอนการขอใช้งาน</h2>
              <ol className="mt-5 space-y-5">
                {steps.map((step, index) => (
                  <li key={step.number} className="flex gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-300/50 bg-white/10 text-xs font-bold text-white">{step.number}</span>
                    <div className="pt-0.5">
                      <p className="text-sm font-bold text-white">{step.title}</p>
                      <p className="mt-1 text-xs leading-5 text-blue-100">{step.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-9 rounded-2xl border border-white/15 bg-white/10 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <span aria-hidden="true">ⓘ</span>
                ขอบเขตสิทธิ์ Viewer
              </div>
              <p className="mt-2 text-xs leading-6 text-blue-100">
                ดูได้เฉพาะข้อมูลที่เผยแพร่และ Dashboard สาธารณะ ไม่สามารถแก้ไขข้อมูลหรือจัดการระบบได้ บัญชี Viewer ไม่ต้องใช้การยืนยันตัวตน 2 ขั้นตอน (2FA)
              </p>
            </div>
          </aside>

          <section className="p-6 sm:p-8 lg:p-10">
            {submitted ? (
              <div className="flex min-h-[520px] flex-col items-center justify-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl text-emerald-700" aria-hidden="true">✓</div>
                <h2 className="mt-5 text-2xl font-black text-brand-navy">ส่งคำขอสมัครเรียบร้อยแล้ว</h2>
                <p className="mt-3 max-w-md text-sm leading-7 text-muted-ink">
                  กรุณาตรวจสอบอีเมลและกดยืนยันตัวตน จากนั้น Admin จะตรวจสอบและอนุมัติคำขอ คุณจะสามารถเข้าใช้งาน Dashboard Viewer ได้เมื่อได้รับอนุมัติแล้ว
                </p>
                <Link to="/viewer/status" className="mt-7 inline-flex min-h-11 w-full max-w-sm items-center justify-center rounded-xl bg-brand-navy px-5 py-3 text-sm font-bold text-white transition hover:opacity-90">
                  ตรวจสอบสถานะคำขอ
                </Link>
                <Link to="/viewer/login" className="mt-4 text-sm font-semibold text-brand-blue hover:underline">ไปหน้าเข้าสู่ระบบ</Link>
              </div>
            ) : (
              <>
                <div className="mb-7">
                  <p className="text-xs font-bold tracking-widest text-brand-blue">CREATE YOUR ACCOUNT</p>
                  <h2 className="mt-2 text-2xl font-black text-brand-navy">ข้อมูลสำหรับสมัครสมาชิก</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-ink">กรุณากรอกข้อมูลให้ครบถ้วน ช่องที่มีเครื่องหมาย * จำเป็นต้องกรอก</p>
                </div>

                <form onSubmit={submit} className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="viewer-name" className="mb-1.5 block text-sm font-semibold text-ink">ชื่อ - นามสกุล <span className="text-red-600">*</span></label>
                    <input id="viewer-name" name="fullName" required maxLength={160} value={form.fullName} onChange={e => change("fullName", e.target.value)} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" autoComplete="name" placeholder="ระบุชื่อและนามสกุล" />
                  </div>

                  <div>
                    <label htmlFor="viewer-email" className="mb-1.5 block text-sm font-semibold text-ink">อีเมล <span className="text-red-600">*</span></label>
                    <input id="viewer-email" name="email" type="email" required maxLength={254} value={form.email} onChange={e => change("email", e.target.value)} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" autoComplete="email" placeholder="name@example.com" />
                  </div>

                  <div>
                    <label htmlFor="viewer-org" className="mb-1.5 block text-sm font-semibold text-ink">หน่วยงาน / สังกัด <span className="text-red-600">*</span></label>
                    <input id="viewer-org" name="organization" required maxLength={200} value={form.organization} onChange={e => change("organization", e.target.value)} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" autoComplete="organization" placeholder="ระบุหน่วยงานหรือสังกัด" />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="viewer-position" className="mb-1.5 block text-sm font-semibold text-ink">ตำแหน่ง</label>
                    <input id="viewer-position" name="position" maxLength={160} value={form.position} onChange={e => change("position", e.target.value)} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" autoComplete="organization-title" placeholder="ระบุตำแหน่ง (ถ้ามี)" />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="viewer-purpose" className="mb-1.5 block text-sm font-semibold text-ink">เหตุผลในการขอใช้งาน <span className="text-red-600">*</span></label>
                    <textarea id="viewer-purpose" name="purpose" required maxLength={1000} rows={3} value={form.purpose} onChange={e => change("purpose", e.target.value)} className="w-full resize-y rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" placeholder="อธิบายวัตถุประสงค์ในการเข้าใช้งาน" />
                  </div>

                  <div className="sm:col-span-2 border-t border-surface-subtle pt-5">
                    <h3 className="text-base font-bold text-brand-navy">กำหนดรหัสผ่าน</h3>
                    <p className="mt-1 text-xs text-muted-ink">รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร</p>
                  </div>

                  <div>
                    <label htmlFor="viewer-password" className="mb-1.5 block text-sm font-semibold text-ink">รหัสผ่าน <span className="text-red-600">*</span></label>
                    <input id="viewer-password" name="password" type="password" required minLength={8} maxLength={128} value={form.password} onChange={e => change("password", e.target.value)} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" autoComplete="new-password" placeholder="อย่างน้อย 8 ตัวอักษร" />
                  </div>

                  <div>
                    <label htmlFor="viewer-confirm" className="mb-1.5 block text-sm font-semibold text-ink">ยืนยันรหัสผ่าน <span className="text-red-600">*</span></label>
                    <input id="viewer-confirm" name="confirmPassword" type="password" required minLength={8} maxLength={128} value={form.confirmPassword} onChange={e => change("confirmPassword", e.target.value)} className="w-full rounded-xl border border-input bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" autoComplete="new-password" placeholder="กรอกรหัสผ่านอีกครั้ง" />
                  </div>

                  {error && <p role="alert" className="sm:col-span-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

                  <div className="sm:col-span-2 pt-1">
                    <button type="submit" disabled={loading} className="w-full rounded-xl bg-brand-navy px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
                      {loading ? "กำลังส่งคำขอ…" : "สมัครสมาชิกและส่งคำขออนุมัติ"}
                    </button>
                    <p className="mt-3 text-center text-xs leading-5 text-muted-ink">การสมัครสมาชิกถือเป็นการขอสิทธิ์ Dashboard Viewer เท่านั้น</p>
                  </div>
                </form>
              </>
            )}

            <footer className="mt-8 border-t border-surface-subtle pt-5 text-center text-sm">
              <p className="text-muted-ink">มีบัญชีอยู่แล้ว? <Link to="/viewer/login" className="font-bold text-brand-blue hover:underline">เข้าสู่ระบบ Dashboard</Link></p>
              <Link to="/" className="mt-3 inline-flex min-h-10 items-center font-semibold text-muted-ink hover:text-brand-blue">← กลับหน้าหลัก</Link>
            </footer>
          </section>
        </div>

        <p className="mt-5 text-center text-xs text-muted-ink">© 2026 งานพันธกิจเพื่อสังคม คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ มหาวิทยาลัยมหิดล</p>
      </main>
    </div>
  );
}
