import { authFetch, cookieHeaders, getAccessToken, json, supabaseConfig } from "../_shared";
type Ctx={request:Request;env:Record<string,unknown>};
export async function onRequestPost({request,env}:Ctx){
 if(!supabaseConfig(env).configured||!getAccessToken(request))return json({error:"กรุณาเข้าสู่ระบบก่อน"},401);
 let body:{factorId?:string;code?:string};try{body=await request.json() as typeof body;}catch{return json({error:"ข้อมูลไม่ถูกต้อง"},400);}
 const factorId=String(body.factorId??"").trim(),code=String(body.code??"").replace(/\s/g,"");
 if(!/^[0-9a-f-]{36}$/i.test(factorId)||!/^\d{6}$/.test(code))return json({error:"กรุณาระบุ Factor ID และรหัส 6 หลักให้ถูกต้อง"},400);
 const {response:cr,body:cb}=await authFetch(request,env,`factors/${encodeURIComponent(factorId)}/challenge`,{method:"POST",body:JSON.stringify({})});
 if(!cr?.ok||!cb?.id)return json({error:String(cb?.message??cb?.msg??"ไม่สามารถเริ่มการยืนยันรหัสได้")},cr?.status??400);
 const {response:vr,body:vb}=await authFetch(request,env,`factors/${encodeURIComponent(factorId)}/verify`,{method:"POST",body:JSON.stringify({challenge_id:cb.id,code})});
 if(!vr?.ok)return json({error:String(vb?.message??vb?.msg??"รหัส Authenticator ไม่ถูกต้อง")},vr?.status??401);
 const access=typeof vb?.access_token==="string"?vb.access_token:"";
 const refresh=typeof vb?.refresh_token==="string"?vb.refresh_token:"";
 if(!access||!refresh)return json({error:"ยืนยันรหัสแล้ว แต่ Supabase ไม่ได้ส่ง Session ใหม่กลับมา"},502);
 const headers=new Headers({"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private"});
 const expires=Number(vb.expires_in??28800);
 for(const cookie of cookieHeaders(access,refresh,Number.isFinite(expires)&&expires>0?expires:28800))headers.append("Set-Cookie",cookie);
 return new Response(JSON.stringify({success:true,data:{authenticated:true,aal:"aal2",user:vb.user??null}}),{status:200,headers});
}
export async function onRequest({request,env}:Ctx){if(request.method==="POST")return onRequestPost({request,env});return json({error:"Method Not Allowed"},405,{Allow:"POST"});}
