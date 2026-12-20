import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

type Factor={id:string;friendlyName:string};
type Status={aal:string;verifiedFactors:Factor[];pendingFactors:Factor[];enrollmentRequired:boolean};
export function MFAVerificationPage(){
 const navigate=useNavigate();const [params]=useSearchParams();
 const target=params.get("redirect");
 const redirect=target?.startsWith("/admin")||target==="/dashboard"||target==="/"?target:"/dashboard";
 const [factorId,setFactorId]=useState("");const [qr,setQr]=useState("");const [secret,setSecret]=useState("");
 const [code,setCode]=useState("");const [error,setError]=useState("");const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);
 useEffect(()=>{let alive=true;(async()=>{
  try{
   const r=await fetch("/api/auth/mfa/status",{credentials:"include",cache:"no-store"});const b=await r.json();
   if(!r.ok)throw new Error(b.error??"กรุณาเข้าสู่ระบบใหม่");
   if(!alive)return;const data=b.data as Status;
   if(data.aal==="aal2"){navigate(redirect,{replace:true});return;}
   if(data.verifiedFactors.length){setFactorId(data.verifiedFactors[0].id);}
   else if(data.pendingFactors.length){throw new Error("บัญชีนี้มี Authenticator ที่รอยืนยันอยู่แล้ว ระบบจะไม่สร้าง Factor ซ้ำ กรุณาติดต่อผู้ดูแลระบบเพื่อดำเนินการตรวจสอบอย่างปลอดภัย");}
   else{
    const er=await fetch("/api/auth/mfa/enroll",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify({friendlyName:"SOCIAL ENGAGEMENT @ MULP"})});
    const eb=await er.json();if(!er.ok)throw new Error(eb.error??"ไม่สามารถสร้าง QR Code ได้");
    if(!alive)return;setFactorId(eb.data.factorId);setQr(eb.data.qrCode);setSecret(eb.data.secret??"");
   }
  }catch(e){if(alive)setError(e instanceof Error?e.message:"เกิดข้อผิดพลาด");}
  finally{if(alive)setLoading(false);}
 })();return()=>{alive=false;};},[navigate,redirect]);
 const submit=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError("");
  try{const r=await fetch("/api/auth/mfa/verify",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",cache:"no-store",body:JSON.stringify({factorId,code})});const b=await r.json();
   if(!r.ok)throw new Error(b.error??"รหัสไม่ถูกต้อง");
   const session=await fetch("/api/auth/me",{credentials:"include",cache:"no-store"});
   if(session.status===403){navigate("/",{replace:true});return;}
   navigate(redirect,{replace:true});
  }catch(e){setError(e instanceof Error?e.message:"ยืนยันตัวตนไม่สำเร็จ");}finally{setBusy(false);}
 };
 return <div className="min-h-dvh bg-surface-warm px-4 py-8 flex items-center justify-center"><main className="w-full max-w-md rounded-2xl border border-panel-line bg-white p-6 shadow-xl">
  <div className="text-center"><img src="/social-engagement-logo.png" alt="" className="mx-auto h-16 w-16 object-contain"/><h1 className="mt-3 text-xl font-black text-brand-navy">{qr?"ตั้งค่า Authenticator":"ยืนยันตัวตนสองขั้นตอน"}</h1><p className="mt-2 text-sm text-muted-ink">ใช้ Google Authenticator หรือ Microsoft Authenticator</p></div>
  {loading?<p className="py-8 text-center text-sm text-muted-ink">กำลังตรวจสอบบัญชี…</p>:<>
   {qr&&<div className="mt-5 text-center"><p className="mb-3 text-sm font-semibold text-ink">สแกน QR Code ด้วยแอป Authenticator</p><div className="mx-auto flex h-52 w-52 items-center justify-center rounded-xl border bg-white p-3"><img src={qr} alt="Authenticator QR Code" className="max-h-full max-w-full"/></div>{secret&&<details className="mt-3 text-left text-xs"><summary className="cursor-pointer font-semibold text-brand-blue">ไม่สามารถสแกน QR Code ได้?</summary><p className="mt-2 break-all rounded-lg bg-slate-50 p-3 font-mono">{secret}</p></details>}<p className="mt-3 text-xs text-muted-ink">Scan the QR Code using your authenticator app, then enter the 6-digit code.</p></div>}
   {!qr&&factorId&&<p className="mt-5 text-center text-sm text-ink">เปิดแอป Authenticator แล้วกรอกรหัส 6 หลักสำหรับบัญชีนี้</p>}
   {error&&<p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
   {factorId&&<form onSubmit={submit} className="mt-5 space-y-3"><label htmlFor="totp-code" className="block text-sm font-semibold text-ink">รหัสยืนยัน 6 หลัก</label><input id="totp-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} className="w-full rounded-xl border border-input px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-brand-blue" placeholder="000000"/><button disabled={busy||code.length!==6} className="w-full rounded-xl bg-brand-navy py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"กำลังตรวจสอบ…":qr?"ยืนยันและเปิดใช้งาน":"ยืนยันรหัสและเข้าสู่ระบบ"}</button></form>}
  </>}
  <button onClick={async()=>{await fetch("/api/auth/logout",{method:"POST",credentials:"include"});navigate("/login",{replace:true});}} className="mt-4 w-full py-2 text-sm font-semibold text-muted-ink">ออกจากระบบ</button>
 </main></div>;
}
