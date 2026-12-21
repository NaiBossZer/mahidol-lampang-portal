import { useMemo, useState, type ReactNode } from "react";
import { Activity, BarChart3, Bell, Bot, ChevronDown, ExternalLink, FileText, FolderOpen, LogOut, Menu, Search, ShieldCheck, Sparkles, Users, X, Zap } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAdminAuth } from "../AdminGuard";
import type { AdminPermission } from "@/auth/permissions";

type NavItem = { to: string; label: string; icon: typeof Activity; permission: AdminPermission; badge?: string; external?: boolean };
type NavGroup = { id: string; label: string; icon: typeof Activity; items: readonly NavItem[] };

const overviewItem: NavItem = { to: "/dashboard", label: "รายงานผลสัมฤทธิ์ & สถิติ", icon: BarChart3, permission: "overview.read" };
const aiStudioItem: NavItem = { to: "/admin/ai-studio-workspace", label: "AI Studio Workspace", icon: Sparkles, permission: "ai.command.read", badge: "9" };
const navGroups: readonly NavGroup[] = [
  { id: "activities", label: "บริหารกิจกรรม & Survey", icon: Activity, items: [
    { to: "/admin/activities", label: "รายการกิจกรรมโครงการ", icon: Activity, permission: "activities.read" },
    { to: "/admin/activity-registrations", label: "ลงทะเบียนผู้เข้าร่วม", icon: Users, permission: "activities.read" },
    { to: "/admin/surveys", label: "รายการแบบประเมิน", icon: FileText, permission: "survey.read" },
    { to: "/admin/surveys/analytics", label: "ผลการประเมินกิจกรรม", icon: BarChart3, permission: "survey.read" },
  ] },

];
const contentItem: NavItem = { to: "/admin/cms", label: "คลังเอกสารราชการ", icon: FolderOpen, permission: "cms.read" };
const facilityItem: NavItem = { to: "/admin/facility-safety", label: "อาคารและความปลอดภัย", icon: ShieldCheck, permission: "facility.read" };
const electricityItem: NavItem = { to: "/admin/electricity-reports", label: "รายงานค่าไฟฟ้า & พลังงาน", icon: Zap, permission: "facility.read" };
const adminUtilityItems: readonly NavItem[] = [
  { to: "/admin/governance?tab=users", label: "ผู้ใช้งาน & สิทธิ์การเข้าถึง", icon: Users, permission: "system.manage" },
  { to: "/admin/notifications", label: "การแจ้งเตือน", icon: Bell, permission: "system.read" },
  { to: "/admin/viewers", label: "สมาชิก Dashboard Viewer", icon: Users, permission: "system.manage" },
];
const PATH_TITLE_MAP: Record<string, { group: string; title: string }> = {
  "/dashboard": { group: "รายงานผลสัมฤทธิ์ & สถิติ", title: "ภาพรวมสถิติ (Executive Dashboard)" },
  "/admin": { group: "ระบบหลังบ้าน", title: "Central Admin" },
  "/admin/activities": { group: "บริหารกิจกรรม & Survey", title: "รายการกิจกรรมโครงการ" },
  "/admin/activity-registrations": { group: "บริหารกิจกรรม & Survey", title: "ลงทะเบียนผู้เข้าร่วม" },
  "/admin/surveys": { group: "บริหารกิจกรรม & Survey", title: "รายการแบบประเมิน" },
  "/admin/surveys/analytics": { group: "บริหารกิจกรรม & Survey", title: "ผลการประเมินกิจกรรม" },
  "/admin/cms": { group: "คลังเอกสารราชการ", title: "คลังเอกสารราชการ" },
  "/admin/facility-safety": { group: "อาคาร & ความปลอดภัย", title: "Facility-Safety Dashboard" },
  "/admin/electricity-reports": { group: "อาคาร & สาธารณูปโภค", title: "รายงานค่าไฟฟ้าและพลังงาน (EE Report)" },
  "/admin/ai-studio-workspace": { group: "AI Studio", title: "AI Studio Unified Workspace" },
  "/admin/governance": { group: "ผู้ดูแลระบบ", title: "ผู้ใช้งาน & สิทธิ์การเข้าถึง" },
  "/admin/viewers": { group: "ผู้ดูแลระบบ", title: "สมาชิก Dashboard Viewer" },
  "/admin/notifications": { group: "ผู้ดูแลระบบ", title: "การแจ้งเตือน" },
};

