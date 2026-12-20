import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

export function ConfirmEmailPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "success" | "error">("checking");
  const [message, setMessage] = useState("กำลังตรวจสอบลิงก์ยืนยันอีเมล…");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = params.get("access_token");
    const type = params.get("type");
    const providerError = params.get("error_description");
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    async function verify() {
      if (providerError) throw new Error(providerError.replace(/\+/g, " "));
      if (!accessToken || type !== "signup") {
        throw new Error("ลิงก์ยืนยันไม่ถูกต้องหรือหมดอายุ กรุณาเปิดลิงก์ล่าสุดจากอีเมล");
      }
      const response = await fetch("/api/auth/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ accessToken }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "ยืนยันอีเมลไม่สำเร็จ");
      if (active) {
        setState("success");
        setMessage("ยืนยันอีเมลสำเร็จแล้ว คุณสามารถเข้าสู่ระบบด้วยอีเมลและรหัสผ่านได้");
      }
    }

    verify().catch((cause) => {
      if (!active) return;
      setState("error");
      setMessage(cause instanceof Error ? cause.message : "ไม่สามารถยืนยันอีเมลได้");
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-4 py-8">
      <main className="w-full max-w-md rounded-2xl border border-panel-line bg-white p-7 text-center shadow-xl">
        <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="mx-auto h-16 w-16 object-contain" />
        <div className={`mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full text-2xl ${state === "success" ? "bg-emerald-100 text-emerald-700" : state === "error" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500"}`} aria-hidden="true">
          {state === "success" ? "✓" : state === "error" ? "!" : "…"}
        </div>
        <h1 className="mt-4 text-xl font-black text-brand-navy">{state === "success" ? "ยืนยันอีเมลเรียบร้อย" : state === "error" ? "ยืนยันอีเมลไม่สำเร็จ" : "กำลังยืนยันอีเมล"}</h1>
        <p role="status" className="mt-3 text-sm leading-6 text-muted-ink">{message}</p>
        {state !== "checking" && (
          <Link to="/account/login" className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white">
            {state === "success" ? "เข้าสู่ระบบ" : "กลับไปหน้าเข้าสู่ระบบ"}
          </Link>
        )}
      </main>
    </div>
  );
}
