import { useEffect, useState } from "react";
import { CalendarDays, MapPin, Users, Target, Workflow, TrendingUp, Copy, ArrowLeft, Star } from "lucide-react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { getActivity } from "@/services/socialEngagementApi";
import type { SocialActivity, SocialActivitySurveySummary } from "@/data/socialEngagement";
import { PublicAppShell } from "@/components/layout/PublicAppShell";

export function ActivityDetailPage() {
  const { slug = "" } = useParams();
  const [activity, setActivity] = useState<SocialActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setActivity(null);
    getActivity(slug)
      .then((value) => {
        if (current) setActivity(value);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [slug]);

  async function copyActivityLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (loading)
    return (
      <PublicAppShell>
        <main className="flex min-h-[60vh] items-center justify-center bg-surface-warm px-4 text-slate-500" role="status" aria-live="polite">
          กำลังโหลดข้อมูลกิจกรรม...
        </main>
      </PublicAppShell>
    );

  if (!activity)
    return (
      <PublicAppShell>
        <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 bg-surface-warm px-4 text-center text-slate-500" role="status">
          <h1 className="text-xl font-black text-brand-navy">ไม่พบกิจกรรมที่เผยแพร่</h1>
          <p className="text-sm">กิจกรรมนี้อาจยังไม่เผยแพร่ หรือไม่มีข้อมูลอยู่ในระบบ</p>
          <RouterLink to="/activities" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-navy px-4 py-2 text-sm font-bold text-white">
            <ArrowLeft className="h-4 w-4" /> กลับไปหน้ากิจกรรม
          </RouterLink>
        </main>
      </PublicAppShell>
    );

  const gallery = (activity.photos ?? []).filter(
    (photo) => photo.imageUrl && photo.imageUrl !== activity.featuredImage,
  );

  return (
    <PublicAppShell>
      <div className="bg-surface-warm text-slate-800">
        <section className="bg-brand-navy text-white" aria-labelledby="activity-detail-title">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            <RouterLink
              to="/activities"
              className="inline-flex min-h-11 items-center text-sm font-bold text-northern-gold focus-visible:rounded-lg"
            >
              ← กิจกรรมทั้งหมด
            </RouterLink>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-northern-gold">
              พันธกิจเพื่อสังคม · กิจกรรมที่เผยแพร่
            </p>
            <h1 id="activity-detail-title" className="mt-2 max-w-4xl text-3xl font-black sm:text-5xl">
              {activity.title}
            </h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-blue-100">{activity.summary}</p>
            <button
              type="button"
              onClick={copyActivityLink}
              className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/30 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Copy className="h-4 w-4" /> {copied ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์กิจกรรม"}
            </button>
          </div>
        </section>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <img
            src={activity.featuredImage}
            alt={activity.title}
            className="h-56 w-full rounded-3xl object-cover shadow-lg sm:h-96"
            width="1200"
            height="600"
            loading="eager"
          />
          {activity.surveySummary && <SurveyResults summary={activity.surveySummary} />}

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Meta icon={CalendarDays} label="วันที่" value={formatDate(activity.activityDate)} />
            <Meta icon={MapPin} label="พื้นที่" value={activity.location || "ไม่ได้ระบุ"} />
            <Meta
              icon={Users}
              label="ผู้เข้าร่วม"
              value={activity.participantCount !== undefined ? `${activity.participantCount.toLocaleString()} คน` : "ไม่ได้ระบุ"}
            />
          </div>

          {gallery.length > 0 && (
            <section className="mt-8" aria-labelledby="activity-gallery-title">
              <h2 id="activity-gallery-title" className="text-xl font-black text-brand-navy">ภาพกิจกรรม</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {gallery.map((photo, index) => (
                  <figure key={photo.imageUrl} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <img
                      src={photo.imageUrl}
                      alt={photo.caption || `ภาพกิจกรรม ${index + 1}`}
                      className="aspect-[4/3] w-full object-cover"
                      loading="lazy"
                    />
                    {photo.caption && <figcaption className="px-3 py-2 text-xs text-slate-500">{photo.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            </section>
          )}

          <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
            <div className="space-y-6">
              {activity.objective && <Section icon={Target} title="วัตถุประสงค์" text={activity.objective} />}
              {activity.process && <Section icon={Workflow} title="กระบวนการดำเนินงาน" text={activity.process} />}
              {activity.outcome && <Section icon={TrendingUp} title="ผลลัพธ์" text={activity.outcome} />}
              {activity.impact && <Section icon={TrendingUp} title="ผลกระทบ / คุณค่าที่เกิดขึ้น" text={activity.impact} />}
            </div>
            <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="activity-evidence-title">
              <p className="text-xs font-bold uppercase tracking-widest text-local-terracotta">ACTIVITY EVIDENCE</p>
              <h2 id="activity-evidence-title" className="mt-2 text-xl font-black text-brand-navy">ข้อมูลกิจกรรม</h2>
              <RouterLink
                to={`/register/${activity.slug}`}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-blue"
              >
                ลงทะเบียนเข้าร่วมกิจกรรม
              </RouterLink>
              <dl className="mt-5 space-y-4 text-sm">
                {activity.centerName && <div><dt className="text-xs text-slate-400">ศูนย์ / พื้นที่</dt><dd className="mt-1 font-bold">{activity.centerName}</dd></div>}
                {activity.projectTitle && <div><dt className="text-xs text-slate-400">โครงการ</dt><dd className="mt-1 font-bold">{activity.projectTitle}</dd></div>}
              </dl>
              <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-6 text-slate-500">
                ข้อมูลนี้เผยแพร่โดยงานพันธกิจเพื่อสังคม มหาวิทยาลัยมหิดล วิทยาเขตลำปาง
              </p>
            </aside>
          </div>
        </main>
      </div>
    </PublicAppShell>
  );
}

function SurveyResults({ summary }: { summary: SocialActivitySurveySummary }) {
  return (
    <section className="mt-6 rounded-3xl border border-[#DCE9E1] bg-white p-5 shadow-sm sm:p-6" aria-labelledby="survey-results-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#A97835]">ACTIVITY EVALUATION</p>
          <h2 id="survey-results-title" className="mt-1 text-xl font-black text-brand-navy">ผลการประเมินกิจกรรม</h2>
          <p className="mt-1 text-xs text-slate-500">สรุปจากแบบประเมินที่ส่งเข้าระบบ</p>
        </div>
        <div className="rounded-2xl bg-[#EAF3EF] px-5 py-3">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 fill-[#D69B32] text-[#D69B32]" />
            <span className="text-3xl font-black tabular-nums text-[#27866B]">{summary.averageScore.toFixed(2)}</span>
            <span className="text-sm text-slate-500">/ 5.00</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">{summary.responseCount.toLocaleString("th-TH")} แบบประเมิน</p>
        </div>
      </div>
      {summary.sections.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {summary.sections.map((section) => (
            <div key={section.key}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-slate-700">{sectionLabel(section.key)}</span>
                <span className="shrink-0 font-bold tabular-nums text-brand-navy">{section.averageScore.toFixed(2)} / 5</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-[#27866B]" style={{ width: `${Math.min(100, (section.averageScore / 5) * 100)}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{section.responseCount.toLocaleString("th-TH")} แบบประเมินในหัวข้อนี้</p>
            </div>
          ))}
        </div>
      )}
      <p className="mt-4 text-xs text-slate-400">เผยแพร่เฉพาะคะแนนสรุปที่มีผู้ตอบอย่างน้อย 5 คน ไม่แสดงข้อมูลหรือข้อความตอบกลับรายบุคคล</p>
    </section>
  );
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

function Meta({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Icon className="h-4 w-4 text-brand-blue" aria-hidden="true" /> {label}
      </div>
      <p className="mt-2 text-sm font-bold text-brand-navy">{value}</p>
    </div>
  );
}

function Section({ icon: Icon, title, text }: { icon: typeof Target; title: string; text: string }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-2 text-brand-navy">
        <Icon className="h-5 w-5 text-local-terracotta" aria-hidden="true" />
        <h2 className="font-black">{title}</h2>
      </div>
      <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{text}</p>
    </section>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(date);
}
