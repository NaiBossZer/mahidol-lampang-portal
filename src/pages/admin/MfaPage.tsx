import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";

type Factor = { id: string; friendly_name?: string; status?: string };
type MfaMode = "loading" | "enroll" | "challenge" | "done" | "error";

export function MfaPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const requestedRedirect = params.get("redirect") ?? "/dashboard";
  const redirect = requestedRedirect.startsWith("/admin") || requestedRedirect === "/dashboard"
    ? requestedRedirect
    : "/dashboard";
  const [mode, setMode] = useState<MfaMode>("loading");
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const postMfa = useCallback(async (body: Record<string, string>) => {
    const response = await fetch("/api/auth/mfa", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({})) as {
      data?: { id?: string; qr_code?: string; secret?: string; verified?: boolean };
      error?: string;
    };
    if (!response.ok) throw new Error(result.error ?? "ดำเนินการ 2FA ไม่สำเร็จ");
    return result.data ?? {};
  }, []);

  const start = useCallback(async () => {
    setMode("loading");
    setError("");
    try {
      const sessionResponse = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
      const session = await sessionResponse.json().catch(() => ({})) as {
        data?: { authorized?: boolean; mfaRequired?: boolean };
      };
      if (!sessionResponse.ok || !session.data?.authorized) {
        navigate("/login", { replace: true });
        return;
      }
      if (!session.data.mfaRequired) {
        setMode("done");
        navigate(redirect, { replace: true });
        return;
      }

      const factorsResponse = await fetch("/api/auth/mfa", { credentials: "include", cache: "no-store" });
      const factorsBody = await factorsResponse.json().catch(() => ({})) as {
        data?: { factors?: Factor[] };
      };
      if (!factorsResponse.ok) throw new Error("ไม่สามารถตรวจสอบอุปกรณ์ Authenticator ได้");
      const verifiedFactor = (factorsBody.data?.factors ?? []).find((factor) => factor.status === "verified");

      if (verifiedFactor) {
        setFactorId(verifiedFactor.id);
        const challenge = await postMfa({ action: "challenge", factorId: verifiedFactor.id });
        if (!challenge.id) throw new Error("ไม่สามารถสร้างคำขอยืนยันรหัสได้");
        setChallengeId(challenge.id);
        setMode("challenge");
      } else {
        const enrolled = await postMfa({ action: "enroll" });
        if (!enrolled.id || !enrolled.qr_code) throw new Error("ไม่สามารถสร้าง QR Code สำหรับลงทะเบียนได้");
        setFactorId(enrolled.id);
        setQrCode(enrolled.qr_code);
        setSecret(enrolled.secret ?? "");
        setMode("enroll");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "เกิดข้อผิดพลาดในการตั้งค่า 2FA");
      setMode("error");
    }
  }, [navigate, postMfa, redirect]);

  useEffect(() => {
    void start();
  }, [start]);

  const handleVerify = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("กรุณากรอกรหัส 6 หลักจากแอป Authenticator");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let activeChallengeId = challengeId;
      if (mode === "enroll") {
        const challenge = await postMfa({ action: "challenge", factorId });
        if (!challenge.id) throw new Error("ไม่สามารถสร้างคำขอยืนยันได้");
        activeChallengeId = challenge.id;
        setChallengeId(challenge.id);
      }
      const result = await postMfa({ action: "verify", factorId, challengeId: activeChallengeId, code });
      if (!result.verified) throw new Error("ยืนยันรหัสไม่สำเร็จ");
      const sessionResponse = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
      const session = await sessionResponse.json().catch(() => ({})) as { data?: { mfaRequired?: boolean } };
      if (!sessionResponse.ok || session.data?.mfaRequired) {
        throw new Error("ยืนยันรหัสแล้ว แต่ session ยังไม่อยู่ในระดับ AAL2 กรุณาลองเข้าสู่ระบบใหม่");
      }
      setMode("done");
      navigate(redirect, { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "รหัสยืนยันไม่ถูกต้อง");
      if (mode === "enroll") setChallengeId("");
    } finally {
      setBusy(false);
    }
  };

  const qrImage = qrCode.startsWith("data:")
    ? qrCode
    : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrCode)}`;

  const activeStep = mode === "challenge" || mode === "enroll" ? 2 : mode === "done" ? 3 : 1;

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[radial-gradient(ellipse_at_top,#e8f1ff_0%,#f5f8ff_48%,#f8fafc_100%)] font-sans text-slate-900">
      <div aria-hidden="true" className="pointer-events-none absolute -right-28 top-40 h-96 w-96 rounded-full border-[36px] border-blue-100/50" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 bottom-12 h-80 w-80 rounded-full border-[28px] border-blue-100/40" />

      <header className="relative overflow-hidden border-b-[3px] border-[#e8bd43] bg-[#082f67] text-white shadow-lg">
        <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(115deg,transparent_43%,rgba(41,112,190,.24)_43%,rgba(41,112,190,.24)_57%,transparent_57%)]" />
        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <img src="/social-engagement-logo.png" alt="Mahidol University" className="h-12 w-12 shrink-0 rounded-full bg-white object-contain p-1 sm:h-14 sm:w-14" />
            <div className="min-w-0 border-l border-white/40 pl-4">
              <p className="truncate text-base font-extrabold tracking-wide sm:text-xl">MAHIDOL LAMPANG</p>
              <p className="truncate text-xs font-medium text-blue-100 sm:text-sm">มหาวิทยาลัยมหิดล วิทยาเขตลำปาง</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-right">
            <span className="grid h-9 w-9 place-items-center rounded-full border border-white/50 bg-white/10 text-lg" aria-hidden="true">♙</span>
            <span className="hidden text-xs font-bold tracking-wide sm:block">SECURE ADMIN PORTAL</span>
          </div>
        </div>
      </header>

      <main className="relative mx-auto flex min-h-[calc(100dvh-100px)] w-full max-w-6xl flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-2xl border border-white/80 bg-white/95 shadow-[0_20px_60px_rgba(15,45,90,0.13)] backdrop-blur">
          <div className="px-5 pb-5 pt-7 text-center sm:px-10 sm:pt-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-800 text-3xl text-white shadow-lg shadow-blue-900/20">✓</div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#082f67] sm:text-3xl">Two-Factor Authentication</h1>
            <p className="mt-1 text-lg font-bold text-[#16477f]">การยืนยันตัวตนแบบสองขั้นตอน</p>
            <p className="mt-2 text-sm text-slate-600">Add an extra layer of security to your account.</p>
            <p className="text-sm text-slate-600">เพิ่มความปลอดภัยให้บัญชีผู้ใช้งานอีกหนึ่งขั้น</p>
          </div>

          <div className="mx-auto flex max-w-3xl items-center justify-center px-5 pb-6 sm:px-10">
            {[
              { n: 1, en: "Sign in", th: "เข้าสู่ระบบ" },
              { n: 2, en: mode === "challenge" ? "Verify" : "Set up", th: mode === "challenge" ? "ยืนยันตัวตน" : "ตั้งค่า" },
              { n: 3, en: "Complete", th: "เสร็จสิ้น" },
            ].map((step, index) => (
              <div className="flex min-w-0 flex-1 items-center last:flex-none" key={step.n}>
                <div className={`flex min-w-0 flex-col items-center text-center ${activeStep >= step.n ? "text-[#0b56a5]" : "text-slate-400"}`}>
                  <span className={`grid h-9 w-9 place-items-center rounded-full text-sm font-extrabold ${activeStep >= step.n ? "bg-[#1264c0] text-white shadow-md shadow-blue-900/20" : "bg-slate-200 text-slate-500"}`}>{step.n}</span>
                  <span className="mt-1 text-xs font-bold sm:text-sm">{step.en}</span>
                  <span className="text-[11px] sm:text-xs">{step.th}</span>
                </div>
                {index < 2 && <span className={`mx-2 mb-7 h-[2px] flex-1 sm:mx-5 ${activeStep > step.n ? "bg-[#1264c0]" : "bg-slate-200"}`} />}
              </div>
            ))}
          </div>

          {mode === "loading" && <div className="px-6 py-20 text-center text-sm text-slate-500">กำลังตรวจสอบการยืนยันตัวตน... / Checking authentication status...</div>}

          {mode === "enroll" && (
            <div className="grid gap-5 px-5 pb-6 sm:grid-cols-2 sm:px-8 sm:pb-8">
              <section className="rounded-2xl border border-blue-100 bg-[#fbfdff] p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#082f67] text-sm font-extrabold text-white">1</span>
                  <div>
                    <h2 className="font-extrabold text-[#082f67]">Scan QR Code / สแกน QR Code</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Connect your authenticator app. / เชื่อมต่อแอปยืนยันตัวตนของคุณ</p>
                  </div>
                </div>
                <div className="mx-auto mt-5 flex min-h-[230px] max-w-[270px] items-center justify-center rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                  <img className="h-[220px] w-[220px] object-contain" alt="QR Code สำหรับลงทะเบียน 2FA" src={qrImage} />
                </div>
                <p className="mt-4 text-center text-xs leading-5 text-slate-600">Can't scan? Enter setup key manually.<br />สแกนไม่ได้? กรอกรหัสตั้งค่าด้วยตนเอง</p>
                {secret && (
                  <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <summary className="cursor-pointer text-xs font-bold text-[#16477f]">Show setup key / แสดงรหัสตั้งค่า</summary>
                    <p className="mt-2 break-all font-mono text-xs tracking-wider text-slate-700">{secret}</p>
                  </details>
                )}
              </section>

              <section className="rounded-2xl border border-blue-100 bg-white p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#082f67] text-sm font-extrabold text-white">2</span>
                  <div>
                    <h2 className="font-extrabold text-[#082f67]">Verify your account / ยืนยันบัญชี</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Confirm the authenticator setup / ยืนยันการตั้งค่า</p>
                  </div>
                </div>
                <div className="mt-7 rounded-xl bg-blue-50/70 px-4 py-4 text-center">
                  <div className="text-3xl" aria-hidden="true">📱</div>
                  <p className="mt-2 text-sm font-semibold leading-6 text-[#153b69]">Open Google Authenticator or Microsoft Authenticator, then enter the 6-digit code.</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">เปิดแอป Google Authenticator หรือ Microsoft Authenticator แล้วกรอกรหัส 6 หลัก</p>
                </div>
                <form onSubmit={handleVerify} className="mt-6">
                  <label htmlFor="totp-code" className="block text-center text-sm font-bold text-[#082f67]">6-Digit Verification Code / รหัสยืนยัน 6 หลัก</label>
                  <input id="totp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-center font-mono text-2xl tracking-[0.55em] text-[#082f67] outline-none transition placeholder:text-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" placeholder="000000" />
                  <button type="submit" disabled={busy || code.length !== 6} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0a4389] to-[#0759b4] px-5 py-3.5 text-sm font-extrabold text-white shadow-md shadow-blue-900/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Verifying... / กำลังตรวจสอบ..." : "Verify and continue / ยืนยันและดำเนินการต่อ"} <span aria-hidden="true">›</span></button>
                  <p className="mt-3 text-center text-xs text-slate-500">Your code refreshes every 30 seconds. / รหัสจะเปลี่ยนทุก 30 วินาที</p>
                </form>
              </section>
            </div>
          )}

          {mode === "challenge" && (
            <div className="mx-auto max-w-xl px-5 pb-8 sm:px-10">
              <section className="rounded-2xl border border-blue-100 bg-white p-6 text-center sm:p-8">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-blue-50 text-3xl">📱</div>
                <h2 className="mt-4 text-lg font-extrabold text-[#082f67]">Verify your identity / ยืนยันตัวตน</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">Open your registered authenticator app and enter the current 6-digit code.</p>
                <p className="text-sm leading-6 text-slate-600">เปิดแอป Authenticator ที่ลงทะเบียนไว้ แล้วกรอกรหัส 6 หลักปัจจุบัน</p>
                <form onSubmit={handleVerify} className="mt-6">
                  <label htmlFor="totp-code" className="block text-sm font-bold text-[#082f67]">Verification code / รหัสยืนยัน</label>
                  <input id="totp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-center font-mono text-2xl tracking-[0.55em] text-[#082f67] outline-none transition placeholder:text-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100" placeholder="000000" />
                  <button type="submit" disabled={busy || code.length !== 6} className="mt-4 w-full rounded-xl bg-gradient-to-r from-[#0a4389] to-[#0759b4] px-5 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Verifying... / กำลังตรวจสอบ..." : "Verify and continue / ยืนยันและดำเนินการต่อ"}</button>
                </form>
              </section>
            </div>
          )}

          {mode === "error" && <div className="px-6 py-10 text-center"><p role="alert" className="text-sm font-semibold text-red-600">{error}</p><button type="button" onClick={() => void start()} className="mt-5 rounded-xl bg-[#0a4389] px-6 py-3 text-sm font-bold text-white">Try again / ลองอีกครั้ง</button></div>}
          {error && mode !== "error" && <p role="alert" className="mx-5 mb-6 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs font-semibold text-red-600 sm:mx-8">{error}</p>}

          <div className="mx-5 mb-5 flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 sm:mx-8 sm:mb-7 sm:px-6">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-500 text-xl font-bold text-white">✓</span>
            <div className="min-w-0 border-l border-teal-300 pl-3">
              <p className="text-xs font-extrabold text-[#124c56] sm:text-sm">Your authentication secret is private and should never be shared.</p>
              <p className="text-xs text-teal-900">เก็บรหัสลับของคุณเป็นความลับ และห้ามเปิดเผยแก่ผู้อื่น</p>
            </div>
          </div>
        </section>

        <footer className="mt-6 flex flex-col items-center justify-center gap-2 text-center text-xs text-[#315783] sm:flex-row sm:gap-4 sm:text-sm">
          <span className="font-bold">Mahidol University · Lampang</span>
          <span className="hidden h-4 w-px bg-blue-300 sm:block" />
          <span>Secure access for administrators · ระบบรักษาความปลอดภัยสำหรับผู้ดูแลระบบ</span>
        </footer>
        <div className="mt-4 text-center">
          <RouterLink to="/login" className="text-xs font-semibold text-slate-500 transition hover:text-[#123b63]">← Back to sign in / กลับหน้าเข้าสู่ระบบ</RouterLink>
        </div>
      </main>
    </div>
  );
}
