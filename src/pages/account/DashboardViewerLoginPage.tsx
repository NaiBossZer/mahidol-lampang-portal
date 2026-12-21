import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

export function DashboardViewerLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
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
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "เข้าสู่ระบบไม่สำเร็จ");

      const check = await fetch("/api/viewer/me", { credentials: "include", cache: "no-store" });
      const status = await check.json().catch(() => ({})) as { data?: { dashboardAccess?: boolean }; error?: string };
      if (check.status === 403 && /Admin/.test(status.error ?? "")) throw new Error(status.error!);
      if (check.status === 401) throw new Error(status.error ?? "กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ");
      if (status.data?.dashboardAccess) navigate("/viewer/dashboard", { replace: true });
      else navigate("/viewer/status", { replace: true });
    } catch (cause) {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
      setError(cause instanceof Error ? cause.message : "ไม่สามารถเข้าสู่ระบบได้");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-surface-warm px-4 py-8 sm:px-6 lg:flex lg:items-center lg:justify-center lg:py-12">
      <main className="mx-auto w-full max-w-5xl">
        <header className="mb-7 flex items-center justify-center gap-3 lg:justify-start">
          <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="h-12 w-12 object-contain" />
          <div>
            <p className="text-sm font-black tracking-wide text-brand-navy">MAHIDOL UNIVERSITY</p>
            <p className="text-xs font-medium tracking-wider text-muted-ink">LAMPANG CAMPUS · SOCIAL ENGAGEMENT</p>
          </div>
        </header>

        <div className="grid overflow-hidden rounded-3xl border border-panel-line bg-white shadow-xl lg:grid-cols-[1fr_1fr]">
          <aside className="relative flex min-h-[300px] flex-col justify-between overflow-hidden bg-brand-navy p-7 text-white sm:p-10 lg:min-h-[590px]">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border-[36px] border-white/5" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full border-[42px] border-white/5" />
            <div className="relative">
              <p className="text-xs font-bold tracking-[0.2em] text-blue-200">SOCIAL ENGAGEMENT</p>
              <h1 className="mt-4 max-w-md text-3xl font-black leading-tight sm:text-4xl">ติดตามผลการดำเนินงาน<br />ได้ในที่เดียว</h1>
              <p className="mt-4 max-w-sm text-sm leading-7 text-blue-100">
                เข้าสู่ Dashboard เพื่อดูภาพรวมกิจกรรมและข้อมูลผลการดำเนินงานที่เผยแพร่
              </p>
            </div>
            <div className="relative mt-9 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-xl" aria-hidden="true">▦</div>
                <div>
                  <p className="text-sm font-bold">Dashboard Viewer</p>
                  <p className="mt-1 text-xs text-blue-100">สำหรับผู้ได้รับอนุมัติ</p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-6 text-blue-100">บัญชี Viewer ใช้อีเมลและรหัสผ่านในการเข้าสู่ระบบ ไม่ต้องใช้ 2FA</p>
            </div>
          </aside>

          <section className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
            <div className="mb-8">
              <p className="text-xs font-bold tracking-[0.18em] text-brand-blue">WELCOME BACK</p>
              <h2 className="mt-2 text-2xl font-black text-brand-navy sm:text-3xl">เข้าสู่ระบบ</h2>
              <p className="mt-2 text-sm leading-6 text-muted-ink">กรอกอีเมลและรหัสผ่านเพื่อเข้าใช้งาน Dashboard</p>
            </div>

            <form onSubmit={submit} className="space-y-5">
              <div>
                <label htmlFor="viewer-login-email" className="mb-2 block text-sm font-semibold text-ink">อีเมล</label>
                <input
                  id="viewer-login-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-input bg-white px-4 py-3.5 text-sm outline-none transition placeholder:text-muted-ink/60 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15"
                />
              </div>

              <div>
                <label htmlFor="viewer-login-password" className="mb-2 block text-sm font-semibold text-ink">รหัสผ่าน</label>
                <div className="relative">
                  <input
                    id="viewer-login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    placeholder="กรอกรหัสผ่าน"
                    className="w-full rounded-xl border border-input bg-white px-4 py-3.5 pr-20 text-sm outline-none transition placeholder:text-muted-ink/60 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15"
                  />
                  <button type="button" onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 my-auto min-h-10 px-2 text-xs font-semibold text-brand-blue hover:underline" aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}>
                    {showPassword ? "ซ่อน" : "แสดง"}
                  </button>
                </div>
              </div>

              {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-700">{error}</p>}

              <button type="submit" disabled={loading} className="w-full rounded-xl bg-brand-navy px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
                {loading ? "กำลังตรวจสอบ..." : "เข้าสู่ Dashboard"}
              </button>
            </form>

            <div className="mt-8 border-t border-surface-subtle pt-6 text-center">
              <p className="text-sm text-muted-ink">ยังไม่มีบัญชี? <Link to="/register" className="font-bold text-brand-blue hover:underline">สมัครสมาชิก</Link></p>
              <Link to="/" className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-muted-ink transition hover:text-brand-blue">← กลับหน้าหลัก</Link>
            </div>
          </section>
        </div>

        <p className="mt-5 text-center text-xs text-muted-ink">© 2026 งานพันธกิจเพื่อสังคม คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ มหาวิทยาลัยมหิดล</p>
      </main>
    </div>
  );
}
