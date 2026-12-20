import { cookieHeaders, json, supabaseConfig } from "./_shared";
type Ctx={request:Request;env:Record<string,unknown>};
export async function onRequestPost({request,env}:Ctx){
 const {url,key,configured}=supabaseConfig(env);if(!configured)return json({error:"Supabase Auth is not configured"},503);
 let body:{email?:string;token?:string};try{body=await request.json() as typeof body;}catch{return json({error:"ข้อมูลไม่ถูกต้อง"},400);}
 const email=String(body.email??"").trim().toLowerCase(),token=String(body.token??"").replace(/\s/g,"");
 if(!email||!/^\d{6}$/.test(token))return json({error:"กรุณาระบุอีเมลและรหัส OTP 6 หลัก"},400);
 const response=await fetch(`${url}/auth/v1/verify`,{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({type:"signup",email,token})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)return json({error:String(result.msg??result.message??result.error_description??"รหัส OTP ไม่ถูกต้องหรือหมดอายุ")},response.status);
 const access=typeof result.access_token==="string"?result.access_token:"",refresh=typeof result.refresh_token==="string"?result.refresh_token:"";
 if(!access||!refresh)return json({error:"ยืนยันอีเมลแล้ว แต่ Supabase ไม่ได้ส่ง Session กลับมา กรุณาตรวจสอบ Email OTP configuration"},502);
 const headers=new Headers({"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"});
 const expires=Number(result.expires_in??28800);
 for(const cookie of cookieHeaders(access,refresh,Number.isFinite(expires)&&expires>0?expires:28800))headers.append("Set-Cookie",cookie);
 return new Response(JSON.stringify({success:true,data:{verified:true,user:result.user??null}}),{status:200,headers});
}
export async function onRequest({request,env}:Ctx){if(request.method==="POST")return onRequestPost({request,env});return json({error:"Method Not Allowed"},405,{Allow:"POST"});}
