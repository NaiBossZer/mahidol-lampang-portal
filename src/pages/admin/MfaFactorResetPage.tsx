import { useState } from "react";

type FactorPreview = {
  email: string;
  role: string;
  factorCount: number;
  factors?: Array<{
    friendlyName: string;
    status: string;
    createdAt: string | null;
  }>;
};

export function MfaFactorResetPage() {
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState<FactorPreview | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const inspect = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    setPreview(null);
    try {
      const response = await fetch(
        "/api/admin/mfa-reset?email=" + encodeURIComponent(email.trim()),
        { credentials: "include", cache: "no-store" },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "ตรวจสอบไม่สำเร็จ");
      setPreview(result.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "เกิดข้อผิดพลาด");
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/mfa-reset", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, confirmEmail, reason }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "รีเซ็ตไม่สำเร็จ");
      setMessage(
        "รีเซ็ต Factor สำเร็จ " + result.data.removedCount +
        " รายการ ผู้ใช้เป้าหมายสามารถเข้าสู่ระบบและลงทะเบียน Authenticator ใหม่ได้",
      );
      setPreview(null);
      setConfirmEmail("");
      setReason("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "เกิดข้อผิดพลาด");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <header>
        <p className="text-sm font-bold text-blue-700">SYSTEM SECURITY / ความปลอดภัยระบบ</p>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">รีเซ็ตอุปกรณ์ Authenticator</h1>
        <p className="mt-2 text-sm text-slate-600">
          สำหรับ SUPER_ADMIN ที่เข้าสู่ระบบและยืนยัน MFA ระดับ AAL2 แล้วเท่านั้น
        </p>
      </header>

      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        <p className="font-bold">ข้อควรระวังด้านความปลอดภัย</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>ต้องให้ SUPER_ADMIN อีกบัญชีเป็นผู้ดำเนินการ และไม่สามารถรีเซ็ต Factor ของบัญชีตนเองได้</li>
          <li>ระบบจะลบเฉพาะ TOTP Factor ของบัญชีเป้าหมาย ไม่ลบบัญชี ไม่เปลี่ยนรหัสผ่าน และไม่เปลี่ยนสิทธิ์</li>
          <li>หลังรีเซ็ต ผู้ใช้ต้องเข้าสู่ระบบใหม่และลงทะเบียน Authenticator ด้วย QR Code ใหม่</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label htmlFor="reset-email" className="block text-sm font-bold">
          อีเมลบัญชีผู้ดูแลที่ต้องการรีเซ็ต
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="reset-email"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setPreview(null);
              setMessage("");
            }}
            className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3"
            placeholder="admin@example.com"
            autoComplete="off"
          />
          <button
            type="button"
            onClick={() => void inspect()}
            disabled={busy || !email.trim()}
            className="rounded-xl bg-[#0b4b91] px-5 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? "กำลังตรวจสอบ..." : "ตรวจสอบ Factor"}
          </button>
        </div>

        {preview && (
          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <p className="font-bold">{preview.email} · {preview.role}</p>
            <p className="mt-1 text-sm">พบ TOTP Factor {preview.factorCount} รายการ</p>

            {preview.factors?.length ? (
              <ul className="mt-3 space-y-2">
                {preview.factors.map((factor, index) => (
                  <li key={index} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                    <span className="font-medium">{factor.friendlyName}</span>
                    <span className={factor.status === "verified" ? "rounded-full bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-800" : "rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800"}>
                      {factor.status === "verified" ? "ยืนยันแล้ว" : factor.status === "unverified" ? "ยังไม่ยืนยัน" : factor.status}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            {preview.factorCount > 0 && (
              <div className="mt-4 space-y-3 border-t pt-4">
                <p className="font-bold text-red-700">ยืนยันการลบ Factor ทั้งหมดของบัญชีนี้</p>
                <label htmlFor="confirm-email" className="block text-sm">พิมพ์อีเมลเดิมอีกครั้ง</label>
                <input
                  id="confirm-email"
                  type="email"
                  value={confirmEmail}
                  onChange={(event) => setConfirmEmail(event.target.value)}
                  className="w-full rounded-xl border p-3"
                  autoComplete="off"
                />
                <label htmlFor="reset-reason" className="block text-sm">
                  เหตุผลในการรีเซ็ต (อย่างน้อย 10 ตัวอักษร)
                </label>
                <textarea
                  id="reset-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={3}
                  className="w-full rounded-xl border p-3"
                />
                <button
                  type="button"
                  onClick={() => void reset()}
                  disabled={
                    busy ||
                    confirmEmail.trim().toLowerCase() !== email.trim().toLowerCase() ||
                    reason.trim().length < 10
                  }
                  className="w-full rounded-xl bg-red-700 p-3 font-bold text-white disabled:opacity-40"
                >
                  {busy ? "กำลังดำเนินการ..." : "ยืนยันรีเซ็ต Factor"}
                </button>
              </div>
            )}
          </div>
        )}

        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      </section>
    </div>
  );
}
