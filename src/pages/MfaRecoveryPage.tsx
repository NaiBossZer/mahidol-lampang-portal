import { useState } from "react";

export default function MfaRecoveryPage() {
  const [recoveryKey, setRecoveryKey] = useState("");
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [reason, setReason] = useState("");
  const [acknowledge, setAcknowledge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/auth/mfa-recovery", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          "X-MFA-Recovery-Key": recoveryKey,
        },
        body: JSON.stringify({ email, confirmEmail, reason, acknowledge }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "กู้คืน MFA ไม่สำเร็จ");
      setSuccess(
        "รีเซ็ต TOTP Factor สำเร็จ " + result.data.removedCount +
        " รายการ กรุณากลับไปหน้าเข้าสู่ระบบ แล้วลงทะเบียน Authenticator ใหม่ด้วย QR Code"
      );
      setRecoveryKey("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "เกิดข้อผิดพลาด");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f3f6fa] px-4 py-10">
      <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-9">
        <div className="mb-6 text-center">
          <p className="text-xs font-bold tracking-[.18em] text-[#0b4b91]">MAHIDOL LAMPANG · ACCOUNT RECOVERY</p>
          <h1 className="mt-3 text-2xl font-extrabold text-slate-900">กู้คืนการยืนยันตัวตน MFA</h1>
          <p className="mt-2 text-sm text-slate-600">ช่องทางฉุกเฉินสำหรับเจ้าของระบบ เมื่อผู้ดูแลไม่สามารถใช้ Authenticator เดิมได้</p>
        </div>

        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
          <p className="font-bold">คำเตือนด้านความปลอดภัย</p>
          <p className="mt-1">หน้านี้ลบเฉพาะ TOTP Factor ของบัญชีผู้ดูแลที่ระบุเท่านั้น ต้องใช้ Recovery Key ที่เจ้าของระบบตั้งไว้ใน Cloudflare Pages Secrets ห้ามส่ง Recovery Key ให้ผู้อื่นหรือบันทึกไว้ในแหล่งสาธารณะ</p>
        </div>

        <div className="space-y-4">
          <label className="block text-sm font-semibold text-slate-800">
            Recovery Key
            <input
              type="password"
              value={recoveryKey}
              onChange={(event) => setRecoveryKey(event.target.value)}
              autoComplete="off"
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
              placeholder="กรอก Recovery Key จาก Cloudflare Secret"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            อีเมลบัญชีผู้ดูแลที่ต้องการกู้คืน
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="off"
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
              placeholder="admin@example.com"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            ยืนยันอีเมลอีกครั้ง
            <input
              type="email"
              value={confirmEmail}
              onChange={(event) => setConfirmEmail(event.target.value)}
              autoComplete="off"
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4"
              placeholder="กรอกอีเมลเดิมอีกครั้ง"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            เหตุผลในการกู้คืน
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              className="mt-2 w-full rounded-xl border border-slate-300 p-4"
              placeholder="เช่น สูญเสียอุปกรณ์ Authenticator และไม่สามารถใช้รหัส MFA เดิมได้"
            />
          </label>
          <label className="flex items-start gap-3 text-sm leading-6 text-slate-700">
            <input
              type="checkbox"
              checked={acknowledge}
              onChange={(event) => setAcknowledge(event.target.checked)}
              className="mt-1 size-4"
            />
            <span>ฉันเป็นเจ้าของระบบหรือผู้ได้รับมอบหมาย และยืนยันให้ลบเฉพาะ TOTP Factor ของบัญชีอีเมลข้างต้น เพื่อให้ลงทะเบียน Authenticator ใหม่</span>
          </label>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={
              busy || recoveryKey.length < 32 ||
              !email.trim() || confirmEmail.trim().toLowerCase() !== email.trim().toLowerCase() ||
              reason.trim().length < 10 || !acknowledge
            }
            className="min-h-12 w-full rounded-xl bg-[#0b4b91] px-5 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "กำลังดำเนินการ..." : "ยืนยันกู้คืน MFA"}
          </button>
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {success && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">{success}</p>}
        <p className="mt-6 text-center text-xs text-slate-500">ระบบจะไม่เปลี่ยนรหัสผ่านหรือสิทธิ์ของบัญชี และจะไม่ลบบัญชีผู้ใช้</p>
      </section>
    </main>
  );
}
