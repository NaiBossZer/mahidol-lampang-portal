import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
export function RegisterPage(){
 const navigate=useNavigate();const [step,setStep]=useState<"signup"|"verify">("signup");
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [token,setToken]=useState("");
 const [error,setError]=useState("");const [notice,setNotice]=useState("");const [loading,setLoading]=useState(false);const [resending,setResending]=useState(false);
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setLoading(true);setError("");setNotice("");
  try{
   const endpoint=step==="signup"?"/api/auth/signup":"/api/auth/verify-email";
   const payload=step==="signup"?{email,password}:{email,token};
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",cache:"no-store",body:JSON.stringify(payload)});
   const b=await r.json();if(!r.ok)throw new Error(b.error??"ดำเนินการไม่สำเร็จ");
   if(step==="signup"){setStep("verify");return;}
   navigate("/mfa?redirect=%2F",{replace:true});
  }catch(e){setError(e instanceof Error?e.message:"เกิดข้อผิดพลาด");}finally{setLoading(false);}
 };
 const resend=async()=>{setResending(true);setError("");setNotice("");try{const r=await fetch("/api/auth/resend-email-otp",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",cache:"no-store",body:JSON.stringify({email})});const b=await r.json();if(!r.ok)throw new Error(b.error??"ส่งรหัสใหม่ไม่สำเร็จ");setToken("");setNotice("ส่งอีเมลยืนยันฉบับใหม่แล้ว ให้ใช้รหัสล่าสุดเท่านั้น และอย่ากดลิงก์ยืนยันในอีเมล");}catch(e){setError(e instanceof Error?e.message:"เกิดข้อผิดพลาด");}finally{setResending(false);}};
 return <div className="min-h-dvh bg-surface-warm px-4 py-8 flex items-center justify-center"><main className="w-full max-w-md rounded-2xl border border-panel-line bg-white p-6 shadow-xl">
  <div className="text-center"><img src="/social-engagement-logo.png" alt="" className="mx-auto h-16 w-16 object-contain"/><h1 className="mt-3 text-xl font-black text-brand-navy">สมัครบัญชีผู้ใช้</h1><p className="mt-2 text-sm text-muted-ink">{step==="signup"?"ลงทะเบียนด้วยอีเมลและรหัสผ่าน":"กรอกรหัส OTP 6 หลักที่ส่งไปยังอีเมล"}</p></div>
  <form onSubmit={submit} className="mt-6 space-y-4">
   <div><label htmlFor="register-email" className="mb-1 block text-sm font-semibold">อีเมล</label><input id="register-email" type="email" required value={email} disabled={step==="verify"} onChange={e=>setEmail(e.target.value)} autoComplete="email" className="w-full rounded-xl border border-input px-4 py-3 text-sm disabled:bg-slate-50"/></div>
   {step==="signup"?<div><label htmlFor="register-password" className="mb-1 block text-sm font-semibold">รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)</label><input id="register-password" type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" className="w-full rounded-xl border border-input px-4 py-3 text-sm"/></div>:<div><label htmlFor="register-otp" className="mb-1 block text-sm font-semibold">รหัส OTP</label><input id="register-otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={token} onChange={e=>setToken(e.target.value.replace(/\D/g,"").slice(0,6))} className="w-full rounded-xl border border-input px-4 py-3 text-center text-2xl tracking-[0.5em]" placeholder="000000"/></div>}
   {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
   <button disabled={loading} className="w-full rounded-xl bg-brand-navy py-3 text-sm font-bold text-white disabled:opacity-50">{loading?"กำลังดำเนินการ…":step==="signup"?"ส่งรหัส OTP":"ยืนยันอีเมล"}</button>
  </form>
  {step==="verify"&&<button type="button" onClick={resend} disabled={resending||loading} className="mt-3 w-full rounded-xl border border-brand-blue px-4 py-2.5 text-sm font-semibold text-brand-blue disabled:opacity-50">{resending?"กำลังส่ง…":"ส่งรหัส OTP อีกครั้ง"}</button>}
  <div className="mt-5 text-center text-sm text-muted-ink"><Link to="/login" className="font-semibold text-brand-blue">มีบัญชีแล้ว? เข้าสู่ระบบ</Link></div>
 </main></div>;
}