function isItemActive(pathname: string, item: NavItem, search = "") { const basePath = item.to.split("?")[0]; if (basePath === "/dashboard") return pathname === "/dashboard"; if (basePath === "/admin") return pathname === "/admin"; const matchesPath = pathname === basePath || pathname.startsWith(`${basePath}/`); if (!matchesPath) return false; if (basePath === "/admin/surveys") { const requestedTab = new URLSearchParams(item.to.split("?")[1] ?? "").get("tab") ?? "list"; const currentTab = new URLSearchParams(search).get("tab") ?? "list"; return requestedTab === currentTab; } return true; }

export function AdminAppShell({ children }: { children: ReactNode }) {
  const location = useLocation(); const navigate = useNavigate(); const { role, permissions } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false); const [sidebarCollapsed, setSidebarCollapsed] = useState(false); const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ "ai-studio": true, activities: true });
  const hasPermission = (permission: AdminPermission) => permissions.includes(permission);
  const visibleOverview = useMemo(() => hasPermission(overviewItem.permission), [role, permissions]);
  const visibleGroups = useMemo(() => navGroups.map((g) => ({ ...g, items: g.items.filter((i) => hasPermission(i.permission)) })).filter((g) => g.items.length > 0), [role, permissions]);
  const visibleFacility = useMemo(() => hasPermission(facilityItem.permission), [role, permissions]);
  const visibleUtilityItems = useMemo(() => adminUtilityItems.filter((i) => hasPermission(i.permission)), [role, permissions]);
  const isGroupOpen = (group: NavGroup) => Boolean(openGroups[group.id] ?? group.items.some((i) => isItemActive(location.pathname, i, location.search)));
  const toggleGroup = (id: string) => setOpenGroups((current) => ({ ...current, [id]: !(current[id] ?? false) }));
  const currentBreadcrumb = PATH_TITLE_MAP[location.pathname] ?? { group: "ระบบหลังบ้าน", title: "Central Admin" };
  const roleText = role === "ADMIN" ? "Admin" : "Staff";
  async function logout() { try { await fetch("/api/auth/logout", { method: "POST", headers: { Accept: "application/json" } }); } finally { sessionStorage.removeItem("dashboard_auth"); navigate("/login", { replace: true }); } }
  const contentOffsetClass = location.pathname === "/dashboard" ? (sidebarCollapsed ? "" : "lg:ml-[var(--admin-sidebar-width)]") : "";
  return <div className={cn("admin-app-shell min-h-screen font-sans text-slate-900", location.pathname === "/dashboard" ? "admin-dashboard-shell" : "admin-modern-shell", sidebarCollapsed && "admin-sidebar-collapsed")}>
    {mobileOpen && <div role="button" tabIndex={0} aria-label="ปิดเมนูนำทาง" className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden" onClick={() => setMobileOpen(false)} onKeyDown={(e) => { if (e.key === "Escape" || e.key === "Enter") setMobileOpen(false); }} />}
    <aside id="app-sidebar" className={cn("fixed inset-y-0 left-0 z-50 flex h-screen w-[var(--admin-sidebar-width)] shrink-0 flex-col justify-between select-none bg-[#0c2340] text-white shadow-xl transition-transform duration-300 ease-in-out", mobileOpen ? "translate-x-0" : sidebarCollapsed ? "-translate-x-full" : "-translate-x-full lg:translate-x-0")}>
      <div className="flex min-h-0 flex-col"><div className="flex h-16 items-center justify-between border-b border-white/10 px-4"><Link to="/dashboard" onClick={() => setMobileOpen(false)} className="flex min-w-0 items-center gap-3 text-left"><img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="h-10 w-10 shrink-0 rounded-md bg-white object-contain" width="40" height="40" /><div className="flex min-w-0 flex-col"><span className="truncate text-[14px] font-bold leading-tight tracking-tight text-white">งานพันธกิจเพื่อสังคม</span><span className="mt-0.5 truncate text-[10px] font-semibold leading-tight text-slate-300">คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ มหาวิทยาลัยมหิดล</span></div></Link><div className="flex items-center gap-1"><button type="button" onClick={() => setSidebarCollapsed(true)} className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:inline-flex" aria-label="ซ่อน Sidebar" title="ซ่อน Sidebar"><X className="h-4 w-4" /></button><button type="button" onClick={() => setMobileOpen(false)} className="p-1 text-slate-400 hover:text-white lg:hidden" aria-label="ปิดเมนู"><X className="h-5 w-5" /></button></div></div>
      <nav className="max-h-[calc(100vh-140px)] space-y-1 overflow-y-auto p-3 text-[13px]" aria-label="Admin navigation">
        {visibleOverview && <Link to={overviewItem.to} onClick={() => setMobileOpen(false)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 transition-colors", isItemActive(location.pathname, overviewItem) ? "bg-[#163a66] font-medium text-white shadow-xs" : "text-slate-300 hover:bg-white/5 hover:text-white")}><BarChart3 className="h-[19px] w-[19px] shrink-0 text-amber-400" /><span className="truncate">{overviewItem.label}</span></Link>}
        {hasPermission(aiStudioItem.permission) && <Link to={aiStudioItem.to} onClick={() => setMobileOpen(false)} className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 transition-colors", isItemActive(location.pathname, aiStudioItem) ? "bg-[#163a66] font-medium text-white shadow-xs" : "text-slate-300 hover:bg-white/5 hover:text-white")}><span className="flex min-w-0 items-center gap-3"><Sparkles className="h-[19px] w-[19px] shrink-0" /><span className="truncate">{aiStudioItem.label}</span></span>{aiStudioItem.badge && <span className="ml-2 shrink-0 rounded bg-purple-600 px-1 py-0.5 text-[9px] font-bold text-white">{aiStudioItem.badge}</span>}</Link>}
        {visibleGroups.map((group) => { const GroupIcon = group.icon; const open = isGroupOpen(group); const active = group.items.some((i) => isItemActive(location.pathname, i)); return <div key={group.id} className="space-y-1"><button type="button" onClick={() => toggleGroup(group.id)} className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition-colors", active ? "bg-[#163a66] font-medium text-white shadow-xs" : "text-slate-300 hover:bg-white/5 hover:text-white")} aria-expanded={open}><span className="flex min-w-0 items-center gap-3"><GroupIcon className="h-[19px] w-[19px] shrink-0" /><span className="truncate">{group.label}</span></span><ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform", open && "rotate-180")} /></button>{open && <div className="space-y-1 py-1 pl-9 pr-2 text-[12px]">{group.items.map((item) => { const ItemIcon = item.icon; const activeItem = isItemActive(location.pathname, item, location.search); const className = cn("flex w-full items-center justify-between rounded px-2 py-1.5 text-left transition-colors", activeItem ? "bg-white/10 font-semibold text-sky-300" : "text-slate-400 hover:bg-white/5 hover:text-white"); const content = <><span className="flex min-w-0 items-center gap-2"><ItemIcon className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0 whitespace-normal break-words leading-4">{item.label}</span></span>{item.badge && <span className="ml-2 shrink-0 rounded bg-purple-600 px-1 py-0.5 text-[9px] font-bold text-white">{item.badge}</span>}{item.external && <ExternalLink className="ml-2 h-3 w-3 shrink-0 text-slate-500" />}</>; return <Link key={item.to} to={item.to} onClick={() => setMobileOpen(false)} className={className}>{content}</Link>; })}</div>}</div>; })}
        {hasPermission(contentItem.permission) && <Link to={contentItem.to} onClick={() => setMobileOpen(false)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 transition-colors", isItemActive(location.pathname, contentItem) ? "bg-[#163a66] font-medium text-white shadow-xs" : "text-slate-300 hover:bg-white/5 hover:text-white")}><FolderOpen className="h-[19px] w-[19px] shrink-0" /><span className="truncate">{contentItem.label}</span></Link>}
        {visibleFacility && <>
          <Link to={facilityItem.to} onClick={() => setMobileOpen(false)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 transition-colors", isItemActive(location.pathname, facilityItem) ? "bg-[#163a66] font-medium text-white shadow-xs" : "text-slate-300 hover:bg-white/5 hover:text-white")}><ShieldCheck className="h-[19px] w-[19px] shrink-0" /><span className="truncate">{facilityItem.label}</span></Link>
          <Link to={electricityItem.to} onClick={() => setMobileOpen(false)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 transition-colors", isItemActive(location.pathname, electricityItem) ? "bg-[#163a66] font-medium text-white shadow-xs" : "text-slate-300 hover:bg-white/5 hover:text-white")}><Zap className="h-[19px] w-[19px] shrink-0 text-amber-400" /><span className="truncate">{electricityItem.label}</span></Link>
        </>}
        {visibleUtilityItems.map((item) => { const ItemIcon = item.icon; const params = new URLSearchParams(location.search); const active = location.pathname === "/admin/governance" && params.get("tab") === item.to.split("tab=")[1]; return <Link key={item.to} to={item.to} onClick={() => setMobileOpen(false)} className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 transition-colors", active ? "bg-[#163a66] font-medium text-white shadow-xs" : "text-slate-300 hover:bg-white/5 hover:text-white")}><span className="flex min-w-0 items-center gap-3"><ItemIcon className="h-[19px] w-[19px] shrink-0" /><span className="truncate">{item.label}</span></span>{item.badge && <span className="ml-2 shrink-0 rounded bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{item.badge}</span>}</Link>; })}
      </nav></div>
      <div className="border-t border-white/10 p-3"><button type="button" onClick={() => navigate("/admin/governance?tab=users")} className="mb-1 flex w-full items-center justify-between rounded-lg p-2 text-left transition-colors hover:bg-white/5"><div className="flex min-w-0 items-center gap-2.5"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 ring-1 ring-white/20"><span className="text-xs font-bold">MU</span></div><div className="flex min-w-0 flex-col"><span className="truncate text-[12px] font-medium leading-snug text-white">เจ้าหน้าที่ส่วนกลาง</span><span className="truncate text-[10px] leading-none text-slate-400">{roleText}</span></div></div><ChevronDown className="h-4 w-4 shrink-0 text-slate-400" /></button><div className="flex items-center justify-between px-2 text-[10px] text-slate-500"><button type="button" onClick={logout} className="inline-flex items-center gap-1 hover:text-white"><LogOut className="h-3.5 w-3.5" />ออกจากระบบ</button><button type="button" onClick={() => window.open("/", "_blank", "noopener,noreferrer")} className="inline-flex items-center gap-1 hover:text-white"> <ExternalLink className="h-3.5 w-3.5" />Public Portal</button></div></div>
    </aside>
    <div className={cn("min-h-screen", contentOffsetClass)}><header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6"><div className="flex min-w-0 items-center gap-3"><button type="button" className={cn("rounded-lg p-2 text-slate-600 hover:bg-slate-100", sidebarCollapsed ? "inline-flex" : "lg:hidden")} onClick={() => sidebarCollapsed ? setSidebarCollapsed(false) : setMobileOpen(true)} aria-label={sidebarCollapsed ? "แสดง Sidebar" : "เปิดเมนู"} title={sidebarCollapsed ? "แสดง Sidebar" : "เปิดเมนู"}><Menu className="h-5 w-5" /></button><div className="hidden items-center gap-2 text-xs text-slate-400 md:flex"><span>{currentBreadcrumb.group}</span><span>/</span><span className="font-semibold text-slate-700">{currentBreadcrumb.title}</span></div></div><div className="flex items-center gap-2"><button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="ค้นหา"><Search className="h-4 w-4" /></button><button type="button" onClick={() => navigate("/admin/ai-studio-workspace")} className="hidden rounded-lg bg-[#002d62] px-3 py-2 text-xs font-bold text-white sm:inline-flex"><Sparkles className="mr-1.5 h-3.5 w-3.5" />AI Studio</button><button type="button" onClick={() => navigate("/admin/notifications")} className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="การแจ้งเตือน"><Bell className="h-4 w-4" /><span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-rose-500" /></button></div></header><main>{children}</main></div>
  </div>;
}
