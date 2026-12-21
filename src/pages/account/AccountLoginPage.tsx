import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ShieldCheck, UserPlus } from "lucide-react";

export function AccountLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedRedirect = searchParams.get("redirect");
  const adminRedirect = requestedRedirect?.startsWith("/admin") || requestedRedirect === "/dashboard" ? requestedRedirect : "/dashboard";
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

      // First identify an ordinary Viewer account without imposing Admin MFA.
      const viewerCheck = await fetch("/api/viewer/me", {
        credentials: "include",
        cache: "no-store",
      });
      const viewerBody = (await viewerCheck.json().catch(() => ({}))) as {
        data?: { authenticated?: boolean; status?: string };
        error?: string;
      };

      if (viewerBody.data?.authenticated) {
        navigate("/viewer/status", { replace: true });
        return;
      }

      // Preserve the existing ordinary-account sign-in behavior.
      const ordinaryCheck = await fetch("/api/auth/user-me", {
        credentials: "include",
        cache: "no-store",
      });
      if (ordinaryCheck.ok) {
        navigate("/", { replace: true, state: { accountSignedIn: true } });
        return;
      }

      // Admin accounts are identified by the Admin-only session endpoint.
      // AAL1 must go through the existing mandatory TOTP/AAL2 challenge.
      const adminCheck = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });
      const adminBody = (await adminCheck.json().catch(() => ({}))) as {
        data?: { authorized?: boolean; role?: string };
        error?: string;
      };
      if (adminCheck.status === 428) {
        navigate(`/mfa?redirect=${encodeURIComponent(adminRedirect)}`, { replace: true });
        return;
      }
      if (adminCheck.ok && adminBody.data?.authorized && adminBody.data.role) {
        sessionStorage.setItem("dashboard_auth", "true");
        navigate(adminRedirect, { replace: true });
        return;
      }

      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      throw new Error(
        adminCheck.status === 403
          ? "บัญชีนี้ยังไม่ได้รับสิทธิ์เข้าใช้งานระบบ"
          : viewerBody.error ?? "ไม่สามารถตรวจสอบสิทธิ์บัญชีได้"
      );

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
          <button type="submit" disabled={loading} className="w-full rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0F3553] disabled:cursor-not-allowed disabled:opacity-60">{loading ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}</button>
        </form>

        <section aria-label="ทางเลือกการเข้าใช้งาน" className="mt-6 space-y-3 border-t border-surface-subtle pt-5">
          <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-blue shadow-sm">
                <UserPlus className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-brand-navy">ยังไม่มีบัญชีผู้ใช้งาน?</h2>
                <p className="mt-1 text-xs leading-5 text-muted-ink">สร้างบัญชีเพื่อสมัครเข้าร่วมกิจกรรมและติดตามข้อมูลของคุณ</p>
                <Link to="/register" className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-95">
                  สมัครสมาชิก <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          <div className="flex min-h-14 items-center gap-3 rounded-xl border border-surface-subtle px-4 py-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">สำหรับผู้ดูแลระบบ</span>
              <span className="mt-0.5 block text-xs text-muted-ink">เข้าสู่ระบบ Admin</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-blue" aria-hidden="true" />
          </Link>

          <div className="pt-1 text-center">
            <Link to="/" className="inline-flex min-h-10 items-center gap-2 px-3 text-sm font-semibold text-muted-ink transition hover:text-brand-blue">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> กลับสู่หน้าหลัก
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
