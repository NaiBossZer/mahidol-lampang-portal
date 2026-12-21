import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

export function DashboardViewerLoginPage() {
  const navigate = useNavigate();
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [loading,setLoading]=useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",cache:"no-store",body:JSON.stringify({email,password})});
      const body=await response.json().catch(()=>({})) as {error?:string};
      if(!response.ok) throw new Error(body.error ?? "เข้าสู่ระบบไม่สำเร็จ");
      const check=await fetch("/api/viewer/me",{credentials:"include",cache:"no-store"});
      const status=await check.json().catch(()=>({})) as {data?:{status?:string;dashboardAccess?:boolean};error?:string};
      if(check.status===403 && /Admin/.test(status.error ?? "")) throw new Error(status.error!);
      if(check.status===401) throw new Error(status.error ?? "กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ");
      if(status.data?.dashboardAccess) navigate("/viewer/dashboard",{replace:true});
      else navigate("/viewer/status",{replace:true});
    } catch(cause) { await fetch("/api/auth/logout",{method:"POST",credentials:"include"}).catch(()=>{}); setError(cause instanceof Error?cause.message:"ไม่สามารถเข้าสู่ระบบได้"); }
    finally {setLoading(false);}
  }
  return <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-4 py-8"><main className="w-full max-w-md rounded-2xl border border-panel-line bg-white p-7 shadow-xl">
    <header className="text-center"><img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="mx-auto h-16 w-16 object-contain"/><h1 className="mt-4 text-2xl font-black text-brand-navy">เข้าสู่ระบบ Dashboard</h1><p className="mt-2 text-sm text-muted-ink">สำหรับบัญชี Dashboard Viewer ที่ได้รับอนุมัติ</p></header>
    <form onSubmit={submit} className="mt-6 space-y-4"><div><label htmlFor="viewer-login-email" className="mb-1 block text-sm font-semibold">อีเมล</label><input id="viewer-login-email" type="email" required autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm"/></div><div><label htmlFor="viewer-login-password" className="mb-1 block text-sm font-semibold">รหัสผ่าน</label><input id="viewer-login-password" type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="w-full rounded-xl border border-input px-4 py-3 text-sm"/></div>{error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button disabled={loading} className="w-full rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white disabled:opacity-60">{loading?"กำลังตรวจสอบ…":"เข้าสู่ระบบ"}</button></form>
    <p className="mt-5 text-center text-sm text-muted-ink">ยังไม่มีบัญชี? <Link to="/viewer/register" className="font-bold text-brand-blue">สมัคร Dashboard Viewer</Link></p><p className="mt-2 text-center text-xs text-muted-ink">บัญชี Viewer ใช้รหัสผ่านปกติ ไม่ต้องใช้ 2FA</p><Link to="/" className="mt-4 flex min-h-10 items-center justify-center text-sm text-muted-ink">← กลับหน้าหลัก</Link>
  </main></div>;
}
