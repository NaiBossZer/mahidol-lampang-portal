import { useEffect, useMemo, useState } from "react";
import { CalendarDays, MapPin, Users, ArrowUpRight, Search, ClipboardList, Star } from "lucide-react";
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
  const evaluatedActivities = activities.filter((item) => (item.surveySummary?.answeredScores ?? 0) > 0);
  const scoreTotal = evaluatedActivities.reduce(
    (sum, item) => sum + (item.surveySummary?.averageScore ?? 0) * (item.surveySummary?.answeredScores ?? 0),
    0,
  );
  const answeredScoreTotal = evaluatedActivities.reduce(
    (sum, item) => sum + (item.surveySummary?.answeredScores ?? 0),
    0,
  );
  const overallAverage = answeredScoreTotal > 0 ? scoreTotal / answeredScoreTotal : null;
  return (
    <PublicAppShell>
      <PublicPageHeader
        title="กิจกรรมพันธกิจเพื่อสังคม"
        subtitle="หลักฐานการดำเนินงานจากพื้นที่จริง โครงการจริง และความร่วมมือจริง"
      />
      <main className="container-content py-8 sm:py-10">
        <section className="mb-8 grid w-full grid-cols-1 gap-4 sm:grid-cols-2" aria-label="ภาพรวมกิจกรรมและผลการประเมิน">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1677A8]">
              <ClipboardList className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">กิจกรรมที่เผยแพร่</p>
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
              <p className="mt-1 text-xs text-slate-400">คำนวณถ่วงน้ำหนักจากคำตอบคะแนนที่ได้รับ</p>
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
          <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:gap-6">
            {filtered.map((activity) => (
              <ActivityCard key={activity.id} activity={activity} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500" role="status">
            ไม่พบกิจกรรมที่ตรงกับการค้นหา
          </div>
        )}
      </main>
    </PublicAppShell>
  );
}

export function ActivityCard({ activity }: { activity: SocialActivity }) {
  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.045)] transition duration-300 hover:-translate-y-1 hover:border-[#1677A8]/30 hover:shadow-[0_14px_34px_rgba(18,59,99,0.12)]">
      <RouterLink
        to={`/activities/${activity.slug}`}
        className="relative block aspect-[16/9] overflow-hidden bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1677A8]"
        aria-label={`ดูรายละเอียดกิจกรรม ${activity.title}`}
        tabIndex={-1}
      >
        <img src={activity.featuredImage} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" loading="lazy" decoding="async" width="640" height="360" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-transparent" />
        <span className="absolute left-4 top-4 inline-flex max-w-[calc(100%-2rem)] items-center rounded-full border border-white/70 bg-white/95 px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#123B63] shadow-sm backdrop-blur">
          <span className="truncate">{labels[activity.system]}</span>
        </span>
        <div className="absolute inset-x-4 bottom-3 flex flex-wrap items-end gap-x-4 gap-y-2 text-xs font-medium leading-5 text-white drop-shadow-sm sm:inset-x-5 sm:bottom-4">
          <span className="inline-flex min-w-0 items-center gap-1.5"><CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{formatDate(activity.activityDate)}</span></span>
          <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="line-clamp-1">{activity.location}</span></span>
          {activity.participantCount !== undefined && <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{activity.participantCount.toLocaleString()} คน</span></span>}
        </div>
      </RouterLink>

      <div className="flex flex-1 flex-col p-5 sm:p-5">
        <h2 className="line-clamp-2 min-h-[3.5rem] text-base font-bold leading-7 text-[#123B63] transition-colors group-hover:text-[#1677A8] sm:text-lg">{activity.title}</h2>
        <p className="mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-600">{activity.summary}</p>
        <div className="mt-4 flex min-h-[4.5rem] items-center rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2">
          {activity.surveySummary && activity.surveySummary.answeredScores > 0 ? (
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
              <div>
                <p className="text-[11px] font-medium text-slate-500">คะแนนประเมินเฉลี่ย</p>
                <p className="text-lg font-bold leading-6 text-[#123B63]">{activity.surveySummary.averageScore == null ? "—" : activity.surveySummary.averageScore.toFixed(2)} <span className="text-xs font-medium text-slate-500">/ 5</span></p>
              </div>
            </div>
          ) : (
            <p className="w-full text-center text-xs text-slate-400">ยังไม่มีข้อมูลผลประเมิน</p>
          )}
        </div>
        <div className="mt-auto pt-5">
          <RouterLink
            to={`/activities/${activity.slug}`}
            className="inline-flex min-h-10 w-full items-center justify-between rounded-xl bg-[#F0F7FB] px-4 py-2.5 text-sm font-bold text-[#126B98] transition-colors hover:bg-[#E2F0F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1677A8] focus-visible:ring-offset-2"
          >
            <span>ดูข้อมูลกิจกรรม</span>
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
          </RouterLink>
        </div>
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
