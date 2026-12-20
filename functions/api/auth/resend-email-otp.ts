import { json, supabaseConfig } from "./_shared";
type Ctx={request:Request;env:Record<string,unknown>};
export async function onRequestPost({request,env}:Ctx){
 const {url,key,configured}=supabaseConfig(env);if(!configured)return json({error:"Supabase Auth is not configured"},503);
 let body:{email?:string};try{body=await request.json() as typeof body;}catch{return json({error:"ข้อมูลไม่ถูกต้อง"},400);}
 const email=String(body.email??"").trim().toLowerCase();
 if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))return json({error:"กรุณาระบุอีเมลที่ถูกต้อง"},400);
 const response=await fetch(`${url}/auth/v1/resend`,{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({type:"signup",email})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok){
  const message=String(result.msg??result.message??result.error_description??"ไม่สามารถส่งรหัสยืนยันซ้ำได้");
  return json({error:response.status===429?"กรุณารอสักครู่ก่อนขอรหัสใหม่":message},response.status);
 }
 return json({success:true,data:{email,message:"ส่งอีเมลยืนยันใหม่แล้ว กรุณาใช้รหัสล่าสุด"}});
}
export async function onRequest({request,env}:Ctx){if(request.method==="POST")return onRequestPost({request,env});return json({error:"Method Not Allowed"},405,{Allow:"POST"});}
