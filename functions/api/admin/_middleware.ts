import { getSupabaseUser, hasAal2, json, supabaseConfig } from "../auth/_shared";
type Context={request:Request;env:Record<string,unknown>};
export async function onRequest({request,env}:Context,next:()=>Promise<Response>):Promise<Response>{
 if(!supabaseConfig(env).configured)return json({success:false,error:"Supabase Auth is not configured"},503);
 const user=await getSupabaseUser(request,env);
 if(!user)return json({success:false,error:"Unauthorized"},401);
 if(!hasAal2(request))return json({success:false,error:"ต้องยืนยันตัวตนด้วย Authenticator ก่อนใช้งาน",code:"MFA_REQUIRED",aal:"aal1"},428);
 return next();
}
