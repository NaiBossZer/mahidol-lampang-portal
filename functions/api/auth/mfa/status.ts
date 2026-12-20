import { authFetch, getAccessToken, json, jwtClaims, supabaseConfig } from "../_shared";
type Ctx = { request: Request; env: Record<string, unknown> };
export async function onRequestGet({request,env}:Ctx) {
  if (!supabaseConfig(env).configured || !getAccessToken(request)) return json({error:"กรุณาเข้าสู่ระบบก่อน"},401);
  const {response,body}=await authFetch(request,env,"factors");
  if (!response?.ok) return json({error:String(body?.message ?? "ไม่สามารถตรวจสอบ MFA ได้")},response?.status ?? 401);
  const factorData=body?.factors??body;
  const factors=Array.isArray(factorData)?factorData:(Array.isArray(factorData?.all)?factorData.all:(Array.isArray(factorData?.totp)?factorData.totp:[]));
  const totp=factors.filter((f:any)=>f.factor_type==="totp" || f.type==="totp");
  const verified=totp.filter((f:any)=>f.status==="verified");
  const pending=totp.filter((f:any)=>f.status!=="verified");
  const claims=jwtClaims(getAccessToken(request)!);
  return json({success:true,data:{aal:claims?.aal==="aal2"?"aal2":"aal1",verifiedFactors:verified.map((f:any)=>({id:f.id,friendlyName:f.friendly_name??"Authenticator"})),pendingFactors:pending.map((f:any)=>({id:f.id,friendlyName:f.friendly_name??"Authenticator"})),enrollmentRequired:verified.length===0}});
}
export async function onRequest({request,env}:Ctx){if(request.method==="GET")return onRequestGet({request,env});return json({error:"Method Not Allowed"},405,{Allow:"GET"});}
