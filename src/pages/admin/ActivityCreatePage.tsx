import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, ClipboardList, FileText, MapPin, Plus, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { createActivity, type ActivityWriteInput, type AdminActivity } from "@/services/api";

function localDateValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F]+/g, "-").replace(/^-+|-+$/g, "");
}

const initialForm = (): ActivityWriteInput => ({
  title: "",
  slug: "",
  summary: "",
  content: "",
  activityDate: localDateValue(),
  location: "",
  participantCount: 0,
  objective: "",
  process: "",
  outcome: "",
  impact: "",
  featuredImage: "",
  status: "draft",
});

export function ActivityCreatePage() {
  const [form, setForm] = useState<ActivityWriteInput>(initialForm);
  const [showMore, setShowMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<AdminActivity | null>(null);

  function update<K extends keyof ActivityWriteInput>(key: K, value: ActivityWriteInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title || !form.activityDate) {
      toast.error("กรุณากรอกชื่อกิจกรรมและวันที่จัดกิจกรรม");
      return;
    }
    setSaving(true);
    try {
      const saved = await createActivity({
        ...form,
        title,
        slug: form.slug?.trim() || slugify(title),
        activityDate: form.activityDate.slice(0, 10),
        participantCount: Math.max(0, Math.trunc(Number(form.participantCount ?? 0))),
        status: "draft",
      }) as AdminActivity;
      if (!saved?.id) throw new Error("ระบบไม่ส่งรหัสกิจกรรมกลับมา กรุณาตรวจสอบรายการกิจกรรมก่อนสร้างซ้ำ");
      setCreated(saved);
      toast.success("บันทึกกิจกรรมเป็นฉบับร่างแล้ว");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "สร้างกิจกรรมไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-9">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="mt-4 text-center">
            <p className="text-xs font-bold tracking-[.14em] text-emerald-700">บันทึกสำเร็จ</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">สร้างกิจกรรมเรียบร้อยแล้ว</h1>
            <p className="mt-2 text-sm text-slate-500">กิจกรรมถูกบันทึกเป็นฉบับร่าง ยังไม่แสดงต่อสาธารณะจนกว่าจะเผยแพร่</p>
          </div>
          <div className="mx-auto mt-6 max-w-xl rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs text-slate-500">ชื่อกิจกรรม</p>
            <p className="mt-1 font-semibold text-slate-900">{created.title}</p>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{new Date(created.activityDate).toLocaleDateString("th-TH")}</span>
              {created.location ? <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{created.location}</span> : null}
            </div>
            <span className="mt-3 inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">ฉบับร่าง</span>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link to="/admin/activities" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#002d62] px-4 py-3 text-sm font-bold text-white hover:bg-[#0c2340]">
              ไปหน้าบริหารกิจกรรม <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to={`/admin/activity-registrations?activityId=${encodeURIComponent(created.id)}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">
              <Users className="h-4 w-4" /> จัดการผู้ลงทะเบียน
            </Link>
          </div>
          <div className="mt-5 flex flex-col items-center gap-2 text-xs text-slate-500 sm:flex-row sm:justify-center">
            <button type="button" onClick={() => { setForm(initialForm()); setShowMore(false); setCreated(null); }} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold text-[#002d62] hover:bg-slate-50">
              <Plus className="h-4 w-4" /> สร้างกิจกรรมถัดไป
            </button>
            <span className="hidden sm:inline">·</span>
            <Link to="/admin/surveys" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold hover:bg-slate-50">
              <FileText className="h-4 w-4" /> ไปจัดการแบบประเมิน
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/activities" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#002d62]">
            <ArrowLeft className="h-4 w-4" /> กลับหน้าบริหารกิจกรรม
          </Link>
          <p className="mt-4 text-xs font-bold tracking-[.14em] text-emerald-700">ACTIVITY SETUP</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#002d62] sm:text-3xl">เพิ่มกิจกรรมใหม่</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">กรอกข้อมูลหลักเพียง 2 รายการเพื่อสร้างฉบับร่างก่อน รายละเอียดอื่นสามารถกลับมาเติมภายหลังได้</p>
        </div>
        <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 sm:flex">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-50 text-emerald-700">1</span>
          ข้อมูลกิจกรรม
          <ArrowRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-100">2</span>
          บันทึกฉบับร่าง
        </div>
      </div>

      <form onSubmit={(event) => void submit(event)} className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#002d62]"><FileText className="h-5 w-5" /></div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">ข้อมูลหลักของกิจกรรม</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">ข้อมูลที่จำเป็นสำหรับสร้างรายการกิจกรรม</p>
            </div>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="mb-2 block text-sm font-semibold text-slate-700">ชื่อกิจกรรม <span className="text-red-500">*</span></span>
              <input autoFocus required maxLength={180} value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="เช่น โครงการส่งเสริมการจัดการสิ่งแวดล้อมชุมชน" className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10" />
              <span className="mt-1.5 block text-xs text-slate-400">ใช้ชื่อที่ผู้เข้าร่วมและบุคคลทั่วไปอ่านแล้วเข้าใจ</span>
            </label>
            <label>
              <span className="mb-2 block text-sm font-semibold text-slate-700">วันที่จัดกิจกรรม <span className="text-red-500">*</span></span>
              <span className="relative block">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input required type="date" value={form.activityDate.slice(0, 10)} onChange={(e) => update("activityDate", e.target.value)} className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 text-sm outline-none focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10" />
              </span>
            </label>
            <label>
              <span className="mb-2 block text-sm font-semibold text-slate-700">สถานที่จัดกิจกรรม</span>
              <span className="relative block">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={form.location ?? ""} onChange={(e) => update("location", e.target.value)} placeholder="ระบุสถานที่ (ถ้ามี)" className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 text-sm outline-none focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10" />
              </span>
            </label>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <button type="button" onClick={() => setShowMore((value) => !value)} aria-expanded={showMore} className="flex w-full items-center justify-between gap-4 p-5 text-left sm:px-7">
            <span>
              <span className="block text-sm font-bold text-slate-800">รายละเอียดเพิ่มเติม <span className="font-normal text-slate-400">(ไม่บังคับ)</span></span>
              <span className="mt-1 block text-xs text-slate-500">เพิ่มคำอธิบาย วัตถุประสงค์ และจำนวนผู้เข้าร่วมเป้าหมาย เพื่อให้ข้อมูลสมบูรณ์ขึ้น</span>
            </span>
            <span className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#002d62]">{showMore ? "ซ่อนรายละเอียด" : "เพิ่มรายละเอียด"}</span>
          </button>
          {showMore ? (
            <div className="grid gap-4 border-t border-slate-100 p-5 sm:grid-cols-2 sm:p-7">
              <label className="sm:col-span-2">
                <span className="mb-2 block text-sm font-semibold text-slate-700">สรุปกิจกรรม</span>
                <textarea rows={3} value={form.summary ?? ""} onChange={(e) => update("summary", e.target.value)} placeholder="อธิบายสั้น ๆ ว่ากิจกรรมนี้ทำอะไรและมีความสำคัญอย่างไร" className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10" />
              </label>
              <label>
                <span className="mb-2 block text-sm font-semibold text-slate-700">วัตถุประสงค์</span>
                <textarea rows={3} value={form.objective ?? ""} onChange={(e) => update("objective", e.target.value)} placeholder="ต้องการให้เกิดผลอะไร" className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10" />
              </label>
              <label>
                <span className="mb-2 block text-sm font-semibold text-slate-700">จำนวนผู้เข้าร่วมเป้าหมาย</span>
                <span className="relative block">
                  <Users className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                  <input type="number" min="0" step="1" value={form.participantCount ?? 0} onChange={(e) => update("participantCount", Number(e.target.value))} className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-3 text-sm outline-none focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10" />
                </span>
              </label>
              <label className="sm:col-span-2">
                <span className="mb-2 block text-sm font-semibold text-slate-700">รายละเอียดกิจกรรม</span>
                <textarea rows={4} value={form.content ?? ""} onChange={(e) => update("content", e.target.value)} placeholder="รายละเอียดกำหนดการหรือเนื้อหาที่ต้องการเผยแพร่ (เพิ่มภายหลังก็ได้)" className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10" />
              </label>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-xs leading-5 text-slate-500">เมื่อกดบันทึก ระบบจะสร้างเป็น <strong className="text-amber-700">ฉบับร่าง</strong> เท่านั้น คุณสามารถแก้ไขและเผยแพร่ภายหลังได้</p>
          <button type="submit" disabled={saving || !form.title.trim() || !form.activityDate} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#002d62] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0c2340] disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <CheckCircle2 className="h-4 w-4" />}
            {saving ? "กำลังบันทึก..." : "บันทึกกิจกรรมฉบับร่าง"}
          </button>
        </div>
      </form>

      <div className="mt-5 flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-xs leading-5 text-blue-900">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
        <p><strong>ไม่จำเป็นต้องทำทุกอย่างในครั้งเดียว</strong> หลังสร้างกิจกรรมแล้ว คุณสามารถกลับมาเพิ่มภาพ ตั้งค่าการลงทะเบียน จัดรอบกิจกรรม และเชื่อมโยงหน่วยงานได้จากหน้าบริหารกิจกรรม</p>
      </div>
    </section>
  );
}
