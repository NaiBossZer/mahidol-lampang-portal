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

  return (
    <div className="min-h-dvh bg-[#f4f6f9] px-4 py-8 font-sans text-slate-800 sm:px-6">
      <main className="mx-auto flex min-h-[84dvh] w-full max-w-[880px] flex-col justify-center">
        <header className="mb-7 text-center">
          <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="mx-auto h-[68px] w-[68px] object-contain" />
          <p className="mt-3 text-xs font-bold tracking-[0.16em] text-[#64748b]">MAHIDOL UNIVERSITY · LAMPANG</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#123b63]">ยืนยันตัวตนสองชั้น</h1>
          <p className="mt-2 text-sm text-slate-500">เพิ่มความปลอดภัยให้บัญชีผู้ดูแลระบบของคุณ</p>
        </header>

        <div className="mb-5 flex items-center justify-center gap-2 text-xs font-semibold sm:gap-4">
          <span className="flex items-center gap-2 text-[#123b63]"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#123b63] text-white">1</span> เข้าสู่ระบบ</span>
          <span className="h-px w-8 bg-slate-300 sm:w-16" />
          <span className={`flex items-center gap-2 ${mode === "challenge" || mode === "enroll" ? "text-[#123b63]" : "text-slate-400"}`}><span className={`grid h-7 w-7 place-items-center rounded-full ${mode === "challenge" || mode === "enroll" ? "bg-[#123b63] text-white" : "bg-slate-200 text-slate-500"}`}>2</span> ยืนยัน 2FA</span>
          <span className="h-px w-8 bg-slate-300 sm:w-16" />
          <span className="flex items-center gap-2 text-slate-400"><span className="grid h-7 w-7 place-items-center rounded-full bg-slate-200">3</span> เสร็จสิ้น</span>
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_18px_50px_rgba(15,41,68,0.08)]">
          <div className="border-b border-slate-100 px-6 py-5 sm:px-8">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eaf1f8] text-xl text-[#123b63]">🔐</span>
              <div>
                <h2 className="text-lg font-bold text-[#123b63]">{mode === "challenge" ? "ยืนยันรหัสจากแอป Authenticator" : "ตั้งค่าแอป Authenticator"}</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">{mode === "challenge" ? "เปิดแอป Authenticator บนอุปกรณ์ของคุณ แล้วกรอกรหัสที่แสดงอยู่" : "เชื่อมต่อแอป Authenticator กับบัญชีผู้ดูแลระบบ ใช้เวลาเพียงครู่เดียว"}</p>
              </div>
            </div>
          </div>

          {mode === "loading" && <p className="px-6 py-16 text-center text-sm text-slate-500">กำลังตรวจสอบการยืนยันตัวตน...</p>}

          {mode === "enroll" && (
            <div className="grid gap-7 p-6 sm:grid-cols-[minmax(230px,0.9fr)_1.1fr] sm:gap-9 sm:p-8">
              <div className="flex flex-col items-center">
                <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                  <img className="h-[220px] w-[220px] object-contain" alt="QR Code สำหรับลงทะเบียน 2FA" src={qrImage} />
                </div>
                <p className="mt-3 text-xs font-medium text-slate-500">สแกน QR Code ด้วยแอป Authenticator</p>
                {secret && (
                  <details className="mt-4 w-full rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[#123b63]">สแกนไม่ได้? ตั้งค่าด้วยรหัสแทน</summary>
                    <p className="mt-2 break-all font-mono text-xs text-slate-700">{secret}</p>
                  </details>
                )}
              </div>
              <div className="flex flex-col">
                <h3 className="text-sm font-bold text-slate-800">วิธีตั้งค่า</h3>
                <ol className="mt-4 space-y-4">
                  <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#eaf1f8] text-xs font-bold text-[#123b63]">1</span><p className="text-sm leading-6 text-slate-600">ติดตั้ง <strong className="text-slate-800">Google Authenticator</strong> หรือ <strong className="text-slate-800">Microsoft Authenticator</strong> บนโทรศัพท์</p></li>
                  <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#eaf1f8] text-xs font-bold text-[#123b63]">2</span><p className="text-sm leading-6 text-slate-600">เปิดแอป เลือกเพิ่มบัญชี แล้วสแกน QR Code ที่อยู่ด้านซ้าย</p></li>
                  <li className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#eaf1f8] text-xs font-bold text-[#123b63]">3</span><p className="text-sm leading-6 text-slate-600">แอปจะแสดงรหัสยืนยัน 6 หลัก ซึ่งเปลี่ยนใหม่โดยอัตโนมัติทุกช่วงเวลา</p></li>
                </ol>
                <div className="mt-5 rounded-lg bg-[#f5f8fc] px-4 py-3 text-xs leading-5 text-slate-600"><strong className="text-[#123b63]">ข้อควรทราบ:</strong> อย่าปิดหน้านี้จนกว่าจะกรอกรหัสและยืนยันการตั้งค่าสำเร็จ</div>
              </div>
            </div>
          )}

          {mode === "challenge" && (
            <div className="mx-auto max-w-lg px-6 py-8 text-center sm:px-10">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#eaf1f8] text-3xl">📱</div>
              <p className="mt-4 text-sm leading-6 text-slate-600">รหัสนี้สร้างจากแอป Authenticator ที่คุณลงทะเบียนไว้ ไม่ต้องสแกน QR Code ซ้ำ</p>
            </div>
          )}

          {(mode === "enroll" || mode === "challenge") && (
            <form onSubmit={handleVerify} className="border-t border-slate-100 bg-[#fafbfd] px-6 py-6 sm:px-8">
              <div className="mx-auto max-w-md">
                <label htmlFor="totp-code" className="block text-center text-sm font-bold text-[#123b63]">กรอกรหัสยืนยัน 6 หลัก</label>
                <input id="totp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-center font-mono text-2xl tracking-[0.55em] text-[#123b63] outline-none transition focus:border-[#2c6da4] focus:ring-4 focus:ring-[#2c6da4]/10" placeholder="000000" />
                <button type="submit" disabled={busy || code.length !== 6} className="mt-4 w-full rounded-xl bg-[#123b63] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#194d7c] disabled:cursor-not-allowed disabled:opacity-50">{busy ? "กำลังตรวจสอบ..." : mode === "enroll" ? "ยืนยันและเปิดใช้งาน 2FA" : "ยืนยันรหัสและเข้าสู่ระบบ"}</button>
              </div>
            </form>
          )}

          {mode === "error" && <div className="p-8 text-center"><p className="text-sm font-semibold text-red-600">{error}</p><button type="button" onClick={() => void start()} className="mt-4 rounded-xl bg-[#123b63] px-6 py-3 text-sm font-bold text-white">ลองอีกครั้ง</button></div>}
          {error && mode !== "error" && <p role="alert" className="mx-6 mb-5 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-xs font-semibold text-red-600 sm:mx-8">{error}</p>}
        </section>

        <footer className="mt-5 text-center">
          <RouterLink to="/login" className="text-sm font-semibold text-slate-500 transition hover:text-[#123b63]">← กลับหน้าเข้าสู่ระบบ</RouterLink>
          <p className="mt-3 text-[11px] text-slate-400">ระบบรักษาความปลอดภัยสำหรับผู้ดูแลระบบ · Mahidol University</p>
        </footer>
      </main>
    </div>
  );
}
