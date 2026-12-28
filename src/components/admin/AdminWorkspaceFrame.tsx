import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

type WorkspaceKind = "activities" | "surveys";

type WorkspaceLink = {
  to: string;
  label: string;
  isActive: (pathname: string, search: string) => boolean;
};

const activityLinks: WorkspaceLink[] = [
  { to: "/admin/activities", label: "รายการกิจกรรม", isActive: (path) => path === "/admin/activities" },
  { to: "/admin/activities/create", label: "เพิ่มกิจกรรม", isActive: (path) => path === "/admin/activities/create" },
  { to: "/admin/activity-registrations", label: "ลงทะเบียน", isActive: (path) => path === "/admin/activity-registrations" },
  { to: "/admin/activities/occurrences", label: "รอบกิจกรรม", isActive: (path) => path === "/admin/activities/occurrences" },
  { to: "/admin/activities/photos", label: "ภาพและสื่อ", isActive: (path) => path === "/admin/activities/photos" },
  { to: "/admin/activities/relations", label: "ความสัมพันธ์", isActive: (path) => path === "/admin/activities/relations" },
  { to: "/admin/post-project", label: "สรุปหลังดำเนินงาน", isActive: (path) => path === "/admin/post-project" },
];

const surveyLinks: WorkspaceLink[] = [
  { to: "/admin/surveys", label: "รายการแบบประเมิน", isActive: (path, search) => path === "/admin/surveys" && new URLSearchParams(search).get("tab") !== "builder" && new URLSearchParams(search).get("tab") !== "workflow" },
  { to: "/admin/surveys?tab=builder", label: "สร้างและแก้ไข", isActive: (path, search) => path === "/admin/surveys" && new URLSearchParams(search).get("tab") === "builder" },
  { to: "/admin/surveys?tab=workflow", label: "Workflow", isActive: (path, search) => path === "/admin/surveys" && new URLSearchParams(search).get("tab") === "workflow" },
  { to: "/admin/surveys/analytics", label: "ผลการประเมิน", isActive: (path) => path === "/admin/surveys/analytics" },
];

const workspaceMeta = {
  activities: {
    eyebrow: "ACTIVITY WORKSPACE",
    title: "พื้นที่บริหารกิจกรรม",
    description: "จัดการกิจกรรม การลงทะเบียน รอบกิจกรรม สื่อ และสรุปผลในพื้นที่เดียว",
    links: activityLinks,
  },
  surveys: {
    eyebrow: "SURVEY WORKSPACE",
    title: "พื้นที่บริหารแบบประเมิน",
    description: "จัดการแบบประเมิน สร้างคำถาม ควบคุมการรับคำตอบ และติดตามผลการประเมิน",
    links: surveyLinks,
  },
} satisfies Record<WorkspaceKind, { eyebrow: string; title: string; description: string; links: WorkspaceLink[] }>;

export function AdminWorkspaceFrame({ kind, children }: { kind: WorkspaceKind; children: ReactNode }) {
  const location = useLocation();
  const workspace = workspaceMeta[kind];

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6 lg:px-8">
      <header className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-1">
          <p className="text-[10px] font-black tracking-[0.16em] text-blue-700">{workspace.eyebrow}</p>
          <h1 className="text-xl font-bold tracking-tight text-[#002d62] sm:text-2xl">{workspace.title}</h1>
          <p className="text-xs leading-5 text-slate-500 sm:text-sm">{workspace.description}</p>
        </div>
        <nav aria-label={kind === "activities" ? "เมนูพื้นที่บริหารกิจกรรม" : "เมนูพื้นที่บริหารแบบประเมิน"} className="mt-4 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {workspace.links.map((item) => {
            const active = item.isActive(location.pathname, location.search);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-10 shrink-0 items-center rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
                  active
                    ? "border-[#002d62] bg-[#002d62] text-white shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-[#002d62]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      {children}
    </div>
  );
}
