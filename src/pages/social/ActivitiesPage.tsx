import { useEffect, useMemo, useState } from "react";
import { CalendarDays, MapPin, Users, ArrowUpRight, Search, ClipboardList, Star, ClipboardCheck } from "lucide-react";
import { Link as RouterLink } from "react-router-dom";
import { getActivities } from "@/services/socialEngagementApi";
import { type SocialActivity } from "@/data/socialEngagement";
import { PublicAppShell } from "@/components/layout/PublicAppShell";
import { PublicPageHeader } from "@/components/layout/PublicPageHeader";

const labels: Record<SocialActivity["system"], string> = {
  "smart-farm": "Smart Farm",
  "clean-energy": "Clean Energy",
  shellac: "Shellac Learning Center",
  social: "พันธกิจเพื่อสังคม",
};

export function ActivitiesPage() {
  const [activities, setActivities] = useState<SocialActivity[]>([]);
  const [query, setQuery] = useState("");
  useEffect(() => {
    getActivities().then(setActivities);
  }, []);
  const filtered = useMemo(
    () =>
      activities.filter((item) =>
        `${item.title} ${item.summary} ${item.location}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [activities, query],
  );
  const evaluatedActivities = activities.filter((item) => (item.surveySummary?.respondents ?? 0) > 0);
  const respondentTotal = evaluatedActivities.reduce((sum, item) => sum + (item.surveySummary?.respondents ?? 0), 0);
  const scoreTotal = evaluatedActivities.reduce(
    (sum, item) => sum + (item.surveySummary?.averageScore ?? 0) * (item.surveySummary?.answeredScores ?? 0),
    0,
  );
  const answeredScoreTotal = evaluatedActivities.reduce((sum, item) => sum + (item.surveySummary?.answeredScores ?? 0), 0);
  const overallAverage = answeredScoreTotal > 0 ? scoreTotal / answeredScoreTotal : null;
  return (
    <PublicAppShell>
      <PublicPageHeader
        title="กิจกรรมพันธกิจเพื่อสังคม"
        subtitle="หลักฐานการดำเนินงานจากพื้นที่จริง โครงการจริง และความร่วมมือจริง"
      />
      <main className="container-content py-8 sm:py-10">
        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="ภาพรวมกิจกรรมและผลการประเมิน">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1677A8]">
              <ClipboardList className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">กิจกรรมที่จัด</p>
              <p className="mt-1 text-2xl font-bold text-[#123B63]">{activities.length.toLocaleString("th-TH")}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Star className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">คะแนนประเมินเฉลี่ยรวม</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{overallAverage === null ? "—" : overallAverage.toFixed(2)}<span className="ml-1 text-sm font-medium text-slate-400">/ 5</span></p>
              <p className="mt-1 text-xs text-slate-400">คำนวณถ่วงน้ำหนักจากคะแนนจริง</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <ClipboardCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">กิจกรรมที่มีผลประเมิน</p>
              <p className="mt-1 text-2xl font-bold text-[#123B63]">{evaluatedActivities.length.toLocaleString("th-TH")}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">ผู้ตอบแบบประเมิน</p>
              <p className="mt-1 text-2xl font-bold text-[#123B63]">{respondentTotal.toLocaleString("th-TH")}</p>
            </div>
          </div>
        </section>
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">กิจกรรมล่าสุด {activities.length} รายการ</p>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหากิจกรรม..."
              aria-label="ค้นหากิจกรรม"
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-[#1677A8] focus:ring-2 focus:ring-[#1677A8]/30"
            />
          </div>
        </div>
        {filtered.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((activity) => (
              <ActivityCard key={activity.id} activity={activity} />
            ))}
          </div>
        ) : (
          <div
            className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500"
            role="status"
          >
            ไม่พบกิจกรรมที่ตรงกับการค้นหา
          </div>
        )}
      </main>
    </PublicAppShell>
  );
}

export function ActivityCard({ activity }: { activity: SocialActivity }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative h-52 overflow-hidden bg-slate-100">
        <img
          src={activity.featuredImage}
          alt={activity.title}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
          decoding="async"
          width="640"
          height="416"
        />
        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#123B63] backdrop-blur">
          {labels[activity.system]}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h2 className="line-clamp-3 min-h-[5.25rem] text-lg font-bold leading-snug text-[#123B63]">{activity.title}</h2>
        <p className="mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-500">{activity.summary}</p>
        <div className="mt-4 flex min-h-[4.75rem] items-center rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2">
          {activity.surveySummary && activity.surveySummary.respondents > 0 ? (
            <div className="grid w-full grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500">คะแนนประเมินเฉลี่ย</p>
                  <p className="text-lg font-bold leading-6 text-[#123B63]">{activity.surveySummary.averageScore == null ? "—" : activity.surveySummary.averageScore.toFixed(2)} <span className="text-xs font-medium text-slate-500">/ 5</span></p>
                </div>
              </div>
              <div className="flex items-center gap-2 border-l border-amber-200 pl-3">
                <Users className="h-5 w-5 shrink-0 text-[#1677A8]" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500">ผู้ตอบ</p>
                  <p className="text-lg font-bold leading-6 text-[#123B63]">{activity.surveySummary.respondents.toLocaleString("th-TH")} <span className="text-xs font-medium text-slate-500">คน</span></p>
                </div>
              </div>
            </div>
          ) : (
            <p className="w-full text-center text-xs text-slate-400">ยังไม่มีข้อมูลผลประเมิน</p>
          )}
        </div>
        <div className="mt-4 min-h-[5.5rem] space-y-2 text-xs leading-5 text-slate-500">
          <div className="flex gap-2">
            <CalendarDays className="h-4 w-4 shrink-0" />
            {formatDate(activity.activityDate)}
          </div>
          <div className="flex gap-2">
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="line-clamp-2">{activity.location || "ไม่ระบุสถานที่"}</span>
          </div>
          <div className="flex gap-2">
            <Users className="h-4 w-4 shrink-0" />
            ผู้เข้าร่วม {activity.participantCount !== undefined ? `${activity.participantCount.toLocaleString()} คน` : "—"}
          </div>
        </div>
        <RouterLink
          to={`/activities/${activity.slug}`}
          className="mt-auto inline-flex min-h-11 items-center gap-1 pt-4 text-sm font-bold text-[#1677A8] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1677A8] focus-visible:ring-offset-2"
        >
          ดูหลักฐานกิจกรรม <ArrowUpRight className="h-4 w-4" />
        </RouterLink>
      </div>
    </article>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return <PublicPageHeader title={title} subtitle={subtitle} />;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(date);
}
