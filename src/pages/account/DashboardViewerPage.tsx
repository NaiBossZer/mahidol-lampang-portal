import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity, BarChart3, ClipboardList, Download, Printer, RefreshCw, ShieldCheck, Users,
} from "lucide-react";

type ViewerQuestionScore = {
  questionId: string; sectionKey: string; orderIndex: number; label: string;
  answeredScores: number; averageScore: number | null;
};
type ViewerActivityOutcome = {
  id: string; slug: string; title: string; activityDate: string; featuredImage?: string | null; respondents: number;
  averageScore: number | null; answeredScores: number;
  sections: Array<{ sectionKey: string; questionCount: number; answeredScores: number; averageScore: number | null }>;
  questionScores: ViewerQuestionScore[];
};
type ViewerDashboardData = {
  publishedActivityCount: number; respondents: number; answeredScores: number;
  averageScore: number | null; activities: ViewerActivityOutcome[];
};
const number = (value: number) => value.toLocaleString("th-TH");
const score = (value: number | null) => value == null ? "—" : value.toFixed(2);

export function DashboardViewerPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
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
      const outcomeResponse = await fetch("/api/viewer/dashboard", { credentials: "include", cache: "no-store" }).then(async response => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.error ?? "โหลดรายงานผลสัมฤทธิ์ไม่สำเร็จ");
        return result.data as ViewerDashboardData;
      });
      setOutcomes(outcomeResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "ไม่สามารถโหลดข้อมูล Dashboard ได้");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => { void load(); }, [navigate]);

  const years = useMemo(() => [...new Set(outcomes.activities
    .map(item => new Date(item.activityDate).getFullYear())
    .filter(value => Number.isFinite(value)))].sort((a, b) => b - a), [outcomes.activities]);

  const filteredActivities = useMemo(() => outcomes.activities.filter(item => {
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
  }), [outcomes.activities, activityFilter, period, year, quarter, month, from, to]);

  const filteredStats = useMemo(() => {
    const selected = filteredActivities;
    const respondents = selected.reduce((sum, item) => sum + (item.respondents || 0), 0);
    const answeredScores = selected.reduce((sum, item) => sum + (item.answeredScores || 0), 0);
    const weightedTotal = selected.reduce((sum, item) => sum + (item.averageScore ?? 0) * (item.answeredScores || 0), 0);
    return {
      publishedActivityCount: selected.length,
      respondents,
      answeredScores,
      averageScore: answeredScores > 0 ? weightedTotal / answeredScores : null,
    };
  }, [filteredActivities]);

  const sectionRows = useMemo(() => {
    const groups = new Map<string, { key: string; count: number; weightedTotal: number; answers: number }>();
    for (const activity of filteredActivities) {
      for (const section of activity.sections ?? []) {
        if (section.averageScore == null || section.answeredScores <= 0) continue;
        const current = groups.get(section.sectionKey) ?? { key: section.sectionKey, count: 0, weightedTotal: 0, answers: 0 };
        current.count += 1;
        current.weightedTotal += section.averageScore * section.answeredScores;
        current.answers += section.answeredScores;
        groups.set(section.sectionKey, current);
      }
    }
    return [...groups.values()].map(item => ({
      ...item,
      averageScore: item.answers ? item.weightedTotal / item.answers : 0,
    })).sort((a, b) => b.averageScore - a.averageScore);
  }, [filteredActivities]);

  const activityScoreRows = useMemo(() => filteredActivities
    .filter(item => item.averageScore != null && item.answeredScores > 0)
    .sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0)), [filteredActivities]);

  const sectionLabels: Record<string, string> = {
    satisfaction_content: "เนื้อหาและวิทยากร",
    satisfaction_practice: "กิจกรรมและการฝึกปฏิบัติ",
    satisfaction_management: "การบริหารจัดการ",
    satisfaction_overall: "ความพึงพอใจโดยภาพรวม",
    general: "ทั่วไป",
  };

  const questionRows = useMemo(() => filteredActivities.flatMap(activity =>
    activity.questionScores
      .filter(item => item.averageScore !== null && item.label.trim())
      .map(item => ({ ...item, activityId: activity.id, activityTitle: activity.title })),
  ).sort((a, b) => a.activityTitle.localeCompare(b.activityTitle, "th") || a.orderIndex - b.orderIndex),
  [filteredActivities]);

  const rankedQuestionRows = useMemo(() => [...questionRows].sort(
    (a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0),
  ), [questionRows]);
  const highestQuestion = rankedQuestionRows[0] ?? null;
  const lowestQuestion = rankedQuestionRows.length ? rankedQuestionRows[rankedQuestionRows.length - 1] : null;
  const sectionQuestionGroups = useMemo(() => {
    const groups = new Map<string, typeof questionRows>();
    for (const item of questionRows) {
      const current = groups.get(item.sectionKey) ?? [];
      current.push(item);
      groups.set(item.sectionKey, current);
    }
    return [...groups.entries()].map(([key, items]) => ({
      key,
      title: sectionLabels[key] ?? key,
      items: [...items].sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0)),
    }));
  }, [questionRows]);

  const escapeCsv = (value: unknown) => {
    const text = String(value ?? "");
    return '"' + text.replace(/"/g, '""') + '"';
  };

  function exportReportCsv() {
    const rows = [
      ["กิจกรรม", "วันที่จัดกิจกรรม", "หมวดประเมิน", "หัวข้อประเมิน", "จำนวนคำตอบ", "คะแนนเฉลี่ย (เต็ม 5)"],
      ...questionRows.map(item => [
        item.activityTitle,
        filteredActivities.find(activity => activity.id === item.activityId)?.activityDate ?? "",
        sectionLabels[item.sectionKey] ?? item.sectionKey,
        item.label,
        item.answeredScores,
        item.averageScore == null ? "" : item.averageScore.toFixed(2),
      ]),
    ];
    const csv = "\uFEFF" + rows.map(row => row.map(escapeCsv).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `Mahidol_Viewer_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function printReport() {
    const printWindow = window.open("", "_blank", "width=1100,height=850");
    if (!printWindow) { window.print(); return; }
    const safe = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[char] ?? char));
    const imageCards = filteredActivities.filter(item => item.featuredImage).map(item =>
      `<figure><img src="${safe(item.featuredImage)}" alt="${safe(item.title)}"><figcaption>${safe(item.title)}</figcaption></figure>`
    ).join("");
    const rows = questionRows.map(item =>
      `<tr><td>${safe(item.activityTitle)}</td><td>${safe(sectionLabels[item.sectionKey] ?? item.sectionKey)}</td><td>${safe(item.label)}</td><td>${number(item.answeredScores)}</td><td>${score(item.averageScore)}</td></tr>`
    ).join("");
    printWindow.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงานผลสัมฤทธิ์ Viewer</title>
      <style>body{font-family:Arial,sans-serif;color:#172033;margin:28px}h1{font-size:20px}p{color:#64748b;font-size:12px}.summary{display:flex;gap:24px;margin:20px 0;padding:14px;background:#f8fafc}.summary strong{display:block;font-size:20px} .photos{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:16px 0}.photos img{width:100%;height:130px;object-fit:cover;border-radius:8px}.photos figure{margin:0}.photos figcaption{font-size:11px;margin-top:4px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{padding:8px;border-bottom:1px solid #e2e8f0;text-align:left}th{background:#f1f5f9}@media print{body{margin:12mm}}</style></head><body>
      <h1>รายงานผลสัมฤทธิ์และแบบประเมินความพึงพอใจ</h1><p>งานพันธกิจเพื่อสังคม คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ มหาวิทยาลัยมหิดล</p>
      <div class="summary"><div>กิจกรรมเผยแพร่<strong>${number(filteredStats.publishedActivityCount)}</strong></div><div>ผู้ตอบแบบประเมิน<strong>${number(filteredStats.respondents)}</strong></div><div>คะแนนรวม<strong>${number(filteredStats.answeredScores)}</strong></div><div>คะแนนเฉลี่ย<strong>${score(filteredStats.averageScore)} / 5</strong></div></div>
      ${imageCards ? "<h2>ภาพกิจกรรม</h2><div class='photos'>" + imageCards + "</div>" : ""}
      <h2>คะแนนประเมินรายข้อ</h2><table><thead><tr><th>กิจกรรม</th><th>หมวดประเมิน</th><th>หัวข้อประเมิน</th><th>คำตอบ</th><th>เฉลี่ย / 5</th></tr></thead><tbody>${rows || "<tr><td colspan='5'>ไม่มีข้อมูล</td></tr>"}</tbody></table>
      <p>แสดงเฉพาะข้อมูลสรุปที่เผยแพร่ ไม่แสดงข้อมูลผู้ตอบรายบุคคล · พิมพ์เมื่อ ${new Date().toLocaleString("th-TH")}</p></body></html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 350);
  }

  function resetFilters() {
    setActivityFilter("ALL");
    setPeriod("ALL");
    setYear("ALL");
    setQuarter("ALL");
    setMonth("ALL");
    setFrom("");
    setTo("");
  }

  return <div className="min-h-screen bg-white text-slate-800 antialiased">
      <main className="mx-auto w-full max-w-[1440px] space-y-2.5 p-4 pb-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[20px] font-bold tracking-tight text-slate-900">รายงานผลสัมฤทธิ์และแบบประเมินความพึงพอใจ (Performance &amp; Satisfaction Dashboard)</h1>
              <span className="rounded-full border border-sky-200 bg-sky-100 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">Viewer Dashboard</span>
            </div>
            <p className="mt-0.5 text-[12px] text-slate-500">งานพันธกิจเพื่อสังคม คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ มหาวิทยาลัยมหิดล</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-right text-[10px] text-slate-400 sm:block"><span className="block">เข้าสู่ระบบในนาม</span><span className="font-medium text-slate-600">{name || "สมาชิก Viewer"}</span></span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1.5 text-[10px] font-bold text-emerald-700">READ ONLY</span>
            <button type="button" onClick={() => void load(true)} disabled={refreshing} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 shadow-xs hover:bg-slate-50 disabled:opacity-50" title="รีเฟรชข้อมูล"><RefreshCw size={16} className={refreshing ? "animate-spin" : ""}/></button>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={exportReportCsv} disabled={!questionRows.length} className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"><Download size={15}/>ส่งออก CSV</button>
          <button type="button" onClick={printReport} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"><Printer size={15}/>พิมพ์ / บันทึก PDF</button>
        </div>
        <section className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="flex items-center gap-2 text-[14px] font-bold text-slate-900"><BarChart3 size={16} className="text-sky-600"/>ตัวกรองรายงาน (Report Filters)</h2><p className="mt-0.5 text-[11px] text-slate-500">เลือกช่วงเวลาและกิจกรรมเพื่อปรับข้อมูลสถิติ</p></div><button onClick={resetFilters} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">ล้างตัวกรอง</button></div>
          <div className="grid grid-cols-1 gap-2.5 text-[12px] sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-xs font-medium text-slate-600">กิจกรรม<select value={activityFilter} onChange={e=>setActivityFilter(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs"><option value="ALL">ทุกกิจกรรม</option>{outcomes.activities.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
            <label className="text-xs font-medium text-slate-600">ช่วงเวลา<select value={period} onChange={e=>{setPeriod(e.target.value);setYear("ALL");setQuarter("ALL");setMonth("ALL");setFrom("");setTo("");}} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทั้งหมด</option><option value="YEAR">รายปี</option><option value="QUARTER">รายไตรมาส</option><option value="MONTH">รายเดือน</option><option value="CUSTOM">กำหนดเอง</option></select></label>
            {period==="YEAR" && <label className="text-xs font-medium text-slate-600">ปี<select value={year} onChange={e=>setYear(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทุกปี</option>{years.map(y=><option key={y} value={String(y)}>{y+543}</option>)}</select></label>}
            {period==="QUARTER" && <label className="text-xs font-medium text-slate-600">ไตรมาส<select value={quarter} onChange={e=>setQuarter(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทุกไตรมาส</option>{[...new Set(outcomes.activities.map(a=>{const d=new Date(a.activityDate);return `${d.getFullYear()}-Q${Math.floor(d.getMonth()/3)+1}`}))].sort().reverse().map(q=><option key={q} value={q}>{q.replace("Q","ไตรมาส ")} </option>)}</select></label>}
            {period==="MONTH" && <label className="text-xs font-medium text-slate-600">เดือน<select value={month} onChange={e=>setMonth(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs"><option value="ALL">ทุกเดือน</option>{[...new Set(outcomes.activities.map(a=>a.activityDate.slice(0,7)))].sort().reverse().map(m=><option key={m} value={m}>{m}</option>)}</select></label>}
            {period==="CUSTOM" && <><label className="text-xs font-medium text-slate-600">ตั้งแต่วันที่<input type="date" value={from} onChange={e=>setFrom(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs"/></label><label className="text-xs font-medium text-slate-600">ถึงวันที่<input type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"/></label></>}
          </div>
          <p className="mt-2 text-[10px] text-slate-400">กำลังแสดง {number(filteredActivities.length)} จาก {number(outcomes.activities.length)} กิจกรรมที่เผยแพร่</p>
        </section>
        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-col md:flex-row">
            <div className="h-28 w-full shrink-0 overflow-hidden bg-slate-50 md:h-32 md:w-52">{activityFilter !== "ALL" && filteredActivities.find(item => item.id === activityFilter)?.featuredImage ? <img src={filteredActivities.find(item => item.id === activityFilter)?.featuredImage ?? ""} alt="ภาพกิจกรรม" className="h-full w-full object-cover"/> : activityFilter === "ALL" && filteredActivities.some(item => item.featuredImage) ? <img src={filteredActivities.find(item => item.featuredImage)?.featuredImage ?? ""} alt="ภาพกิจกรรมที่เผยแพร่" className="h-full w-full object-cover"/> : <div className="grid h-full place-items-center text-sky-600"><BarChart3 size={42}/></div>}</div>
            <div className="min-w-0 flex-1 p-3.5">
              <div className="flex flex-wrap items-center gap-1 text-[12px] font-semibold tracking-wide text-sky-700"><span>กิจกรรม</span><span className="text-slate-300">|</span><span className="font-normal text-slate-500">งานพันธกิจเพื่อสังคม มหาวิทยาลัยมหิดล</span></div>
              <h2 className="mt-1 text-[18px] font-bold tracking-tight text-slate-900">{activityFilter === "ALL" ? "รายงานผลสัมฤทธิ์ทั้งหมด" : (filteredActivities.find(item => item.id === activityFilter)?.title ?? "รายงานผลสัมฤทธิ์")}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-slate-600"><span className="inline-flex items-center gap-1.5"><Activity size={15} className="text-slate-400"/>วันที่จัดกิจกรรม: <strong className="font-semibold text-slate-800">{activityFilter === "ALL" ? "รวมตามตัวกรอง" : (filteredActivities.find(item => item.id === activityFilter)?.activityDate || "-")}</strong></span><span className="inline-flex items-center gap-1.5"><Users size={15} className="text-slate-400"/>ผู้ตอบแบบประเมิน: <strong className="font-semibold text-slate-800">{number(filteredStats.respondents)} รายการ</strong></span></div>
            </div>
            <div className="flex min-w-[180px] flex-col justify-center border-t border-slate-100 bg-slate-50 p-3.5 md:border-l md:border-t-0"><p className="text-[11px] text-slate-500">ภาพรวมคะแนน</p><div className="mt-0.5 flex items-baseline gap-2"><span className="text-2xl font-bold text-slate-900">{score(filteredStats.averageScore)}</span><span className="text-[11px] text-slate-400">/ 5.00</span></div><span className="mt-0.5 text-[11px] font-medium text-sky-600">{filteredStats.averageScore == null ? "ยังไม่มีข้อมูล" : filteredStats.averageScore >= 4.5 ? "ระดับดีมาก" : filteredStats.averageScore >= 3.5 ? "ระดับดี" : "ผลประเมินภาพรวม"}</span></div>
          </div>
        </section>
        <section className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          {[
            { label: "กิจกรรมที่เผยแพร่", value: loading ? "…" : number(filteredStats.publishedActivityCount), unit: "กิจกรรม", icon: <Activity size={19}/>, tone: "bg-sky-50 text-sky-700" },
            { label: "ผู้ตอบแบบประเมิน", value: loading ? "…" : number(filteredStats.respondents), unit: "รายการตอบ", icon: <Users size={19}/>, tone: "bg-violet-50 text-violet-700" },
            { label: "คะแนนประเมินที่รวบรวม", value: loading ? "…" : number(filteredStats.answeredScores), unit: "คะแนน", icon: <ClipboardList size={19}/>, tone: "bg-amber-50 text-amber-700" },
            { label: "คะแนนเฉลี่ยรวม", value: loading ? "…" : score(filteredStats.averageScore), unit: filteredStats.averageScore == null ? "ยังไม่มีข้อมูล" : "/ 5.00", icon: <BarChart3 size={19}/>, tone: "bg-emerald-50 text-emerald-700" },
          ].map((item, index) => <article key={item.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between"><p className="text-xs font-semibold text-slate-500">{item.label}</p><span className={`grid h-10 w-10 place-items-center rounded-xl ${item.tone}`}>{item.icon}</span></div>
            <div className="mt-4 flex items-baseline gap-2"><span className="text-3xl font-black tracking-tight text-slate-900">{item.value}</span><span className="text-[11px] font-medium text-slate-400">{item.unit}</span></div>
            <div className="mt-4 h-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${["bg-sky-500","bg-violet-500","bg-amber-500","bg-emerald-500"][index]}`} style={{width: loading ? "18%" : "100%"}}/></div>
          </article>)}
        </section>

        <section className="grid gap-5 xl:grid-cols-2">
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,.03)]">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-[10px] font-bold tracking-[.16em] text-slate-400">OVERALL EVALUATION</p><h3 className="mt-1 text-sm font-bold text-slate-900">ผลการประเมินภาพรวม</h3><p className="mt-1 text-xs text-slate-500">คะแนนเฉลี่ยถ่วงน้ำหนักจากแบบประเมินที่เผยแพร่</p></div>
              <span className="rounded-lg bg-emerald-50 px-3 py-2 text-[10px] font-semibold text-emerald-700">คะแนนเต็ม 5.00</span>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-6">
              <div className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full" style={{background: `conic-gradient(#0ea5e9 ${Math.max(0, Math.min(100, (filteredStats.averageScore ?? 0) / 5 * 100))}%, #e2e8f0 0)`}}>
                <div className="grid h-28 w-28 place-items-center rounded-full bg-white text-center"><div><p className="text-3xl font-black text-slate-900">{score(filteredStats.averageScore)}</p><p className="text-[10px] text-slate-400">/ 5.00</p></div></div>
              </div>
              <div className="min-w-[160px] flex-1 space-y-3">
                <div><p className="text-[11px] text-slate-500">ผู้ตอบแบบประเมิน</p><p className="text-lg font-bold text-slate-900">{number(filteredStats.respondents)} <span className="text-xs font-medium text-slate-400">รายการตอบ</span></p></div>
                <div><p className="text-[11px] text-slate-500">คะแนนที่รวบรวม</p><p className="text-lg font-bold text-slate-900">{number(filteredStats.answeredScores)} <span className="text-xs font-medium text-slate-400">คะแนน</span></p></div>
              </div>
            </div>
          </article>
          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,.03)]">
            <div><p className="text-[10px] font-bold tracking-[.16em] text-slate-400">SATISFACTION BY SECTION</p><h3 className="mt-1 text-sm font-bold text-slate-900">คะแนนเฉลี่ยแยกตามหมวดประเมิน</h3><p className="mt-1 text-xs text-slate-500">คำนวณจากคะแนนรายข้อที่เผยแพร่ โดยถ่วงน้ำหนักตามจำนวนคำตอบ</p></div>
            {sectionRows.length ? <div className="mt-5 space-y-4">{sectionRows.map(item=><div key={item.key}>
              <div className="mb-1.5 flex items-center justify-between gap-3"><span className="text-xs font-medium text-slate-700">{sectionLabels[item.key] ?? item.key}</span><span className="text-xs font-bold tabular-nums text-emerald-700">{item.averageScore.toFixed(2)} / 5</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{width:`${Math.max(0,Math.min(100,item.averageScore/5*100))}%`}}/></div>
              <p className="mt-1 text-[10px] text-slate-400">{number(item.answers)} คำตอบ · {number(item.count)} หมวดข้อมูล</p>
            </div>)}</div> : <p className="py-12 text-center text-xs text-slate-400">ไม่มีข้อมูลคะแนนแยกตามหมวด</p>}
          </article>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[.16em] text-slate-400">ACTIVITY GALLERY</p><h3 className="mt-1 text-sm font-bold text-slate-900">ภาพกิจกรรมที่เผยแพร่</h3><p className="mt-1 text-xs text-slate-500">ภาพหน้าปกของกิจกรรมที่อยู่ในตัวกรองปัจจุบัน</p></div><span className="text-[11px] text-slate-400">{number(filteredActivities.filter(item => item.featuredImage).length)} ภาพ</span></div>
          {filteredActivities.some(item => item.featuredImage) ? <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{filteredActivities.filter(item => item.featuredImage).map(item=><figure key={item.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white"><img src={item.featuredImage ?? ""} alt={item.title} loading="lazy" className="aspect-[4/3] w-full object-cover"/><figcaption className="line-clamp-2 p-2.5 text-xs font-semibold leading-5 text-slate-700">{item.title}</figcaption></figure>)}</div> : <p className="py-8 text-center text-xs text-slate-400">กิจกรรมที่เลือกยังไม่มีภาพหน้าปก</p>}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div><p className="text-[10px] font-bold tracking-[.16em] text-slate-400">ACTIVITY COMPARISON</p><h3 className="mt-1 text-sm font-bold text-slate-900">เปรียบเทียบคะแนนเฉลี่ยรายกิจกรรม</h3><p className="mt-1 text-xs text-slate-500">แสดงเฉพาะกิจกรรมที่มีผลประเมินเผยแพร่</p></div>
          {activityScoreRows.length ? <div className="mt-5 space-y-4">{activityScoreRows.map(item=><div key={item.id} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(180px,2fr)_70px] sm:items-center">
            <p className="line-clamp-2 text-xs font-medium leading-5 text-slate-700">{item.title}</p>
            <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500" style={{width:`${Math.max(0,Math.min(100,(item.averageScore ?? 0)/5*100))}%`}}/></div>
            <p className="text-right text-xs font-bold tabular-nums text-slate-800">{score(item.averageScore)} <span className="text-[10px] font-normal text-slate-400">/ 5</span></p>
          </div>)}</div> : <p className="py-12 text-center text-xs text-slate-400">ไม่มีข้อมูลเปรียบเทียบคะแนน</p>}
        </section>

        <section id="question-scores" className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,.03)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-[10px] font-bold tracking-[.16em] text-slate-400">PUBLISHED SURVEY RESULTS</p><h3 className="mt-1 text-base font-bold text-slate-900">คะแนนประเมินรายข้อ</h3><p className="mt-1 text-xs text-slate-500">คะแนนเฉลี่ยของแต่ละคำถาม แยกตามกิจกรรมที่เผยแพร่</p></div>
            <span className="rounded-lg bg-slate-50 px-3 py-2 text-[10px] font-semibold text-slate-500">คะแนนเต็ม 5.00</span>
          </div>
          {loading ? <div className="mt-6 space-y-3">{[1,2,3,4,5].map(i=><div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100"/>)}</div>
          : questionRows.length ? <div className="mt-5 space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5">
                <p className="text-[10px] font-bold text-emerald-700">คะแนนสูงสุด</p>
                <p className="mt-1 line-clamp-2 text-xs font-bold leading-5 text-slate-800">{highestQuestion?.label ?? "—"}</p>
                <p className="mt-1 text-xl font-black tabular-nums text-emerald-700">{score(highestQuestion?.averageScore ?? null)} <span className="text-[10px] font-semibold">/ 5.00</span></p>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3.5">
                <p className="text-[10px] font-bold text-amber-700">ประเด็นที่ควรติดตาม</p>
                <p className="mt-1 line-clamp-2 text-xs font-bold leading-5 text-slate-800">{lowestQuestion?.label ?? "—"}</p>
                <p className="mt-1 text-xl font-black tabular-nums text-amber-700">{score(lowestQuestion?.averageScore ?? null)} <span className="text-[10px] font-semibold">/ 5.00</span></p>
              </div>
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              {sectionQuestionGroups.map(group=><article key={group.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                  <h4 className="text-xs font-bold text-slate-800">{group.title}</h4>
                  <p className="mt-0.5 text-[10px] text-slate-400">{number(group.items.length)} ข้อประเมิน</p>
                </div>
                <div className="divide-y divide-slate-100">
                  {group.items.map((item,index)=><div key={item.activityId+":"+item.questionId} className="p-3.5">
                    <div className="flex items-start gap-2.5">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-slate-200 bg-white text-[10px] font-bold text-slate-500">{index+1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="min-w-0 flex-1 text-xs font-medium leading-5 text-slate-700">{item.label}</p>
                          <p className="shrink-0 text-xs font-black tabular-nums text-slate-900">{score(item.averageScore)} <span className="text-[10px] font-normal text-slate-400">/ 5.00</span></p>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-sky-500" style={{width:`${Math.max(0,Math.min(100,(item.averageScore ?? 0)/5*100))}%`}}/></div>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400"><span>{item.activityTitle}</span><span>{number(item.answeredScores)} คำตอบ</span></div>
                      </div>
                    </div>
                  </div>)}
                </div>
              </article>)}
            </div>
          </div> : <div className="py-12 text-center"><BarChart3 className="mx-auto text-slate-300" size={30}/><p className="mt-3 text-sm font-semibold text-slate-600">ยังไม่มีคะแนนประเมินรายข้อ</p><p className="mt-1 text-xs text-slate-400">เมื่อมีแบบประเมินที่เผยแพร่และมีคำตอบ ระบบจะแสดงคะแนนในส่วนนี้</p></div>}
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500"><ShieldCheck size={15} className="shrink-0 text-emerald-600"/>แสดงเฉพาะคะแนนสรุปรายข้อและจำนวนคำตอบ ไม่แสดงข้อมูลผู้ตอบหรือคำตอบรายบุคคล</p>
        </section>
        <footer className="flex flex-col gap-2 border-t border-slate-200 pt-4 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between"><span>© 2026 งานพันธกิจเพื่อสังคม คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ มหาวิทยาลัยมหิดล</span><span className="inline-flex items-center gap-1"><ShieldCheck size={12}/> Viewer · Read-only dashboard</span></footer>
      </main>
  </div>;
}
