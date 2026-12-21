import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";

export function DashboardViewerGuard({children}:{children:ReactNode}) {
  const [state,setState]=useState<"checking"|"allowed"|"denied">("checking");
  useEffect(()=>{let active=true;fetch("/api/viewer/me",{credentials:"include",cache:"no-store"}).then(async response=>{const body=await response.json().catch(()=>({}));if(active)setState(response.ok&&body.data?.dashboardAccess?"allowed":"denied");}).catch(()=>{if(active)setState("denied");});return()=>{active=false;};},[]);
  if(state==="checking")return <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-ink">กำลังตรวจสอบสิทธิ์ Dashboard…</div>;
  if(state==="denied")return <Navigate to="/viewer/login" replace/>;
  return <>{children}</>;
}
