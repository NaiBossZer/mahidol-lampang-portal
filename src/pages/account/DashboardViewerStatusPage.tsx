import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

type ViewerStatus = { authenticated?: boolean; status?: string; dashboardAccess?: boolean; profile?: {fullName?:string;organization?:string}; reviewNote?:string|null };
const statusText: Record<string,{title:string;body:string;className:string}> = {
  pending_verification:{title:"รอยืนยันอีเมล",body:"กรุณาเปิดอีเมลและกดลิงก์ยืนยันก่อนส่งคำขอให้ Admin พิจารณา",className:"border-amber-200 bg-amber-50 text-amber-900"},
  pending_approval:{title:"รอ Admin อนุมัติ",body:"ยืนยันอีเมลแล้ว ขณะนี้คำขอของคุณอยู่ระหว่างการตรวจสอบ",className:"border-amber-200 bg-amber-50 text-amber-900"},
  rejected:{title:"ไม่อนุมัติคำขอ",body:"Admin ยังไม่อนุมัติสิทธิ์ Dashboard Viewer",className:"border-red-200 bg-red-50 text-red-900"},
  suspended:{title:"บัญชีถูกระงับ",body:"บัญชีนี้ถูกระงับการเข้าถึง Dashboard กรุณาติดต่อผู้ดูแลระบบ",className:"border-red-200 bg-red-50 text-red-900"},
  revoked:{title:"สิทธิ์ถูกเพิกถอน",body:"สิทธิ์ Dashboard Viewer ถูกยกเลิกแล้ว กรุณาติดต่อผู้ดูแลระบบ",className:"border-red-200 bg-red-50 text-red-900"},
  not_requested:{title:"ไม่พบคำขอ Viewer",body:"บัญชีนี้ยังไม่มีคำขอเข้าถึง Dashboard Viewer",className:"border-slate-200 bg-slate-50 text-slate-800"}
};
export function DashboardViewerStatusPage() {
  const [status,setStatus]=useState<ViewerStatus|null>(null); const [error,setError]=useState(""); const navigate=useNavigate();
  useEffect(()=>{fetch("/api/viewer/me",{credentials:"include",cache:"no-store"}).then(async r=>{const raw=await r.text();let b:any={};try{b=raw?JSON.parse(raw):{};}catch{throw new Error(`API /api/viewer/me ตอบกลับไม่ใช่ JSON (HTTP ${r.status}) กรุณาตรวจสอบ Cloudflare Pages Functions deployment`);}if(r.status===401) throw new Error("กรุณาเข้าสู่ระบบก่อน");if(!r.ok) throw new Error(b.error??`ตรวจสอบสถานะ Viewer ไม่สำเร็จ (HTTP ${r.status})`);if (b.data?.dashboardAccess) { navigate("/viewer/dashboard",{replace:true}); return; }setStatus(b.data??{status:"not_requested"});}).catch(e=>setError(e instanceof Error?e.message:"ไม่สามารถตรวจสอบสถานะ Viewer ได้"));},[navigate]);
  const view=statusText[status?.status??"not_requested"]??statusText.not_requested;
  async function logout(){await fetch("/api/auth/logout",{method:"POST",credentials:"include"});navigate("/account/login",{replace:true});}
  return <div className="flex min-h-dvh items-center justify-center bg-surface-warm px-4 py-8"><main className="w-full max-w-lg rounded-2xl border border-panel-line bg-white p-7 shadow-xl"><img src="/social-engagement-logo.png" alt="" className="mx-auto h-14 w-14 object-contain"/><h1 className="mt-4 text-center text-2xl font-black text-brand-navy">สถานะคำขอ Dashboard Viewer</h1>{error?<p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>:!status?<p className="mt-5 text-center text-sm text-muted-ink">กำลังตรวจสอบสถานะ…</p>:<section className={`mt-6 rounded-xl border p-5 ${view.className}`}><h2 className="text-lg font-bold">{view.title}</h2><p className="mt-2 text-sm leading-6">{view.body}</p>{status.reviewNote&&<p className="mt-3 rounded-lg bg-white/70 p-3 text-sm">หมายเหตุจาก Admin: {status.reviewNote}</p>}</section>}<div className="mt-6 flex flex-col gap-2"><Link to="/account/login" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white">กลับหน้าเข้าสู่ระบบ</Link><button onClick={logout} className="min-h-10 text-sm font-semibold text-muted-ink">ออกจากระบบ</button></div></main></div>;
}
