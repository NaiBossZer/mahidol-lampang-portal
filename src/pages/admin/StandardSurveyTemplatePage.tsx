import { ArrowLeft, ClipboardList, Info, LockKeyhole, MessageSquareText, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { STANDARD_ACTIVITY_SURVEY_V1 } from "@/data/standardSurveyV1";

export function StandardSurveyTemplatePage() {
  const ratingCount = STANDARD_ACTIVITY_SURVEY_V1.sections.reduce(
    (total, section) => total + section.questions.filter((question) => question.type === "rating").length,
    0,
  );

  return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#f8f9ff] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <Link to="/admin/surveys" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#002d62]">
          <ArrowLeft className="h-4 w-4" /> กลับไปจัดการแบบประเมิน
        </Link>

        <header className="rounded-2xl bg-gradient-to-r from-[#002d62] to-[#123b6d] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tracking-wide text-blue-100">
            <ClipboardList className="h-4 w-4" /> STANDARD SURVEY TEMPLATE · V1.0
            <span className="rounded-full bg-amber-300/20 px-2.5 py-1 text-amber-100">ฉบับร่าง</span>
          </div>
          <h1 className="mt-3 text-2xl font-black sm:text-3xl">{STANDARD_ACTIVITY_SURVEY_V1.title}</h1>
          <p className="mt-1 text-sm text-blue-100">{STANDARD_ACTIVITY_SURVEY_V1.subtitle}</p>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-white/85">
            ใช้เป็นแบบประเมินกลางสำหรับกิจกรรมพันธกิจเพื่อสังคมทุกประเภท โดยคงคำถามหลักและมาตรวัดให้เหมือนกัน
            ส่วนคำถามเฉพาะกิจกรรมสามารถเพิ่มเป็นหมวดเสริมโดยไม่ปะปนกับคะแนนมาตรฐาน
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Summary label="คำถามทั้งหมด" value="8 ข้อ" />
            <Summary label="คำถามให้คะแนน" value={`${ratingCount} ข้อ`} />
            <Summary label="คำถามปลายเปิด" value="1 ข้อ" />
            <Summary label="มาตรวัด" value="1–5 คะแนน" />
          </div>
        </header>

        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            {STANDARD_ACTIVITY_SURVEY_V1.sections.map((section, sectionIndex) => (
              <section key={section.title} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-violet-600">หมวด {sectionIndex + 1}</p>
                  <h2 className="mt-1 text-lg font-bold text-[#002d62]">{section.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">{section.description}</p>
                </div>
                <div className="space-y-4 p-5">
                  {section.questions.map((question) => (
                    <article key={question.order} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                      <div className="flex items-start gap-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-xs font-black text-[#002d62] shadow-sm">{question.order}</span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold leading-6 text-slate-800">{question.text}</p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {question.type === "rating" ? "คำถามประเมินระดับคะแนน" : "คำถามปลายเปิด"}
                            {question.required ? " · จำเป็นต้องตอบ" : " · ไม่บังคับ"}
                          </p>
                          {question.type === "rating" ? (
                            <div className="mt-3 grid grid-cols-5 gap-2">
                              {STANDARD_ACTIVITY_SURVEY_V1.scale.map((item) => (
                                <div key={item.value} className="rounded-lg border border-slate-200 bg-white px-1 py-2 text-center">
                                  <div className="text-sm font-black text-[#002d62]">{item.value}</div>
                                  <div className="mt-1 text-[10px] text-slate-500">{item.label}</div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-3 min-h-20 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-300">พิมพ์ข้อเสนอแนะของท่าน...</div>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 font-bold text-[#002d62]"><Star className="h-4 w-4" /> หลักการให้คะแนน</h3>
              <div className="mt-3 space-y-2 text-xs leading-5 text-slate-600">
                <p>1 = น้อยที่สุด</p><p>2 = น้อย</p><p>3 = ปานกลาง</p><p>4 = มาก</p><p>5 = มากที่สุด</p>
              </div>
              <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] leading-5 text-slate-500">
                คำนวณค่าเฉลี่ยแยกตามตัวชี้วัด และแสดงจำนวนคำตอบ (n) ของแต่ละข้อ ไม่รวมคำถามปลายเปิดในคะแนน
              </p>
            </div>
            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-blue-900"><Info className="h-4 w-4" /> หมวดเสริม</h3>
              <p className="mt-2 text-xs leading-5 text-blue-800">
                กิจกรรมสามารถเพิ่มคำถามเฉพาะเรื่อง เช่น ความรู้เรื่องครั่ง การบินโดรน หรือการสำรวจต้นไม้ได้
                โดยแสดงผลแยกจากคะแนนมาตรฐานกลาง
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-amber-900"><LockKeyhole className="h-4 w-4" /> สถานะการใช้งาน</h3>
              <p className="mt-2 text-xs leading-5 text-amber-800">
                เป็นฉบับร่างสำหรับทบทวน ยังไม่เปิดให้ผู้ตอบใช้งาน และยังไม่เปลี่ยนแบบประเมินเดิม
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#002d62]"><MessageSquareText className="h-4 w-4" /> ความเป็นส่วนตัว</h3>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                แบบมาตรฐานนี้ไม่บังคับเก็บชื่อ อีเมล หรือข้อมูลระบุตัวบุคคล ควรเก็บข้อมูลทั่วไปเท่าที่จำเป็นต่อการสรุปผลเท่านั้น
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-3">
      <p className="text-[10px] text-blue-100">{label}</p>
      <p className="mt-1 text-lg font-black">{value}</p>
    </div>
  );
}
