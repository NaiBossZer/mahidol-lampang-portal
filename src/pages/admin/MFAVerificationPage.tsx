import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

type Factor = { id: string; friendlyName: string };
type Status = {
  aal: string;
  verifiedFactors: Factor[];
  pendingFactors: Factor[];
  enrollmentRequired: boolean;
};

function normalizeQrSource(value: string): string {
  const source = value.trim();
  if (/^<svg[\s>]/i.test(source)) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  }
  if (/^data:image\/svg\+xml/i.test(source)) {
    const comma = source.indexOf(",");
    if (comma < 0) return source;
    const metadata = source.slice(0, comma);
    const payload = source.slice(comma + 1);
    if (/;base64/i.test(metadata) || /%3Csvg/i.test(payload)) return source;
    return `${metadata},${encodeURIComponent(payload)}`;
  }
  // Keep PNG/base64 and already-valid image data URLs unchanged.
  return source;
}

export function MFAVerificationPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const target = params.get("redirect");
  const redirect =
    target?.startsWith("/admin") || target === "/dashboard" || target === "/"
      ? target
      : "/dashboard";

  const [factorId, setFactorId] = useState("");
  const [qr, setQr] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const startEnrollment = useCallback(async () => {
    setBusy(true);
    setError("");
    setFactorId("");
    setQr("");
    setSecret("");
    setCode("");
    try {
      const response = await fetch("/api/auth/mfa/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({ friendlyName: "SOCIAL ENGAGEMENT @ MULP" }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "ไม่สามารถสร้าง QR Code ได้");
      setFactorId(body.data.factorId);
      setQr(normalizeQrSource(body.data.qrCode));
      setSecret(body.data.secret ?? "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ไม่สามารถเริ่มตั้งค่า Authenticator ได้");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch("/api/auth/mfa/status", {
          credentials: "include",
          cache: "no-store",
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "กรุณาเข้าสู่ระบบใหม่");
        if (!alive) return;
        const data = body.data as Status;
        if (data.aal === "aal2") {
          navigate(redirect, { replace: true });
          return;
        }
        if (data.verifiedFactors.length) {
          setFactorId(data.verifiedFactors[0].id);
        } else {
          // The enroll endpoint safely clears only unverified TOTP factors
          // belonging to this signed-in user before creating a fresh QR.
          await startEnrollment();
        }
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : "เกิดข้อผิดพลาด");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [navigate, redirect, startEnrollment]);

  const copySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("คัดลอกอัตโนมัติไม่ได้ กรุณาเลือกและคัดลอก Secret Key ด้วยตนเอง");
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({ factorId, code }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "รหัสไม่ถูกต้อง");

      const session = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });
      if (session.status === 403) {
        navigate("/", { replace: true });
        return;
      }
      if (!session.ok) throw new Error("ยืนยัน MFA แล้ว แต่ยังตรวจสอบสิทธิ์ผู้ใช้ไม่สำเร็จ กรุณาเข้าสู่ระบบใหม่");
      navigate(redirect, { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ยืนยันตัวตนไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-4 py-8">
      <main className="w-full max-w-md rounded-2xl border border-panel-line bg-white p-6 shadow-xl">
        <div className="text-center">
          <img src="/social-engagement-logo.png" alt="" className="mx-auto h-16 w-16 object-contain" />
          <h1 className="mt-3 text-xl font-black text-brand-navy">
            {qr ? "ตั้งค่า Authenticator" : "ยืนยันตัวตนสองขั้นตอน"}
          </h1>
          <p className="mt-2 text-sm text-muted-ink">
            ใช้ Google Authenticator หรือ Microsoft Authenticator
          </p>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-muted-ink">กำลังตรวจสอบบัญชี…</p>
        ) : (
          <>
            {qr && (
              <div className="mt-5 text-center">
                <p className="mb-3 text-sm font-semibold text-ink">สแกน QR Code ด้วยแอป Authenticator</p>
                <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-xl border bg-white p-3">
                  <img src={qr} alt="Authenticator QR Code" className="max-h-full max-w-full" />
                </div>
                {secret && (
                  <details className="mt-3 text-left text-xs">
                    <summary className="cursor-pointer font-semibold text-brand-blue">
                      ไม่สามารถสแกน QR Code ได้?
                    </summary>
                    <p className="mt-2 text-muted-ink">คัดลอก Secret Key นี้ไปเพิ่มบัญชีด้วยตนเอง</p>
                    <div className="mt-2 flex gap-2">
                      <input
                        aria-label="Authenticator Secret Key"
                        readOnly
                        value={secret}
                        onFocus={(event) => event.currentTarget.select()}
                        className="min-w-0 flex-1 rounded-lg border bg-slate-50 p-3 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={copySecret}
                        className="shrink-0 rounded-lg bg-brand-navy px-3 py-2 text-xs font-bold text-white"
                      >
                        {copied ? "คัดลอกแล้ว" : "คัดลอก"}
                      </button>
                    </div>
                  </details>
                )}
                <p className="mt-3 text-xs text-muted-ink">
                  Scan the QR Code using your authenticator app, then enter the 6-digit code.
                </p>
              </div>
            )}

            {!qr && factorId && (
              <p className="mt-5 text-center text-sm text-ink">
                เปิดแอป Authenticator แล้วกรอกรหัส 6 หลักสำหรับบัญชีนี้
              </p>
            )}

            {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            {!factorId && !qr && (
              <button
                type="button"
                onClick={startEnrollment}
                disabled={busy}
                className="mt-5 w-full rounded-xl bg-brand-navy py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                {busy ? "กำลังเริ่มตั้งค่า…" : "เริ่มตั้งค่าใหม่"}
              </button>
            )}

            {factorId && (
              <form onSubmit={submit} className="mt-5 space-y-3">
                <label htmlFor="totp-code" className="block text-sm font-semibold text-ink">
                  รหัสยืนยัน 6 หลัก
                </label>
                <input
                  id="totp-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="w-full rounded-xl border border-input px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-brand-blue"
                  placeholder="000000"
                />
                <button
                  disabled={busy || code.length !== 6}
                  className="w-full rounded-xl bg-brand-navy py-3 text-sm font-bold text-white disabled:opacity-50"
                >
                  {busy ? "กำลังตรวจสอบ…" : qr ? "ยืนยันและเปิดใช้งาน" : "ยืนยันรหัสและเข้าสู่ระบบ"}
                </button>
              </form>
            )}
          </>
        )}

        <button
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
            navigate("/login", { replace: true });
          }}
          className="mt-4 w-full py-2 text-sm font-semibold text-muted-ink"
        >
          ออกจากระบบ
        </button>
      </main>
    </div>
  );
}
