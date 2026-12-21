import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  MapPin,
  Users,
  ArrowUpRight,
  Search,
  Activity,
  Filter,
  Star,
} from "lucide-react";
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

function getYear(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : String(date.getFullYear() + 543 + (date.getMonth() >= 9 ? 1 : 0));
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(date);
}

export function ActivitiesPage() {
  const [activities, setActivities] = useState<SocialActivity[]>([]);
  const [query, setQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getActivities().then((items) => {
      if (active) {
        setActivities(items);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // The public impact dashboard counts only published activities whose scheduled date has passed.
  const heldActivities = useMemo(
    () => activities.filter((item) => {
      const date = new Date(item.activityDate);
      return Number.isFinite(date.getTime()) && date.getTime() <= Date.now();
    }),
    [activities],
  );
  const years = useMemo(
    () => [...new Set(heldActivities.map((item) => getYear(item.activityDate)).filter(Boolean))].sort((a, b) => Number(b) - Number(a)),
    [heldActivities],
  );
  const categories = useMemo(
    () => [...new Set(activities.map((item) => item.category?.trim()).filter((item): item is string => Boolean(item)))].sort((a, b) => a.localeCompare(b, "th")),
    [activities],
  );

  const yearActivities = useMemo(
    () => selectedYear === "all"
      ? heldActivities
      : heldActivities.filter((item) => getYear(item.activityDate) === selectedYear),
    [heldActivities, selectedYear],
  );
  const totalParticipants = yearActivities.reduce((sum, item) => sum + (item.participantCount ?? 0), 0);
  const evaluatedActivities = yearActivities.filter(
    (item) => item.surveySummary && item.surveySummary.responseCount >= 5,
  );
  const totalSurveyResponses = evaluatedActivities.reduce(
    (sum, item) => sum + (item.surveySummary?.responseCount ?? 0),
    0,
  );
  const weightedScore =
    totalSurveyResponses > 0
      ? evaluatedActivities.reduce(
          (sum, item) =>
            sum +
            (item.surveySummary?.averageScore ?? 0) *
              (item.surveySummary?.responseCount ?? 0),
          0,
        ) / totalSurveyResponses
      : null;

  const filtered = useMemo(
    () => activities.filter((item) => {
      const matchesQuery = `${item.title} ${item.summary} ${item.location} ${item.category ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
      return matchesQuery && matchesCategory;
    }),
    [activities, query, selectedCategory],
  );

  return (
    <PublicAppShell>
      <PublicPageHeader
        title="กิจกรรมพันธกิจเพื่อสังคม"
        subtitle="ติดตามภาพรวมกิจกรรมที่จัดขึ้นและการสร้างประโยชน์ร่วมกับชุมชน"
      />
      <main className="container-content py-8 sm:py-10">
        <section aria-labelledby="public-dashboard-title" className="mb-10">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A97835]">PUBLIC IMPACT DASHBOARD</p>
              <h2 id="public-dashboard-title" className="mt-1 text-2xl font-black text-[#123B63] sm:text-3xl">ภาพรวมกิจกรรมที่จัดขึ้น</h2>
              <p className="mt-2 text-sm text-slate-500">สรุปจากกิจกรรมที่จัดขึ้นและเผยแพร่สู่สาธารณะ</p>
            </div>
            <label className="flex min-h-10 items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 sm:self-auto">
              <Filter className="h-4 w-4 text-[#1677A8]" />
              <span>ปีงบประมาณ (ต.ค.–ก.ย.)</span>
              <select
                value={selectedYear}
                onChange={(event) => setSelectedYear(event.target.value)}
                aria-label="เลือกปีงบประมาณ"
                className="max-w-[125px] bg-transparent font-bold text-[#123B63] outline-none"
              >
                <option value="all">ทุกปี</option>
                {years.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <MetricCard icon={Activity} label="กิจกรรมที่จัดขึ้น" value={yearActivities.length.toLocaleString("th-TH")} note="รายการกิจกรรมที่เผยแพร่สู่สาธารณะ" />
            <MetricCard icon={Users} label="ผู้เข้าร่วมสะสม" value={totalParticipants.toLocaleString("th-TH")} note="คน-ครั้ง · จากข้อมูลที่ระบุไว้" />
            <MetricCard
              icon={Star}
              label="คะแนนประเมินเฉลี่ยรวม"
              value={weightedScore === null ? "—" : weightedScore.toFixed(2)}
              note={totalSurveyResponses > 0
                ? `จาก ${totalSurveyResponses.toLocaleString("th-TH")} แบบประเมิน · ${evaluatedActivities.length.toLocaleString("th-TH")} กิจกรรม`
                : "ยังไม่มีข้อมูลแบบประเมินที่ผ่านเกณฑ์"}
            />
          </div>

        </section>

        <section aria-labelledby="activity-list-title">
          <div className="mb-5 flex flex-col gap-4 border-t border-slate-200 pt-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A97835]">ACTIVITY ARCHIVE</p>
              <h2 id="activity-list-title" className="mt-1 text-2xl font-black text-[#123B63]">กิจกรรมทั้งหมด</h2>
              <p className="mt-1 text-sm text-slate-500">พบ {filtered.length.toLocaleString("th-TH")} จาก {activities.length.toLocaleString("th-TH")} กิจกรรมที่เผยแพร่</p>
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="ค้นหาชื่อกิจกรรม พื้นที่ หรือประเภท..."
                aria-label="ค้นหากิจกรรม"
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-[#1677A8] focus:ring-2 focus:ring-[#1677A8]/30"
              />
            </div>
          </div>

          {categories.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-2" aria-label="กรองประเภทกิจกรรม">
              <button type="button" onClick={() => setSelectedCategory("all")} className={categoryClass(selectedCategory === "all")}>ทุกประเภท</button>
              {categories.map((category) => (
                <button key={category} type="button" onClick={() => setSelectedCategory(category)} className={categoryClass(selectedCategory === category)}>{category}</button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500" role="status">กำลังโหลดกิจกรรม...</div>
          ) : filtered.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((activity) => <ActivityCard key={activity.id} activity={activity} />)}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500" role="status">
              {activities.length ? "ไม่พบกิจกรรมที่ตรงกับตัวกรอง" : "ยังไม่มีข้อมูลกิจกรรมที่เผยแพร่"}
            </div>
          )}
        </section>
      </main>
    </PublicAppShell>
  );
}

function MetricCard({ icon: Icon, label, value, note }: { icon: typeof Activity; label: string; value: string; note: string }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3EF] text-[#27866B]"><Icon className="h-5 w-5" /></span>
      </div>
      <p className="mt-3 text-3xl font-black tracking-tight text-[#123B63] tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{note}</p>
    </article>
  );
}

function EmptyDashboardMessage({ text }: { text: string }) {
  return <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">{text}</div>;
}

function categoryClass(active: boolean) {
  return `min-h-9 rounded-full border px-4 py-2 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1677A8] ${active ? "border-[#123B63] bg-[#123B63] text-white" : "border-slate-200 bg-white text-slate-600 hover:border-[#1677A8] hover:text-[#1677A8]"}`;
}

export function ActivityCard({ activity }: { activity: SocialActivity }) {
  return (
    <article className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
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
          {activity.category || labels[activity.system]}
        </span>
      </div>
      <div className="p-5">
        <h3 className="text-lg font-bold leading-snug text-[#123B63]">{activity.title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">{activity.summary}</p>
        {(activity.outcome || activity.impact) && (
          <div className="mt-4 space-y-3 rounded-2xl border border-[#DCE9E1] bg-[#F5F8F6] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#27866B]">รายงานผลสัมฤทธิ์</p>
            {activity.outcome && (
              <div>
                <p className="text-xs font-bold text-[#123B63]">ผลผลิตและผลลัพธ์</p>
                <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm leading-6 text-slate-600">{activity.outcome}</p>
              </div>
            )}
            {activity.impact && (
              <div>
                <p className="text-xs font-bold text-[#123B63]">ผลกระทบและคุณค่าที่เกิดขึ้น</p>
                <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm leading-6 text-slate-600">{activity.impact}</p>
              </div>
            )}
          </div>
        )}
        <div className="mt-4 space-y-2 text-xs text-slate-500">
          <div className="flex gap-2"><CalendarDays className="h-4 w-4 shrink-0" />{formatDate(activity.activityDate)}</div>
          <div className="flex gap-2"><MapPin className="h-4 w-4 shrink-0" />{activity.location || "ไม่ได้ระบุพื้นที่"}</div>
          {activity.participantCount !== undefined && (
            <div className="flex gap-2"><Users className="h-4 w-4 shrink-0" />ผู้เข้าร่วม {activity.participantCount.toLocaleString()} คน</div>
          )}
        </div>
        <RouterLink
          to={`/activities/${activity.slug}`}
          className="mt-5 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-[#1677A8] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1677A8] focus-visible:ring-offset-2"
        >
          ดูรายละเอียดกิจกรรม <ArrowUpRight className="h-4 w-4" />
        </RouterLink>
      </div>
    </article>
  );
}
