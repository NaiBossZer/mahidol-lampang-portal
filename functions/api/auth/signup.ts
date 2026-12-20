import { json, supabaseConfig } from "./_shared";
type Ctx={request:Request;env:Record<string,unknown>};
export async function onRequestPost({request,env}:Ctx){
 const {url,key,configured}=supabaseConfig(env);if(!configured)return json({error:"Supabase Auth is not configured"},503);
 let body:{email?:string;password?:string};try{body=await request.json() as typeof body;}catch{return json({error:"ข้อมูลไม่ถูกต้อง"},400);}
 const email=String(body.email??"").trim().toLowerCase(),password=String(body.password??"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8)return json({error:"กรุณาระบุอีเมลที่ถูกต้องและรหัสผ่านอย่างน้อย 8 ตัวอักษร"},400);
 const response=await fetch(`${url}/auth/v1/signup`,{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({email,password})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)return json({error:String(result.msg??result.message??result.error_description??"ไม่สามารถสมัครสมาชิกได้")},response.status);
 if(result?.access_token || result?.session?.access_token)return json({error:"ระบบยังไม่ได้บังคับยืนยันอีเมลด้วย OTP กรุณาให้ผู้ดูแลเปิด Email Confirmations ใน Supabase Auth ก่อนสมัครสมาชิก",code:"EMAIL_CONFIRMATION_NOT_ENFORCED"},503);
 return json({success:true,data:{email,message:"ส่งรหัสยืนยัน 6 หลักไปยังอีเมลแล้ว"}});
}
export async function onRequest({request,env}:Ctx){if(request.method==="POST")return onRequestPost({request,env});return json({error:"Method Not Allowed"},405,{Allow:"POST"});}
