import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity, BarChart3, CalendarDays, ChevronRight, ClipboardList,
  RefreshCw, Search, ShieldCheck, Users,
} from "lucide-react";
import { getActivities } from "@/services/socialEngagementApi";
import type { SocialActivity } from "@/data/socialEngagement";

type ViewerActivityOutcome = {
  id: string; slug: string; title: string; respondents: number;
  averageScore: number | null; answeredScores: number;
};
type ViewerDashboardData = {
  publishedActivityCount: number; respondents: number; answeredScores: number;
  averageScore: number | null; activities: ViewerActivityOutcome[];
};
const number = (value: number) => value.toLocaleString("th-TH");
const score = (value: number | null) => value == null ? "—" : value.toFixed(2);

export function DashboardViewerPage() {
  const navigate = useNavigate();
  const [activities, setActivities] = useState<SocialActivity[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [period, setPeriod] = useState("ALL");
  const [year, setYear] = useState("ALL");
  const [quarter, setQuarter] = useState("ALL");
  const [month, setMonth] = useState("ALL");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [outcomes, setOutcomes] = useState<ViewerDashboardData>({
    publishedActivityCount: 0, respondents: 0, answeredScores: 0, averageScore: null, activities: [],
  });

  async function load(silent = false) {
    if (silent) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/viewer/me", { credentials: "include", cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401) { navigate("/account/login", { replace: true }); return; }
      if (!response.ok || !body.data?.dashboardAccess) { navigate("/viewer/status", { replace: true }); return; }
      setName(body.data.profile?.fullName ?? "");
      const [published, outcomeResponse] = await Promise.all([
        getActivities(),
        fetch("/api/viewer/dashboard", { credentials: "include", cache: "no-store" }).then(async response => {
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.success) throw new Error(result.error ?? "โหลดรายงานผลสัมฤทธิ์ไม่สำเร็จ");
          return result.data as ViewerDashboardData;
        }),
      ]);
      setActivities(published);
      setOutcomes(outcomeResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "ไม่สามารถโหลดข้อมูล Dashboard ได้");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { void load(); }, [navigate]);

  const years = useMemo(() => [...new Set(activities
    .map(item => new Date(item.activityDate).getFullYear())
    .filter(value => Number.isFinite(value)))].sort((a, b) => b - a), [activities]);

  const filteredActivities = useMemo(() => activities.filter(item => {
    if (activityFilter !== "ALL" && item.id !== activityFilter) return false;
    const date = new Date(item.activityDate);
    if (!Number.isFinite(date.getTime())) return period === "ALL";
    if (period === "YEAR" && year !== "ALL" && String(date.getFullYear()) !== year) return false;
    if (period === "QUARTER" && quarter !== "ALL") {
      const key = `${date.getFullYear()}-Q${Math.floor(date.getMonth() / 3) + 1}`;
      if (key !== quarter) return false;
    }
    if (period === "MONTH" && month !== "ALL" && item.activityDate.slice(0, 7) !== month) return false;
    const day = item.activityDate.slice(0, 10);
    if (period === "CUSTOM" && ((from && day < from) || (to && day > to))) return false;
    return true;
  }), [activities, activityFilter, period, year, quarter, month, from, to]);

  const visibleActivities = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("th-TH");
    return filteredActivities.filter(item => !term
      || item.title.toLocaleLowerCase("th-TH").includes(term)
      || (item.summary ?? "").toLocaleLowerCase("th-TH").includes(term));
  }, [filteredActivities, query]);

  const visibleIds = useMemo(() => new Set(filteredActivities.map(item => item.id)), [filteredActivities]);
  const rankedOutcomes = useMemo(() => outcomes.activities
    .filter(item => visibleIds.has(item.id) && item.averageScore !== null)
    .sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0)), [outcomes.activities, visibleIds]);
  const filteredStats = useMemo(() => {
    const selected = outcomes.activities.filter(item => visibleIds.has(item.id));
    const respondents = selected.reduce((sum, item) => sum + (item.respondents || 0), 0);
    const answeredScores = selected.reduce((sum, item) => sum + (item.answeredScores || 0), 0);
    const weightedTotal = selected.reduce((sum, item) => sum + (item.averageScore ?? 0) * (item.answeredScores || 0), 0);
    return {
      publishedActivityCount: filteredActivities.length,
      respondents,
      answeredScores,
      averageScore: answeredScores > 0 ? weightedTotal / answeredScores : null,
    };
  }, [outcomes.activities, visibleIds, filteredActivities.length]);
  const maxScore = Math.max(5, ...rankedOutcomes.map(item => item.averageScore ?? 0));

  function resetFilters() {
    setActivityFilter("ALL");
    setPeriod("ALL");
    setYear("ALL");
    setQuarter("ALL");
    setMonth("ALL");
    setFrom("");
    setTo("");
    setQuery("");
  }

  return <div className="min-h-screen bg-[#ffffff] text-slate-800">
      <header className="flex min-h-[64px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
        <div className="min-w-0"><p className="text-[10px] font-semibold tracking-[.14em] text-sky-800">MAHIDOL UNIVERSITY · LAMPANG CAMPUS</p><h1 className="mt-1 truncate text-base font-bold text-slate-900">รายงานผลสัมฤทธิ์ &amp; สถิติ</h1></div>
        <div className="flex items-center gap-3"><span className="hidden max-w-[190px] truncate text-xs font-medium text-slate-600 sm:block">{name || "สมาชิก Viewer"}</span><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-700">VIEWER · READ ONLY</span><button onClick={() => void load(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/><span className="hidden sm:inline">รีเฟรช</span></button></div>
      </header>
      <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6 xl:p-7">


        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-bold text-slate-900">ตัวกรองรายงาน</h2><p className="mt-0.5 text-[11px] text-slate-500">เลือกช่วงเวลาและกิจกรรมเพื่อปรับข้อมูลสถิติ</p></div><button onClick={resetFilters} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">ล้างตัวกรอง</button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-slate-600">กิจกรรม<select value={activityFilter} onChange={e=>setActivityFilter(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทุกกิจกรรม</option>{activities.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
            <label className="text-xs font-medium text-slate-600">ช่วงเวลา<select value={period} onChange={e=>{setPeriod(e.target.value);setYear("ALL");setQuarter("ALL");setMonth("ALL");setFrom("");setTo("");}} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทั้งหมด</option><option value="YEAR">รายปี</option><option value="QUARTER">รายไตรมาส</option><option value="MONTH">รายเดือน</option><option value="CUSTOM">กำหนดเอง</option></select></label>
            {period==="YEAR" && <label className="text-xs font-medium text-slate-600">ปี<select value={year} onChange={e=>setYear(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทุกปี</option>{years.map(y=><option key={y} value={String(y)}>{y+543}</option>)}</select></label>}
            {period==="QUARTER" && <label className="text-xs font-medium text-slate-600">ไตรมาส<select value={quarter} onChange={e=>setQuarter(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทุกไตรมาส</option>{[...new Set(activities.map(a=>{const d=new Date(a.activityDate);return `${d.getFullYear()}-Q${Math.floor(d.getMonth()/3)+1}`}))].sort().reverse().map(q=><option key={q} value={q}>{q.replace("Q","ไตรมาส ")} </option>)}</select></label>}
            {period==="MONTH" && <label className="text-xs font-medium text-slate-600">เดือน<select value={month} onChange={e=>setMonth(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทุกเดือน</option>{[...new Set(activities.map(a=>a.activityDate.slice(0,7)))].sort().reverse().map(m=><option key={m} value={m}>{m}</option>)}</select></label>}
            {period==="CUSTOM" && <><label className="text-xs font-medium text-slate-600">ตั้งแต่วันที่<input type="date" value={from} onChange={e=>setFrom(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"/></label><label className="text-xs font-medium text-slate-600">ถึงวันที่<input type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"/></label></>}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">กำลังแสดง {number(visibleActivities.length)} จาก {number(activities.length)} กิจกรรมที่เผยแพร่</p>
        </section>
        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

        <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {[
            { label: "กิจกรรมที่เผยแพร่", value: loading ? "…" : number(filteredStats.publishedActivityCount), unit: "กิจกรรม", icon: <Activity size={19}/>, tone: "bg-sky-50 text-sky-700" },
            { label: "ผู้ตอบแบบประเมิน", value: loading ? "…" : number(filteredStats.respondents), unit: "รายการตอบ", icon: <Users size={19}/>, tone: "bg-violet-50 text-violet-700" },
            { label: "คะแนนประเมินที่รวบรวม", value: loading ? "…" : number(filteredStats.answeredScores), unit: "คะแนน", icon: <ClipboardList size={19}/>, tone: "bg-amber-50 text-amber-700" },
            { label: "คะแนนเฉลี่ยรวม", value: loading ? "…" : score(filteredStats.averageScore), unit: outcomes.averageScore == null ? "ยังไม่มีข้อมูล" : "/ 5.00", icon: <BarChart3 size={19}/>, tone: "bg-emerald-50 text-emerald-700" },
          ].map((item, index) => <article key={item.label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,.03)]">
            <div className="flex items-start justify-between"><p className="text-xs font-semibold text-slate-500">{item.label}</p><span className={`grid h-10 w-10 place-items-center rounded-xl ${item.tone}`}>{item.icon}</span></div>
            <div className="mt-4 flex items-baseline gap-2"><span className="text-3xl font-black tracking-tight text-slate-900">{item.value}</span><span className="text-[11px] font-medium text-slate-400">{item.unit}</span></div>
            <div className="mt-4 h-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${["bg-sky-500","bg-violet-500","bg-amber-500","bg-emerald-500"][index]}`} style={{width: loading ? "18%" : "100%"}}/></div>
          </article>)}
        </section>

        <section id="outcomes" className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,.85fr)]">
          <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,.03)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.16em] text-slate-400">PUBLISHED OUTCOMES</p><h3 className="mt-1 text-base font-bold text-slate-900">ผลการประเมินรายกิจกรรม</h3><p className="mt-1 text-xs text-slate-500">เปรียบเทียบคะแนนเฉลี่ยจากผลประเมินที่เปิดเผย</p></div><span className="rounded-lg bg-slate-50 px-3 py-2 text-[10px] font-semibold text-slate-500">คะแนนเต็ม 5.00</span></div>
            {loading ? <div className="space-y-5 py-8">{[1,2,3,4].map(i=><div key={i} className="h-7 animate-pulse rounded-lg bg-slate-100"/>)}</div> : rankedOutcomes.length ? <div className="mt-7 space-y-5">{rankedOutcomes.slice(0,8).map(item => <div key={item.id}><div className="mb-2 flex items-start justify-between gap-3"><p className="min-w-0 text-xs font-semibold leading-5 text-slate-700">{item.title}</p><span className="shrink-0 text-sm font-black tabular-nums text-emerald-700">{score(item.averageScore)}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500" style={{width:`${Math.min(100,((item.averageScore ?? 0)/maxScore)*100)}%`}}/></div><p className="mt-1.5 text-[10px] text-slate-400">ผู้ตอบ {number(item.respondents)} ราย · {number(item.answeredScores)} คะแนน</p></div>)}</div> : <div className="py-12 text-center"><BarChart3 className="mx-auto text-slate-300" size={30}/><p className="mt-3 text-sm font-semibold text-slate-600">ยังไม่มีผลประเมินที่เผยแพร่</p><p className="mt-1 text-xs text-slate-400">เมื่อมีข้อมูลสรุป ระบบจะแสดงผลในส่วนนี้</p></div>}
          </article>
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,.03)] sm:p-6">
            <p className="text-[10px] font-bold tracking-[.16em] text-slate-400">PUBLIC DATA SUMMARY</p><h3 className="mt-1 text-base font-bold text-slate-900">สรุปข้อมูลที่เผยแพร่</h3>
            <div className="mt-6 flex items-center gap-4">
              <div className="relative grid h-32 w-32 shrink-0 place-items-center rounded-full" style={{background:`conic-gradient(#0e7490 ${Math.min(100,(filteredStats.averageScore ?? 0)/5*100)}%, #e8eef4 0)`}}><div className="grid h-[94px] w-[94px] place-items-center rounded-full bg-white text-center"><div><p className="text-2xl font-black text-slate-900">{score(outcomes.averageScore)}</p><p className="text-[9px] font-semibold text-slate-400">คะแนนเฉลี่ย</p></div></div></div>
              <div className="min-w-0 space-y-3"><div><p className="text-[10px] text-slate-400">กิจกรรมสาธารณะ</p><p className="text-lg font-black text-slate-800">{loading ? "…" : number(outcomes.publishedActivityCount || activities.length)}</p></div><div><p className="text-[10px] text-slate-400">จำนวนผู้ตอบแบบประเมิน*</p><p className="text-lg font-black text-slate-800">{loading ? "…" : number(outcomes.respondents)}</p></div></div>
            </div>
            <div className="mt-6 rounded-xl bg-slate-50 p-3.5"><p className="flex items-center gap-2 text-xs font-bold text-slate-700"><ShieldCheck size={15} className="text-emerald-600"/>ข้อมูลสำหรับ Viewer</p><p className="mt-1.5 text-[11px] leading-5 text-slate-500">แสดงข้อมูลสรุปในระดับกิจกรรมเท่านั้น ไม่มีข้อมูลคำตอบหรือข้อมูลส่วนบุคคลของผู้ประเมิน</p></div>
            <p className="mt-3 text-[10px] leading-4 text-slate-400">*นับจำนวนรายการตอบแบบประเมินรวมในแต่ละกิจกรรม ไม่ใช่จำนวนบุคคลที่ไม่ซ้ำกัน</p>
          </article>
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.16em] text-slate-400">PUBLISHED ACTIVITIES</p><h3 className="mt-1 text-base font-bold text-slate-900">กิจกรรมที่เผยแพร่แล้ว</h3><p className="mt-1 text-xs text-slate-500">เลือกดูรายละเอียดกิจกรรมที่เปิดเผยต่อสาธารณะ</p></div><div className="relative w-full sm:w-72"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ค้นหาชื่อกิจกรรม..." className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100"/></div></div>
          {loading ? <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">{[1,2,3].map(i=><div key={i} className="h-72 animate-pulse rounded-2xl bg-white"/>)}</div> : visibleActivities.length ? <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">{visibleActivities.map(item=><article key={item.id} className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,.03)] transition hover:-translate-y-0.5 hover:shadow-md"><div className="relative h-44 overflow-hidden bg-slate-100"><img src={item.featuredImage} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"/><span className="absolute left-3 top-3 rounded-full border border-white/30 bg-slate-950/65 px-2.5 py-1 text-[9px] font-bold text-white backdrop-blur">เผยแพร่แล้ว</span></div><div className="p-5"><h4 className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-slate-800">{item.title}</h4><p className="mt-2 line-clamp-3 min-h-[60px] text-xs leading-5 text-slate-500">{item.summary}</p><div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3"><span className="inline-flex items-center gap-1.5 text-[10px] text-slate-400"><CalendarDays size={13}/>กิจกรรมสาธารณะ</span><Link to={`/activities/${item.slug}`} className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:text-sky-900">รายละเอียด <ChevronRight size={14}/></Link></div></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">ไม่พบกิจกรรมที่ตรงกับคำค้นหา</div>}
        </section>
        <footer className="flex flex-col gap-2 border-t border-slate-200 pt-5 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between"><span>© 2026 งานพันธกิจเพื่อสังคม คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ มหาวิทยาลัยมหิดล</span><span className="inline-flex items-center gap-1"><ShieldCheck size={12}/> Viewer · Read-only dashboard</span></footer>
      </main>
  </div>;
}
