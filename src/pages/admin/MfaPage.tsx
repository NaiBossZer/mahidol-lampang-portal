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

  return (
    <div className="min-h-dvh bg-surface-warm px-4 py-8 font-sans">
      <main className="mx-auto flex min-h-[80dvh] w-full max-w-[480px] flex-col justify-center">
        <header className="text-center">
          <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="mx-auto h-16 w-16 object-contain" />
          <h1 className="mt-3 text-xl font-black text-brand-navy">ยืนยันตัวตนสองชั้น</h1>
          <p className="mt-1 text-sm text-muted-ink">ระบบความปลอดภัยสำหรับผู้ดูแลระบบ</p>
        </header>

        <section className="mt-6 rounded-2xl border border-panel-line bg-white p-5 shadow-[0_10px_30px_rgba(18,59,99,0.08)] sm:p-7">
          {mode === "loading" && <p className="py-8 text-center text-sm text-muted-ink">กำลังตรวจสอบการยืนยันตัวตน...</p>}
          {mode === "enroll" && (
            <div className="space-y-4 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-2xl">🔐</div>
              <h2 className="text-lg font-bold text-brand-navy">ตั้งค่า Authenticator</h2>
              <p className="text-sm leading-6 text-muted-ink">เปิด Google Authenticator หรือ Microsoft Authenticator แล้วสแกน QR Code นี้</p>
              <div className="mx-auto flex min-h-48 max-w-64 items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
                <img className="h-52 w-52 object-contain" alt="QR Code สำหรับลงทะเบียน 2FA" src={qrCode.startsWith("data:") ? qrCode : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrCode)}`} />
              </div>
              {secret && <details className="rounded-lg bg-slate-50 p-3 text-left"><summary className="cursor-pointer text-xs font-semibold text-brand-navy">ไม่สามารถสแกน QR Code ได้?</summary><p className="mt-2 break-all font-mono text-xs text-slate-700">{secret}</p></details>}
              <p className="text-xs leading-5 text-muted-ink">เมื่อเพิ่มบัญชีในแอปแล้ว ให้กรอกรหัส 6 หลักที่แสดงบนโทรศัพท์</p>
            </div>
          )}
          {mode === "challenge" && (
            <div className="space-y-3 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-2xl">🛡️</div>
              <h2 className="text-lg font-bold text-brand-navy">ยืนยันด้วย Authenticator</h2>
              <p className="text-sm leading-6 text-muted-ink">กรอกรหัส 6 หลักจากแอป Authenticator เพื่อเข้าสู่ระบบผู้ดูแล</p>
            </div>
          )}
          {(mode === "enroll" || mode === "challenge") && (
            <form onSubmit={handleVerify} className="mt-5 space-y-3">
              <label htmlFor="totp-code" className="block text-left text-sm font-semibold text-ink">รหัสยืนยัน 6 หลัก</label>
              <input id="totp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} className="w-full rounded-xl border border-input px-4 py-3 text-center font-mono text-2xl tracking-[0.5em] text-brand-navy outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15" placeholder="000000" />
              <button type="submit" disabled={busy || code.length !== 6} className="w-full rounded-xl bg-brand-navy py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? "กำลังตรวจสอบ..." : mode === "enroll" ? "ยืนยันและเปิดใช้งาน 2FA" : "ยืนยันรหัสและเข้าสู่ระบบ"}</button>
            </form>
          )}
          {mode === "error" && <div className="space-y-3 text-center"><p className="text-sm font-semibold text-red-600">{error}</p><button type="button" onClick={() => void start()} className="w-full rounded-xl bg-brand-navy py-3 text-sm font-bold text-white">ลองอีกครั้ง</button></div>}
          {error && mode !== "error" && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{error}</p>}
          <div className="mt-5 border-t border-surface-subtle pt-4 text-center"><RouterLink to="/login" className="text-sm font-semibold text-muted-ink hover:text-brand-blue">ออกจากขั้นตอนนี้ / กลับหน้าเข้าสู่ระบบ</RouterLink></div>
        </section>
      </main>
    </div>
  );
}
