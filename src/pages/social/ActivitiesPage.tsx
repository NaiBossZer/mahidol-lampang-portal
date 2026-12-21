import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  MapPin,
  Users,
  ArrowUpRight,
  Search,
  Activity,
  Filter,
  BarChart3,
  TrendingUp,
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

  const years = useMemo(
    () => [...new Set(activities.map((item) => getYear(item.activityDate)).filter(Boolean))].sort((a, b) => Number(b) - Number(a)),
    [activities],
  );
  const categories = useMemo(
    () => [...new Set(activities.map((item) => item.category?.trim()).filter((item): item is string => Boolean(item)))].sort((a, b) => a.localeCompare(b, "th")),
    [activities],
  );

  const yearActivities = useMemo(
    () => selectedYear === "all" ? activities : activities.filter((item) => getYear(item.activityDate) === selectedYear),
    [activities, selectedYear],
  );
  const totalParticipants = yearActivities.reduce((sum, item) => sum + (item.participantCount ?? 0), 0);
  const locations = new Set(yearActivities.map((item) => item.location.trim()).filter(Boolean)).size;
  const evaluatedActivities = yearActivities.filter((item) => item.surveySummary);
  const evaluationResponseCount = evaluatedActivities.reduce(
    (sum, item) => sum + (item.surveySummary?.responseCount ?? 0),
    0,
  );
  const averageEvaluationScore = evaluationResponseCount
    ? evaluatedActivities.reduce(
        (sum, item) => sum + (item.surveySummary?.averageScore ?? 0) * (item.surveySummary?.responseCount ?? 0),
        0,
      ) / evaluationResponseCount
    : null;
  const sectionStats = useMemo(() => {
    const grouped = new Map<string, { weightedScore: number; responses: number }>();
    for (const activity of yearActivities) {
      for (const section of activity.surveySummary?.sections ?? []) {
        const current = grouped.get(section.key) ?? { weightedScore: 0, responses: 0 };
        current.weightedScore += section.averageScore * section.responseCount;
        current.responses += section.responseCount;
        grouped.set(section.key, current);
      }
    }
    return [...grouped.entries()]
      .map(([key, value]) => ({
        key,
        label: sectionLabel(key),
        averageScore: value.weightedScore / value.responses,
        responseCount: value.responses,
      }))
      .sort((a, b) => b.averageScore - a.averageScore)
      .slice(0, 4);
  }, [yearActivities]);

  const filtered = useMemo(
    () => yearActivities.filter((item) => {
      const matchesQuery = `${item.title} ${item.summary} ${item.location} ${item.category ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
      return matchesQuery && matchesCategory;
    }),
    [yearActivities, query, selectedCategory],
  );

  const yearlyStats = useMemo(() => {
    const stats = years.slice(0, 5).map((year) => ({
      year,
      count: activities.filter((item) => getYear(item.activityDate) === year).length,
    })).reverse();
    return stats;
  }, [activities, years]);
  const maxYearCount = Math.max(1, ...yearlyStats.map((item) => item.count));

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

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={Activity} label="กิจกรรมที่จัดขึ้น" value={yearActivities.length.toLocaleString("th-TH")} note="รายการกิจกรรมที่เผยแพร่สู่สาธารณะ" />
            <MetricCard icon={Users} label="ผู้เข้าร่วมสะสม" value={totalParticipants.toLocaleString("th-TH")} note="คน-ครั้ง · จากข้อมูลที่ระบุไว้" />
            <MetricCard icon={MapPin} label="พื้นที่ดำเนินงาน" value={locations.toLocaleString("th-TH")} note="พื้นที่ที่ปรากฏในกิจกรรม" />
            <MetricCard icon={CalendarDays} label="ปีที่ดำเนินงาน" value={new Set(yearActivities.map((item) => getYear(item.activityDate)).filter(Boolean)).size.toLocaleString("th-TH")} note="ปีที่มีกิจกรรมเผยแพร่" />
          </div>

          <section className="mt-4 rounded-3xl border border-[#DCE9E1] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="evaluation-summary-title">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A97835]">PUBLIC EVALUATION INSIGHTS</p>
                <h3 id="evaluation-summary-title" className="mt-1 text-xl font-black text-[#123B63]">ผลการประเมินจากผู้เข้าร่วม</h3>
                <p className="mt-1 text-sm text-slate-500">สรุปคะแนนจากแบบประเมินจริงของกิจกรรมที่เผยแพร่</p>
              </div>
              <div className="rounded-2xl bg-[#EAF3EF] px-5 py-3 sm:min-w-48">
                <p className="text-xs font-semibold text-slate-500">คะแนนเฉลี่ยความพึงพอใจ</p>
                {averageEvaluationScore !== null ? (
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-3xl font-black tabular-nums text-[#27866B]">{averageEvaluationScore.toFixed(2)}</span>
                    <span className="text-sm text-slate-500">/ 5.00</span>
                  </div>
                ) : <p className="mt-1 text-sm font-bold text-slate-500">ยังไม่มีข้อมูล</p>}
                <p className="mt-1 text-xs text-slate-500">{evaluationResponseCount.toLocaleString("th-TH")} แบบประเมิน</p>
              </div>
            </div>
            {sectionStats.length > 0 ? (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {sectionStats.map((section) => (
                  <div key={section.key}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold text-slate-700">{section.label}</span>
                      <span className="shrink-0 font-bold tabular-nums text-[#123B63]">{section.averageScore.toFixed(2)} / 5</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#27866B]" style={{ width: `${Math.min(100, (section.averageScore / 5) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-5 rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">
                ยังไม่มีผลประเมินที่เผยแพร่ได้สำหรับตัวกรองนี้
              </p>
            )}
            <p className="mt-4 text-xs text-slate-400">แสดงเฉพาะผลรวมที่มีผู้ตอบอย่างน้อย 5 คนต่อกิจกรรม/หัวข้อ และไม่เปิดเผยคำตอบรายบุคคล</p>
          </section>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_0.85fr]">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="yearly-activity-title">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 id="yearly-activity-title" className="font-black text-[#123B63]">จำนวนกิจกรรมรายปี</h3>
                  <p className="mt-1 text-xs text-slate-500">แสดงไม่เกิน 5 ปีล่าสุดที่มีข้อมูล</p>
                </div>
                <BarChart3 className="h-5 w-5 text-[#1677A8]" />
              </div>
              {yearlyStats.length ? (
                <div className="mt-6 flex h-40 items-end gap-3 sm:gap-5">
                  {yearlyStats.map((item) => (
                    <div key={item.year} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-xs font-bold tabular-nums text-[#123B63]">{item.count}</span>
                      <div className="flex h-28 w-full items-end overflow-hidden rounded-t-lg bg-slate-100">
                        <div
                          className="w-full rounded-t-lg bg-[#27866B] transition-all"
                          style={{ height: `${Math.max(6, (item.count / maxYearCount) * 100)}%` }}
                          role="img"
                          aria-label={`${item.year} จำนวน ${item.count} กิจกรรม`}
                        />
                      </div>
                      <span className="text-xs text-slate-500">{item.year}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyDashboardMessage text="ยังไม่มีข้อมูลกิจกรรมสำหรับแสดงกราฟ" />
              )}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-[#F5F8F6] p-5 sm:p-6" aria-labelledby="impact-note-title">
              <div className="flex items-center gap-2 text-[#27866B]">
                <TrendingUp className="h-5 w-5" />
                <h3 id="impact-note-title" className="font-black text-[#123B63]">ข้อมูลเพื่อสาธารณะ</h3>
              </div>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Dashboard นี้รวบรวมข้อมูลจากกิจกรรมที่ได้รับการเผยแพร่ เพื่อให้ผู้สนใจติดตามการทำงานร่วมกับชุมชนได้อย่างโปร่งใส
              </p>
              <div className="mt-4 rounded-2xl border border-[#DCE9E1] bg-white p-4">
                <p className="text-xs font-semibold text-slate-500">ขอบเขตข้อมูล</p>
                <p className="mt-1 text-sm font-bold text-[#123B63]">เฉพาะกิจกรรมที่เผยแพร่แล้ว</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">ไม่มีข้อมูลส่วนบุคคลหรือคำตอบแบบประเมินรายบุคคล</p>
              </div>
            </section>
          </div>
        </section>

        <section aria-labelledby="activity-list-title">
          <div className="mb-5 flex flex-col gap-4 border-t border-slate-200 pt-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A97835]">ACTIVITY ARCHIVE</p>
              <h2 id="activity-list-title" className="mt-1 text-2xl font-black text-[#123B63]">กิจกรรมทั้งหมด</h2>
              <p className="mt-1 text-sm text-slate-500">พบ {filtered.length.toLocaleString("th-TH")} จาก {yearActivities.length.toLocaleString("th-TH")} กิจกรรม</p>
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

function sectionLabel(key: string) {
  const labels: Record<string, string> = {
    opening: "การเปิดกิจกรรม",
    learning: "การเรียนรู้",
    learning_room: "ฐานการเรียนรู้ห้องครั่ง",
    outcomes: "ผลลัพธ์การเรียนรู้",
    satisfaction_content: "เนื้อหาและสาระ",
    satisfaction_management: "การบริหารจัดการ",
    satisfaction_overall: "ภาพรวมกิจกรรม",
    satisfaction_practice: "การนำไปใช้ประโยชน์",
  };
  return labels[key] ?? key;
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
        <div className="mt-4 space-y-2 text-xs text-slate-500">
          <div className="flex gap-2"><CalendarDays className="h-4 w-4 shrink-0" />{formatDate(activity.activityDate)}</div>
          <div className="flex gap-2"><MapPin className="h-4 w-4 shrink-0" />{activity.location || "ไม่ได้ระบุพื้นที่"}</div>
          {activity.participantCount !== undefined && (
            <div className="flex gap-2"><Users className="h-4 w-4 shrink-0" />ผู้เข้าร่วม {activity.participantCount.toLocaleString()} คน</div>
          )}
        </div>
        {activity.surveySummary ? (
          <div className="mt-5 flex items-center justify-between rounded-2xl border border-[#DCE9E1] bg-[#F5F8F6] px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-slate-500">คะแนนประเมินเฉลี่ย</p>
              <p className="mt-0.5 text-xs text-slate-500">{activity.surveySummary.responseCount.toLocaleString("th-TH")} แบบประเมิน</p>
            </div>
            <p className="text-2xl font-black tabular-nums text-[#27866B]">{activity.surveySummary.averageScore.toFixed(2)}<span className="ml-1 text-xs font-semibold text-slate-400">/ 5</span></p>
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-400">ยังไม่มีข้อมูลผลประเมินที่เผยแพร่</p>
        )}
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
