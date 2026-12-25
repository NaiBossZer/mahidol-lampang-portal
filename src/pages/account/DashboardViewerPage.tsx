import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity, ArrowUpRight, BarChart3, CalendarDays, ChevronRight, ClipboardList,
  ExternalLink, Home, LogOut, Menu, RefreshCw, Search, ShieldCheck, Users, X,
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
const navClass = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors";

export function DashboardViewerPage() {
  const navigate = useNavigate();
  const [activities, setActivities] = useState<SocialActivity[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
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

  async function logout() {
    try { await fetch("/api/auth/logout", { method: "POST", credentials: "include" }); }
    finally { navigate("/account/login", { replace: true }); }
  }

  const visibleActivities = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("th-TH");
    if (!term) return activities;
    return activities.filter(item => item.title.toLocaleLowerCase("th-TH").includes(term)
      || (item.summary ?? "").toLocaleLowerCase("th-TH").includes(term));
  }, [activities, query]);
  const rankedOutcomes = useMemo(() => [...outcomes.activities]
    .filter(item => item.averageScore !== null)
    .sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0)), [outcomes.activities]);
  const maxScore = Math.max(5, ...rankedOutcomes.map(item => item.averageScore ?? 0));

  const sidebar = (
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-[270px] flex-col bg-[#0c2340] text-white shadow-2xl transition-transform duration-300 lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-5">
        <Link to="/viewer/dashboard" className="flex min-w-0 items-center gap-3">
          <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="h-10 w-10 rounded-lg bg-white object-contain" />
          <span className="min-w-0"><span className="block truncate text-[13px] font-bold">งานพันธกิจเพื่อสังคม</span><span className="mt-0.5 block text-[10px] text-slate-400">MAHIDOL UNIVERSITY · LAMPANG</span></span>
        </Link>
        <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden" aria-label="ปิดเมนู"><X size={18}/></button>
      </div>
      <div className="px-5 pb-2 pt-6 text-[10px] font-bold tracking-[.18em] text-slate-500">VIEWER WORKSPACE</div>
      <nav className="space-y-1 px-3">
        <Link to="/viewer/dashboard" onClick={() => setMobileOpen(false)} className={`${navClass} bg-[#173b64] text-white`}><BarChart3 size={18} className="text-amber-400"/>ภาพรวม Dashboard</Link>
        <Link to="/activities" onClick={() => setMobileOpen(false)} className={`${navClass} text-slate-300 hover:bg-white/10 hover:text-white`}><Activity size={18}/>กิจกรรมที่เผยแพร่</Link>
        <a href="#outcomes" onClick={() => setMobileOpen(false)} className={`${navClass} text-slate-300 hover:bg-white/10 hover:text-white`}><ClipboardList size={18}/>รายงานผลสัมฤทธิ์</a>
      </nav>
      <div className="mx-5 my-5 border-t border-white/10"/>
      <div className="px-5 text-[10px] font-bold tracking-[.18em] text-slate-500">ACCESS SCOPE</div>
      <div className="mx-3 mt-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300"><ShieldCheck size={15}/>สิทธิ์ Viewer</div>
        <p className="mt-2 text-[11px] leading-5 text-slate-300">แสดงเฉพาะข้อมูลกิจกรรมและผลสรุปที่ได้รับการเผยแพร่</p>
      </div>
      <div className="mt-auto border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#d7b56d] text-sm font-bold text-[#0c2340]">{(name || "V").trim().charAt(0)}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{name || "สมาชิก Viewer"}</p><p className="mt-0.5 text-[10px] text-slate-400">Viewer · Read only</p></div>
        </div>
        <button onClick={logout} className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-400 transition hover:bg-white/10 hover:text-white"><LogOut size={15}/>ออกจากระบบ</button>
      </div>
    </aside>
  );

  return <div className="min-h-screen bg-[#f4f6fa] text-slate-800">
    {mobileOpen && <button aria-label="ปิดเมนู" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"/>}
    {sidebar}
    <div className="min-h-screen lg:pl-[270px]">
      <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="เปิดเมนู"><Menu size={20}/></button>
          <div className="min-w-0"><p className="hidden text-[10px] font-semibold tracking-wide text-slate-400 sm:block">VIEWER / OVERVIEW</p><h1 className="truncate text-sm font-bold text-slate-800 sm:text-base">รายงานผลสัมฤทธิ์ &amp; สถิติ</h1></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden max-w-[190px] truncate text-xs font-medium text-slate-600 md:block">{name || "สมาชิก Viewer"}</span>
          <span className="hidden rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-700 sm:inline-flex">VIEWER ACCESS</span>
          <button onClick={() => void load(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""}/><span className="hidden sm:inline">รีเฟรช</span></button>
          <a href="/" className="hidden items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-sky-700 md:inline-flex">เว็บไซต์หลัก <ExternalLink size={13}/></a>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 xl:p-8">
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#102f50] via-[#16456d] to-[#1b5577] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-8">
          <div className="relative z-10 max-w-3xl"><p className="text-[10px] font-bold tracking-[.22em] text-sky-200">SOCIAL ENGAGEMENT · MAHIDOL UNIVERSITY</p><h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">ภาพรวมพันธกิจเพื่อสังคม</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100/90">ติดตามภาพรวมกิจกรรม ผลการประเมิน และผลสัมฤทธิ์จากข้อมูลที่ได้รับการเผยแพร่</p></div>
          <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border-[34px] border-white/5"/><div className="pointer-events-none absolute -bottom-36 right-36 h-64 w-64 rounded-full border-[30px] border-white/5"/>
        </section>

        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}

        <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {[
            { label: "กิจกรรมที่เผยแพร่", value: loading ? "…" : number(outcomes.publishedActivityCount || activities.length), unit: "กิจกรรม", icon: <Activity size={19}/>, tone: "bg-sky-50 text-sky-700" },
            { label: "ผู้ตอบแบบประเมิน", value: loading ? "…" : number(outcomes.respondents), unit: "รายการตอบ", icon: <Users size={19}/>, tone: "bg-violet-50 text-violet-700" },
            { label: "คะแนนประเมินที่รวบรวม", value: loading ? "…" : number(outcomes.answeredScores), unit: "คะแนน", icon: <ClipboardList size={19}/>, tone: "bg-amber-50 text-amber-700" },
            { label: "คะแนนเฉลี่ยรวม", value: loading ? "…" : score(outcomes.averageScore), unit: outcomes.averageScore == null ? "ยังไม่มีข้อมูล" : "/ 5.00", icon: <BarChart3 size={19}/>, tone: "bg-emerald-50 text-emerald-700" },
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
              <div className="relative grid h-32 w-32 shrink-0 place-items-center rounded-full" style={{background:`conic-gradient(#0e7490 ${Math.min(100,(outcomes.averageScore ?? 0)/5*100)}%, #e8eef4 0)`}}><div className="grid h-[94px] w-[94px] place-items-center rounded-full bg-white text-center"><div><p className="text-2xl font-black text-slate-900">{score(outcomes.averageScore)}</p><p className="text-[9px] font-semibold text-slate-400">คะแนนเฉลี่ย</p></div></div></div>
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
    </div>
  </div>;
}
