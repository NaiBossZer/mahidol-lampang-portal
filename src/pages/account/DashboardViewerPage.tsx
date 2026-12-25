import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getActivities } from "@/services/socialEngagementApi";
import type { SocialActivity } from "@/data/socialEngagement";

export function DashboardViewerPage() {
  const navigate = useNavigate();
  const [activities, setActivities] = useState<SocialActivity[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch("/api/viewer/me", { credentials: "include", cache: "no-store" });
        const body = await response.json().catch(() => ({}));
        if (response.status === 401) { navigate("/account/login", { replace: true }); return; }
        if (!response.ok || !body.data?.dashboardAccess) { navigate("/viewer/status", { replace: true }); return; }
        if (active) setName(body.data.profile?.fullName ?? "");
        const published = await getActivities();
        if (active) setActivities(published);
      } catch {
        if (active) setError("ไม่สามารถโหลดข้อมูล Dashboard ได้ กรุณาลองใหม่");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [navigate]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    navigate("/account/login", { replace: true });
  }

  return <div className="min-h-dvh bg-slate-50">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
        <div><p className="text-xs font-bold tracking-widest text-sky-700">MAHIDOL UNIVERSITY · LAMPANG CAMPUS</p><h1 className="mt-1 text-lg font-black text-slate-900">Dashboard Viewer</h1></div>
        <div className="flex items-center gap-3"><span className="hidden text-sm text-slate-600 sm:inline">{name || "สมาชิก Viewer"}</span><button onClick={logout} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">ออกจากระบบ</button></div>
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-5 py-8">
      <section className="rounded-2xl bg-[#123B63] p-7 text-white"><p className="text-sm font-semibold text-blue-100">SOCIAL ENGAGEMENT</p><h2 className="mt-2 text-2xl font-black">ภาพรวมพันธกิจเพื่อสังคม</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">ติดตามกิจกรรมและผลการดำเนินงานที่ได้รับการเผยแพร่</p></section>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <section className="mt-7 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">กิจกรรมที่เผยแพร่</p><p className="mt-2 text-3xl font-black text-slate-900">{loading ? "…" : activities.length.toLocaleString("th-TH")}</p></article>
        <article className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">ขอบเขตข้อมูล</p><p className="mt-2 text-lg font-bold text-slate-900">ข้อมูลสาธารณะที่เผยแพร่</p></article>
      </section>
      <section className="mt-8"><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-black text-slate-900">กิจกรรมที่เผยแพร่แล้ว</h2><Link to="/activities" className="text-sm font-bold text-sky-700">ดูกิจกรรมทั้งหมด</Link></div>
        {loading ? <p className="py-8 text-center text-sm text-slate-500">กำลังโหลดข้อมูล…</p> : activities.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{activities.map(item => <article key={item.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white"><img src={item.featuredImage} alt="" className="h-40 w-full object-cover"/><div className="p-4"><h3 className="font-bold text-slate-900">{item.title}</h3><p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{item.summary}</p><Link to={`/activities/${item.slug}`} className="mt-4 inline-block text-sm font-bold text-sky-700">ดูรายละเอียดกิจกรรม →</Link></div></article>)}</div> : <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">ยังไม่มีข้อมูลกิจกรรมที่เผยแพร่</p>}
      </section>
      <p className="mt-10 text-center text-xs text-slate-400">© 2026 งานพันธกิจเพื่อสังคม มหาวิทยาลัยมหิดล</p>
    </main>
  </div>;
}
