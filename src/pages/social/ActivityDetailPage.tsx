import { useEffect, useState } from "react";
import { CalendarDays, MapPin, Users, Target, Workflow, TrendingUp } from "lucide-react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { getActivity } from "@/services/socialEngagementApi";
import type { SocialActivity } from "@/data/socialEngagement";
import { PublicAppShell } from "@/components/layout/PublicAppShell";

export function ActivityDetailPage() {
  const { slug = "" } = useParams();
  const [activity, setActivity] = useState<SocialActivity | null>(null);
  useEffect(() => {
    getActivity(slug).then(setActivity);
  }, [slug]);
  if (!activity)
    return (
      <PublicAppShell>
        <main
          className="flex min-h-[60vh] items-center justify-center bg-surface-warm px-4 text-slate-500"
          role="status"
          aria-live="polite"
        >
          ไม่พบข้อมูลกิจกรรม
        </main>
      </PublicAppShell>
    );
  const registration = activity.registrationSettings ?? {
    enabled: true,
    opens_at: null,
    closes_at: null,
    capacity: null,
  };
  const now = Date.now();
  const registrationOpensAt = registration.opens_at ? Date.parse(registration.opens_at) : null;
  const registrationClosesAt = registration.closes_at ? Date.parse(registration.closes_at) : null;
  const registrationStatus = !registration.enabled
    ? "unavailable"
    : registrationOpensAt !== null && Number.isFinite(registrationOpensAt) && now < registrationOpensAt
      ? "upcoming"
      : registrationClosesAt !== null && Number.isFinite(registrationClosesAt) && now >= registrationClosesAt
        ? "closed"
        : "open";

  return (
    <PublicAppShell>
      <div className="min-h-screen bg-surface-warm text-slate-800">
        <section className="bg-brand-navy text-white" aria-labelledby="activity-detail-title">
          <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <RouterLink
              to="/activities"
              className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-northern-gold transition hover:text-white focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-northern-gold"
            >
              <span aria-hidden="true">←</span> กิจกรรมทั้งหมด
            </RouterLink>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.2em] text-northern-gold">
              พันธกิจเพื่อสังคม
            </p>
            <h1
              id="activity-detail-title"
              className="mt-2 max-w-4xl text-2xl font-black leading-tight sm:text-3xl lg:text-4xl"
            >
              {activity.title}
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-blue-100 sm:text-base">
              {activity.summary}
            </p>
          </div>
        </section>

        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
          <figure className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <img
              src={activity.featuredImage}
              alt={activity.title}
              className="aspect-[16/9] w-full object-cover"
              width="1200"
              height="675"
              loading="eager"
            />
          </figure>

          <section className="mt-4 grid gap-3 sm:grid-cols-12" aria-label="ข้อมูลสรุปกิจกรรม">
            <Meta className="sm:col-span-3" icon={CalendarDays} label="วันที่จัดกิจกรรม" value={formatDate(activity.activityDate)} />
            <Meta className="sm:col-span-2" icon={MapPin} label="สถานที่" value={activity.location} />
            <Meta
              className="sm:col-span-3"
              icon={Users}
              label="ผู้เข้าร่วม"
              value={
                activity.participantCount !== undefined
                  ? `${activity.participantCount.toLocaleString("th-TH")} คน`
                  : "ไม่ได้ระบุ"
              }
            />
          </section>

          <div className="mt-6 grid items-start gap-5 lg:grid-cols-12 lg:gap-6">
            <section className="min-w-0 lg:col-span-8" aria-label="รายละเอียดการดำเนินกิจกรรม">
              <div className="mb-4 flex items-center gap-3">
                <span className="h-7 w-1 rounded-full bg-local-terracotta" />
                <h2 className="text-lg font-black text-brand-navy sm:text-xl">รายละเอียดกิจกรรม</h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {activity.objective && (
                  <Section icon={Target} title="วัตถุประสงค์" text={activity.objective} />
                )}
                {activity.process && (
                  <Section icon={Workflow} title="กระบวนการดำเนินงาน" text={activity.process} />
                )}
                {activity.outcome && (
                  <Section icon={TrendingUp} title="ผลลัพธ์" text={activity.outcome} />
                )}
                {activity.impact && (
                  <Section
                    icon={TrendingUp}
                    title="ผลกระทบ / คุณค่าที่เกิดขึ้น"
                    text={activity.impact}
                  />
                )}
              </div>
            </section>

            <aside
              className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4 lg:mt-11 lg:p-6"
              aria-labelledby="activity-evidence-title"
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-local-terracotta">
                ACTIVITY INFORMATION
              </p>
              <h2 id="activity-evidence-title" className="mt-2 text-lg font-black text-brand-navy">
                ข้อมูลกิจกรรม
              </h2>

              <div className="mt-4 rounded-xl bg-slate-50 p-4">
                <p className="text-[11px] font-medium text-slate-400">ประเภทกิจกรรม</p>
                <p className="mt-1.5 text-sm font-bold leading-6 text-brand-navy">
                  {activity.category || "กิจกรรมเพื่อสังคม"}
                </p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-[11px] font-medium text-slate-400">สถานะการเข้าร่วม</p>
                {registrationStatus === "open" ? (
                  <>
                    <p className="mt-1.5 text-sm font-semibold text-emerald-700">เปิดรับลงทะเบียน</p>
                    {registration.capacity && (
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        จำนวนรับสมัครไม่เกิน {registration.capacity.toLocaleString("th-TH")} คน
                      </p>
                    )}
                    <RouterLink
                      to={`/register/${activity.slug}`}
                      className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-navy px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
                    >
                      ลงทะเบียนเข้าร่วมกิจกรรม
                    </RouterLink>
                  </>
                ) : registrationStatus === "upcoming" ? (
                  <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-sm font-bold text-amber-800">ยังไม่เปิดรับลงทะเบียน</p>
                    {registration.opens_at && (
                      <p className="mt-1 text-xs leading-5 text-amber-700">
                        เปิดรับ {new Date(registration.opens_at).toLocaleString("th-TH")}
                      </p>
                    )}
                  </div>
                ) : registrationStatus === "closed" ? (
                  <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-sm font-bold text-slate-600">ปิดรับลงทะเบียนแล้ว</p>
                    {registration.closes_at && (
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        ปิดรับ {new Date(registration.closes_at).toLocaleString("th-TH")}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                    กิจกรรมนี้ไม่เปิดรับลงทะเบียน
                  </p>
                )}
              </div>
            </aside>
          </div>
        </main>
      </div>
    </PublicAppShell>
  );
}

function Meta({
  className = "",
  icon: Icon,
  label,
  value,
}: {
  className?: string;
  icon: typeof CalendarDays;
  label: string;
  value: string;
}) {
  return (
    <div className={`flex h-full min-h-[104px] min-w-0 items-start gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_5px_rgba(15,23,42,0.035)] ${className}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-brand-blue">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-slate-400">{label}</p>
        <p className="mt-1 break-words text-sm font-bold leading-6 text-brand-navy">{value}</p>
      </div>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Target;
  title: string;
  text: string;
}) {
  return (
    <article className="h-full min-w-0 rounded-2xl border border-slate-200/90 border-t-2 border-t-[#D9A18C] bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.035)] transition-shadow hover:shadow-md sm:p-5">
      <div className="flex items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-local-terracotta">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <h3 className="pt-1 text-sm font-extrabold leading-6 text-brand-navy">{title}</h3>
      </div>
      <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-slate-600">{text}</p>
    </article>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" }).format(date);
}
