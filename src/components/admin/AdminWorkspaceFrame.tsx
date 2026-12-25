import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Activity, CalendarDays, ClipboardList, FileImage, Link2, Users, FileText, BarChart3, ClipboardCheck, type LucideIcon } from "lucide-react";

type WorkspaceKind = "activities" | "surveys";
type WorkspaceTab = { to: string; label: string; icon: LucideIcon; exact?: boolean };
const activityTabs: WorkspaceTab[] = [
  { to: "/admin/activities", label: "กิจกรรม", icon: Activity, exact: true },
  { to: "/admin/activities/create", label: "สร้างกิจกรรม + AI Survey", icon: ClipboardCheck, exact: true },
  { to: "/admin/activities/occurrences", label: "รอบกิจกรรม", icon: CalendarDays, exact: true },
  { to: "/admin/activities/photos", label: "ภาพและสื่อ", icon: FileImage, exact: true },
  { to: "/admin/activities/relations", label: "ความสัมพันธ์", icon: Link2, exact: true },
  { to: "/admin/activity-registrations", label: "ผู้เข้าร่วม", icon: Users, exact: true },
  { to: "/admin/post-project", label: "สรุปหลังดำเนินงาน", icon: ClipboardList, exact: true },
];
const surveyTabs: WorkspaceTab[] = [
  { to: "/admin/surveys", label: "จัดการและสร้างแบบประเมิน", icon: FileText, exact: true },
  { to: "/admin/surveys/analytics", label: "ผลประเมิน", icon: BarChart3, exact: true },
];
const config: Record<WorkspaceKind, { title: string; description: string; tabs: WorkspaceTab[] }> = {
  activities: { title: "พื้นที่บริหารกิจกรรม", description: "จัดการกิจกรรม รอบการจัดกิจกรรม สื่อ ผู้เข้าร่วม และการสรุปผล", tabs: activityTabs },
  surveys: { title: "พื้นที่บริหารแบบประเมิน", description: "จัดการแบบประเมิน แม่แบบ การสร้างแบบประเมิน และผลการประเมิน", tabs: surveyTabs },
};

export function AdminWorkspaceFrame({ kind, children }: { kind: WorkspaceKind; children: ReactNode }) {
  const location = useLocation();
  const current = config[kind];
  const isActive = (tab: WorkspaceTab) =>
    tab.exact ? location.pathname === tab.to : location.pathname === tab.to || location.pathname.startsWith(tab.to + "/");
  return (
    <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6 lg:px-8">
      <header className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">ADMIN WORKSPACE</p>
        <h1 className="mt-1 text-xl font-bold text-brand-navy sm:text-2xl">{current.title}</h1>
        <p className="mt-1 text-sm text-slate-500">{current.description}</p>
        <nav className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7" aria-label={current.title}>
          {current.tabs.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab);
            return (
              <Link key={tab.to} to={tab.to} aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-center text-xs font-semibold leading-4 transition ${active ? "border-[#002d62] bg-[#002d62] text-white" : "border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-white"}`}>
                <Icon className="h-4 w-4" />{tab.label}
              </Link>
            );
          })}
        </nav>
      </header>
      {children}
    </div>
  );
}
