import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ActivitySurveyStudioPage } from "./ActivitySurveyStudioPage";
import { ArrowLeft, Bot, CheckCircle2, ClipboardList, Copy, Download, ExternalLink, Eye, FileText, Plus, QrCode, RefreshCw, Save, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { type ActivityOccurrence } from "@/services/admin-occurrences";
import { STANDARD_ACTIVITY_SURVEY_V1 } from "@/data/standardSurveyV1";
import {
  createAdminQuestion,
  createAdminQuestions,
  createAdminSurvey,
  getSurveyWorkspaceData,
  getSurveyTestResponses,
  deleteSurveyTestResponse,
  updateAdminQuestion,
  updateAdminSurvey,
  type SurveyTestResponse,
  type AdminSurvey,
  type SurveyQuestion,
} from "@/services/admin-surveys";
import {
  AdminButton,
  AdminCard,
  AdminEmptyState,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminSearchInput,
  AdminStatusBadge,
  AdminTable,
  AdminTableHeader,
  AdminTableRow,
} from "@/components/admin/ui/AdminPrimitives";

const emptyDraft: Partial<SurveyQuestion> = {
  question_type: "rating",
  required: true,
  section_key: "general",
  scale_min: 1,
  scale_max: 5,
  options: [],
};

function surveyAvailability(survey: AdminSurvey) {
  if (!survey.enabled) return { label: "ปิดใช้งาน", tone: "neutral" as const };
  const now = Date.now();
  if (survey.open_at && now < Date.parse(survey.open_at))
    return { label: "รอเปิดรับคำตอบ", tone: "neutral" as const };
  if (survey.close_at && now > Date.parse(survey.close_at))
    return { label: "ปิดรับคำตอบแล้ว", tone: "neutral" as const };
  return { label: "เปิดรับคำตอบ", tone: "success" as const };
}

function toLocalDateTimeInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function fromLocalDateTimeInput(value: string) {
  return value ? new Date(value).toISOString() : null;
}

export function SurveyManagementPage() {
  const location = useLocation();
  const [occurrences, setOccurrences] = useState<ActivityOccurrence[]>([]);
  const [surveys, setSurveys] = useState<AdminSurvey[]>([]);
  const [selected, setSelected] = useState<AdminSurvey | null>(null);
  const [draft, setDraft] = useState<Partial<SurveyQuestion>>(emptyDraft);
  const [search, setSearch] = useState("");
  const [questionListSearch, setQuestionListSearch] = useState("");
  const [collapsedQuestionSections, setCollapsedQuestionSections] = useState<string[]>([]);
  const [activityFilter, setActivityFilter] = useState("");
  const [selectedOccurrenceId, setSelectedOccurrenceId] = useState("");
  const [activityTitles, setActivityTitles] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [surveyTitleDraft, setSurveyTitleDraft] = useState("");
  const [surveyTitleSaving, setSurveyTitleSaving] = useState(false);
  const [creatingFromTemplate, setCreatingFromTemplate] = useState(false);
  const [activeTab, setActiveTab] = useState<"list" | "builder" | "workflow">(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    return tab === "builder" || tab === "workflow" ? tab : "list";
  });
  const [previewSurvey, setPreviewSurvey] = useState<AdminSurvey | null>(null);
  const [testResponsesSurvey, setTestResponsesSurvey] = useState<AdminSurvey | null>(null);
  const [qrSurvey, setQrSurvey] = useState<AdminSurvey | null>(null);
  const [qrDownloading, setQrDownloading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const workspace = await getSurveyWorkspaceData();
      setActivityTitles(workspace.activityTitles);
      setOccurrences(workspace.occurrences);
      setSurveys(workspace.surveys);

      const requestedActivityId =
        new URLSearchParams(window.location.search).get("activity") ??
        new URLSearchParams(window.location.search).get("activityId") ??
        "";
      if (requestedActivityId) setActivityFilter(requestedActivityId);
      if (selected) {
        setSelected(workspace.surveys.find((x) => x.id === selected.id) ?? null);
      } else if (requestedActivityId) {
        const matched = workspace.surveys.find((survey) =>
          workspace.occurrences.some(
            (occurrence) =>
              occurrence.id === survey.occurrence_id &&
              occurrence.activity_id === requestedActivityId,
          ),
        );
        setSelected(matched ?? null);
      } else {
        setSelected(null);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const tab = new URLSearchParams(location.search).get("tab");
    setActiveTab(tab === "builder" || tab === "workflow" ? tab : "list");
  }, [location.search]);

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setSurveyTitleDraft(selected?.title ?? "");
  }, [selected?.id, selected?.title]);

  useEffect(() => {
    if (!activityFilter) {
      if (selectedOccurrenceId) setSelectedOccurrenceId("");
      return;
    }
    const candidates = occurrences
      .filter((item) => item.activity_id === activityFilter)
      .sort((a, b) => a.occurrence_no - b.occurrence_no);
    const available = candidates.find(
      (item) => !surveys.some((survey) => survey.occurrence_id === item.id),
    );
    const currentIsValid = candidates.some(
      (item) =>
        item.id === selectedOccurrenceId &&
        !surveys.some((survey) => survey.occurrence_id === item.id),
    );
    if (!currentIsValid && selectedOccurrenceId !== (available?.id ?? "")) {
      setSelectedOccurrenceId(available?.id ?? "");
    }
  }, [activityFilter, occurrences, surveys, selectedOccurrenceId]);


  const filteredSurveys = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return surveys.filter((survey) => {
      const occurrence = occurrences.find((item) => item.id === survey.occurrence_id);
      if (activityFilter && occurrence?.activity_id !== activityFilter) return false;
      const activityTitle = occurrence ? (activityTitles[occurrence.activity_id] ?? "") : "";
      const searchText =
        `${activityTitle} ${survey.id} ${survey.questions.length}`.toLowerCase();
      return !needle || searchText.includes(needle);
    });
  }, [activityFilter, activityTitles, occurrences, search, surveys]);

  function resetDraft() {
    setDraft({ ...emptyDraft });
  }

  function selectSurvey(survey: AdminSurvey) {
    setSelected(survey);
    resetDraft();
    setActiveTab("builder");
  }

  async function createSurvey() {
    if (!activityFilter) {
      toast.error("กรุณาเลือกกิจกรรม");
      return;
    }

    const occurrence = occurrences.find(
      (item) => item.id === selectedOccurrenceId && item.activity_id === activityFilter,
    );

    if (!occurrence) {
      toast.error("กรุณาเลือกรอบกิจกรรมที่ยังไม่มีแบบประเมิน");
      return;
    }
    if (surveys.some((survey) => survey.occurrence_id === occurrence.id)) {
      toast.error("รอบกิจกรรมนี้มีแบบประเมินแล้ว กรุณาเลือกรอบอื่น");
      return;
    }

    try {
      const created = await createAdminSurvey({
        occurrenceId: occurrence.id,
        title: activityTitles[activityFilter]?.trim() || "แบบประเมินกิจกรรม",
        enabled: false,
        anonymous: false,
        openAt: null,
        closeAt: null,
        welcomeText: "ขอความร่วมมือประเมินกิจกรรม",
      });
      setSurveys((items) => [created, ...items]);
      setSelected(created);
      resetDraft();
      setActiveTab("builder");
      toast.success("สร้างแบบประเมินแล้ว กรุณาเปิดใช้งานเมื่อพร้อมรับคำตอบ");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "สร้างแบบประเมินไม่สำเร็จ");
    }
  }

  async function createSurveyFromTemplate() {
    if (!activityFilter) {
      toast.error("กรุณาเลือกกิจกรรม");
      return;
    }

    const occurrence = occurrences.find(
      (item) => item.id === selectedOccurrenceId && item.activity_id === activityFilter,
    );

    if (!occurrence) {
      toast.error("กรุณาเลือกรอบกิจกรรมที่ยังไม่มีแบบประเมิน");
      return;
    }
    if (surveys.some((survey) => survey.occurrence_id === occurrence.id)) {
      toast.error("รอบกิจกรรมนี้มีแบบประเมินแล้ว กรุณาเลือกรอบอื่น");
      return;
    }

    setCreatingFromTemplate(true);
    let created: AdminSurvey | null = null;
    try {
      created = await createAdminSurvey({
        occurrenceId: occurrence.id,
        title: activityTitles[activityFilter]?.trim() || STANDARD_ACTIVITY_SURVEY_V1.title,
        enabled: false,
        anonymous: false,
        openAt: null,
        closeAt: null,
        welcomeText: "ขอความร่วมมือประเมินกิจกรรม",
      });

      const templateQuestions = STANDARD_ACTIVITY_SURVEY_V1.sections.flatMap((section) =>
        section.questions.map((question) => ({
          section_key: question.section,
          question_text: question.text,
          question_type: question.type,
          required: question.required,
          order_index: question.order,
          options:
            question.type === "rating"
              ? [...STANDARD_ACTIVITY_SURVEY_V1.scale]
              : [],
          scale_min: 1,
          scale_max: 5,
          active: true,
        })),
      );
      const insertedQuestions = await createAdminQuestions(created.id, templateQuestions);
      if (insertedQuestions.length !== templateQuestions.length) {
        throw new Error(`บันทึกคำถามได้ ${insertedQuestions.length} จาก ${templateQuestions.length} ข้อ`);
      }

      const workspace = await getSurveyWorkspaceData();
      const saved = workspace.surveys.find((item) => item.id === created?.id);
      const completed = saved ?? {
        ...created,
        questions: [],
      };
      setSurveys(workspace.surveys);
      setSelected(completed);
      resetDraft();
      setActiveTab("builder");
      if (completed.questions.length === STANDARD_ACTIVITY_SURVEY_V1.sections.reduce((total, section) => total + section.questions.length, 0)) {
        toast.success("สร้างแบบประเมินจาก Template v1 สำเร็จ จำนวน 8 ข้อ (ยังปิดรับคำตอบ)");
      } else {
        toast.warning("สร้างแบบประเมินแล้ว แต่โหลดรายการคำถามกลับมาไม่ครบ กรุณารีเฟรชเพื่อตรวจสอบ");
      }
    } catch (e) {
      if (created) {
        const workspace = await getSurveyWorkspaceData().catch(() => null);
        const partial = workspace?.surveys.find((item) => item.id === created?.id);
        if (workspace) setSurveys(workspace.surveys);
        if (partial) {
          setSelected(partial);
          setActiveTab("builder");
        }
      }
      toast.error(
        e instanceof Error
          ? `สร้างจาก Template ไม่ครบ แบบประเมินยังปิดใช้งานอยู่: ${e.message}`
          : "สร้างแบบประเมินจาก Template ไม่สำเร็จ",
      );
    } finally {
      setCreatingFromTemplate(false);
    }
  }

  async function saveSurveyTitle() {
    if (!selected) return;
    const title = surveyTitleDraft.trim();
    if (!title) {
      toast.error("กรุณาระบุชื่อแบบประเมิน");
      return;
    }

    setSurveyTitleSaving(true);
    try {
      const updated = await updateAdminSurvey(selected.id, { title });
      setSelected({ ...selected, ...updated });
      setSurveys((items) =>
        items.map((item) => (item.id === selected.id ? { ...item, ...updated } : item)),
      );
      setSurveyTitleDraft(updated.title ?? title);
      toast.success("บันทึกชื่อแบบประเมินแล้ว");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "บันทึกชื่อแบบประเมินไม่สำเร็จ");
    } finally {
      setSurveyTitleSaving(false);
    }
  }

  async function saveQuestion() {
    if (!selected || !String(draft.question_text ?? "").trim()) {
      toast.error("กรุณาระบุคำถาม");
      return;
    }

    const question: SurveyQuestion = {
      id: String(draft.id ?? ""),
      survey_id: selected.id,
      section_key: String(draft.section_key ?? "general"),
      question_text: String(draft.question_text).trim(),
      question_type: (draft.question_type ?? "rating") as SurveyQuestion["question_type"],
      required: draft.required !== false,
      order_index: Number(draft.order_index ?? selected.questions.length),
      options: Array.isArray(draft.options) ? draft.options : [],
      scale_min: Number(draft.scale_min ?? 1),
      scale_max: Number(draft.scale_max ?? 5),
      active: draft.active !== false,
    };

    try {
      const saved = question.id
        ? await updateAdminQuestion(question)
        : await createAdminQuestion(question);
      setSelected({
        ...selected,
        questions: question.id
          ? selected.questions.map((item) => (item.id === saved.id ? saved : item))
          : [...selected.questions, saved],
      });
      setSurveys((items) =>
        items.map((item) =>
          item.id === selected.id
            ? {
                ...item,
                questions: question.id
                  ? item.questions.map((q) => (q.id === saved.id ? saved : q))
                  : [...item.questions, saved],
              }
            : item,
        ),
      );
      resetDraft();
      toast.success(question.id ? "บันทึกคำถามแล้ว" : "เพิ่มคำถามแล้ว");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "บันทึกคำถามไม่สำเร็จ");
    }
  }

  async function deactivate(question: SurveyQuestion) {
    if (!selected) return;
    try {
      const saved = await updateAdminQuestion({ ...question, active: false });
      setSelected({
        ...selected,
        questions: selected.questions.filter((item) => item.id !== saved.id),
      });
      setSurveys((items) =>
        items.map((item) =>
          item.id === selected.id
            ? { ...item, questions: item.questions.filter((q) => q.id !== saved.id) }
            : item,
        ),
      );
      toast.success("ปิดใช้งานคำถามแล้ว");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ปิดใช้งานไม่สำเร็จ");
    }
  }

  const selectedOccurrence = selected
    ? occurrences.find((item) => item.id === selected.occurrence_id)
    : null;
  const enabledCount = surveys.filter((survey) => survey.enabled).length;
  const disabledCount = surveys.length - enabledCount;
  const totalQuestions = surveys.reduce((sum, survey) => sum + survey.questions.length, 0);
  const publicSurveyUrl = (surveyId: string) =>
    `${window.location.origin}/survey?surveyId=${encodeURIComponent(surveyId)}`;
  const qrImageUrl = qrSurvey
    ? `https://api.qrserver.com/v1/create-qr-code/?size=640x640&format=png&margin=16&data=${encodeURIComponent(publicSurveyUrl(qrSurvey.id))}`
    : "";

  async function copySurveyLink(survey: AdminSurvey) {
    try {
      await navigator.clipboard.writeText(publicSurveyUrl(survey.id));
      toast.success("คัดลอกลิงก์แบบประเมินแล้ว");
    } catch {
      toast.error("ไม่สามารถคัดลอกลิงก์ได้ กรุณาคัดลอกจากช่อง URL");
    }
  }

  async function downloadSurveyQr() {
    if (!qrSurvey || !qrImageUrl) return;
    setQrDownloading(true);
    try {
      const response = await fetch(qrImageUrl);
      if (!response.ok) throw new Error("QR service unavailable");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `survey-${qrSurvey.id}-qr.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      toast.success("ดาวน์โหลดคิวอาร์โค้ดแล้ว");
    } catch {
      window.open(qrImageUrl, "_blank", "noopener,noreferrer");
      toast.info("เปิดคิวอาร์โค้ดในแท็บใหม่แล้ว สามารถบันทึกรูปภาพได้");
    } finally {
      setQrDownloading(false);
    }
  }

  const questionGroups = useMemo(() => {
    if (!selected) return [];
    const needle = questionListSearch.trim().toLocaleLowerCase();
    const groups = selected.questions.reduce<Array<{ key: string; title: string; questions: Array<{ question: SurveyQuestion; index: number }> }>>((items, question, index) => {
      if (needle && !question.question_text.toLocaleLowerCase().includes(needle)) return items;
      const key = question.section_key || "general";
      let group = items.find((item) => item.key === key);
      if (!group) {
        const knownTitles: Record<string, string> = {
          general: "ข้อมูลทั่วไป",
          profile: "ข้อมูลทั่วไป",
          satisfaction_content: "ด้านที่ 1 ด้านวิทยากรและการจัดอบรม",
          satisfaction_practice: "ด้านที่ 2 ด้านความรู้และความเข้าใจ",
          satisfaction_overall: "ด้านที่ 3 สรุปความพึงพอใจโดยรวม",
        };
        group = { key, title: knownTitles[key] || key.replace(/[_-]+/g, " "), questions: [] };
        items.push(group);
      }
      group.questions.push({ question, index });
      return items;
    }, []);
    return groups;
  }, [selected, questionListSearch]);

  function openSurveyQr(survey: AdminSurvey) {
    if (!survey.enabled) {
      toast.error("กรุณาเปิดใช้งานแบบประเมินก่อนสร้างคิวอาร์โค้ด");
      return;
    }
    const now = Date.now();
    if (survey.open_at && now < Date.parse(survey.open_at)) {
      toast.error("แบบประเมินยังไม่ถึงเวลาเปิดรับคำตอบ");
      return;
    }
    if (survey.close_at && now > Date.parse(survey.close_at)) {
      toast.error("แบบประเมินปิดรับคำตอบแล้ว");
      return;
    }
    setQrSurvey(survey);
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <AdminPageHeader
        eyebrow="แบบประเมิน"
        title="จัดการแบบประเมิน"
        description="จัดการรายการแบบประเมิน และสร้าง แก้ไขและปรับปรุงแบบสอบถาม"
        actions={
          <>
            <Link
              to="/admin/surveys/templates/standard-v1"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-800 hover:bg-blue-100"
            >
              <ClipboardList className="h-4 w-4" />
              แบบประเมินมาตรฐาน v1
            </Link>
            <Link
              to="/admin/ai"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 text-sm font-semibold text-violet-800 hover:bg-violet-100"
            >              <Sparkles className="h-4 w-4" />
              เครื่องมือ AI
            </Link>
            <AdminButton
              variant="secondary"
              icon={<RefreshCw className="h-4 w-4" />}
              onClick={() => void load()}
            >
              รีเฟรช
            </AdminButton>
          </>
        }
      />

      <div className="mt-5">
        <div role="tablist" aria-label="ส่วนจัดการแบบประเมิน" className="mb-5 grid w-full grid-cols-1 gap-1 rounded-2xl border border-slate-200 bg-slate-100/80 p-1.5 sm:grid-cols-3">
          <button type="button" role="tab" aria-selected={activeTab === "list"} onClick={() => setActiveTab("list")} className={"inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 whitespace-normal rounded-xl px-3 py-2 text-center text-sm font-semibold leading-tight transition-all " + (activeTab === "list" ? "bg-white text-[#1455a0] shadow-sm ring-1 ring-slate-200/70" : "text-slate-500 hover:bg-white/70 hover:text-[#1455a0]")}><FileText className="h-4 w-4" />รายการแบบประเมิน<span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] text-[#1455a0]">{surveys.length}</span></button>
          <button type="button" role="tab" aria-selected={activeTab === "builder"} onClick={() => setActiveTab("builder")} className={"inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 whitespace-normal rounded-xl px-3 py-2 text-center text-sm font-semibold leading-tight transition-all " + (activeTab === "builder" ? "bg-white text-[#1455a0] shadow-sm ring-1 ring-slate-200/70" : "text-slate-500 hover:bg-white/70 hover:text-[#1455a0]")}><ClipboardList className="h-4 w-4" />สร้าง แก้ไขและปรับปรุงแบบสอบถาม</button>
          <button type="button" role="tab" aria-selected={activeTab === "workflow"} onClick={() => setActiveTab("workflow")} className={"inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 whitespace-normal rounded-xl px-3 py-2 text-center text-sm font-semibold leading-tight transition-all " + (activeTab === "workflow" ? "bg-white text-[#1455a0] shadow-sm ring-1 ring-slate-200/70" : "text-slate-500 hover:bg-white/70 hover:text-[#1455a0]")}><Bot className="h-4 w-4" />สร้างกิจกรรม & AI Survey</button>
        </div>
        {activeTab === "workflow" && <div className="rounded-2xl border border-slate-200 bg-white p-2 sm:p-4"><ActivitySurveyStudioPage /></div>}
        {activeTab === "list" && <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-[#1455a0]"><ClipboardList className="h-5 w-5" /></span><div><p className="text-xs font-semibold text-slate-500">แบบประเมินทั้งหมด</p><p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">{surveys.length}</p><p className="text-[11px] text-slate-400">{totalQuestions} คำถามในระบบ</p></div></div>
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-5 w-5" /></span><div><p className="text-xs font-semibold text-slate-500">เปิดใช้งาน</p><p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">{enabledCount}</p><p className="text-[11px] text-slate-400">อนุญาตให้รับคำตอบตามช่วงเวลา</p></div></div>
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2 xl:col-span-1"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-700"><FileText className="h-5 w-5" /></span><div><p className="text-xs font-semibold text-slate-500">ปิดใช้งาน</p><p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">{disabledCount}</p><p className="text-[11px] text-slate-400">ไม่อนุญาตให้ส่งคำตอบ</p></div></div>
          </div>
      <AdminFilterBar>
        <AdminSearchInput
          value={search}
          onChange={setSearch}
          placeholder="ค้นหาชื่อกิจกรรมหรือแบบประเมิน"
        />
        <div className="flex min-w-[260px] flex-1 items-end gap-2 xl:max-w-3xl">
          <label className="min-w-0 flex-1">
            <span className="mb-1 block text-xs font-semibold text-slate-600">กิจกรรม</span>
            <select
              value={activityFilter}
              onChange={(event) => {
                setActivityFilter(event.target.value);
                setSelectedOccurrenceId("");
                setSelected(null);
                resetDraft();
              }}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10"
            >
              <option value="">เลือกกิจกรรม</option>
              {Object.entries(activityTitles)
                .sort(([, a], [, b]) => a.localeCompare(b, "th"))
                .map(([id, title]) => (
                  <option key={id} value={id}>
                    {title || id}
                  </option>
                ))}
            </select>
          </label>
          <label className="min-w-[220px] flex-1">
            <span className="mb-1 block text-xs font-semibold text-slate-600">รอบกิจกรรม</span>
            <select
              value={selectedOccurrenceId}
              onChange={(event) => setSelectedOccurrenceId(event.target.value)}
              disabled={!activityFilter}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10 disabled:bg-slate-50"
            >
              <option value="">
                {!activityFilter
                  ? "เลือกกิจกรรมก่อน"
                  : occurrences.some((item) => item.activity_id === activityFilter)
                    ? "ไม่มีรอบที่ยังสร้างแบบประเมินได้"
                    : "กิจกรรมนี้ยังไม่มีรอบ"}
              </option>
              {occurrences
                .filter((item) => item.activity_id === activityFilter)
                .sort((a, b) => a.occurrence_no - b.occurrence_no)
                .map((item) => {
                  const existingSurvey = surveys.some((survey) => survey.occurrence_id === item.id);
                  return (
                    <option key={item.id} value={item.id} disabled={existingSurvey}>
                      รอบที่ {item.occurrence_no} · {new Date(item.start_at).toLocaleDateString("th-TH")}
                      {existingSurvey ? " · มีแบบประเมินแล้ว" : ""}
                    </option>
                  );
                })}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <AdminButton
              variant="secondary"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => void createSurvey()}
              disabled={!activityFilter || !selectedOccurrenceId || creatingFromTemplate}
            >
              สร้างแบบประเมินเปล่า
            </AdminButton>
            <AdminButton
              variant="primary"
              icon={<ClipboardList className="h-4 w-4" />}
              onClick={() => void createSurveyFromTemplate()}
              disabled={!activityFilter || !selectedOccurrenceId || creatingFromTemplate}
            >
              {creatingFromTemplate ? "กำลังสร้างจาก Template..." : "สร้างจาก Template v1"}
            </AdminButton>
          </div>
        </div>
      </AdminFilterBar>
        </>}

      {activeTab === "list" && <div className="mt-4">
        <AdminCard className="overflow-hidden rounded-2xl border-slate-200 shadow-sm">
          <div className="border-b border-slate-100 px-5 py-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#002d62]">รายการแบบประเมิน</h2>
                <p className="mt-0.5 text-xs text-slate-500">เลือกแบบประเมินเพื่อจัดการคำถาม</p>
              </div>
              <span className="text-xs font-semibold text-slate-400">
                {filteredSurveys.length} รายการ
              </span>
            </div>
          </div>
          {loading ? (
            <AdminLoadingState label="กำลังโหลดแบบประเมิน..." />
          ) : filteredSurveys.length === 0 ? (
            <AdminEmptyState
              title={surveys.length ? "ไม่พบแบบประเมินตามคำค้น" : "ยังไม่มีแบบประเมิน"}
              description={
                surveys.length
                  ? "ลองเปลี่ยนคำค้นหาหรือเลือกรอบกิจกรรมใหม่"
                  : "เลือกรอบกิจกรรมด้านบนแล้วสร้างแบบประเมินได้ทันที"
              }
            />
          ) : (
            <AdminTable minWidth="720px" className="mt-0 rounded-none border-0 shadow-none">
              <AdminTableHeader>
                <tr>
                  <th className="w-[58%] px-5 py-3 text-left">แบบประเมิน</th>
                  <th className="px-4 py-3 text-center">คำถาม</th>
                  <th className="px-4 py-3 text-center">สถานะ</th>
                  <th className="px-4 py-3 text-center">เครื่องมือ</th>
                </tr>
              </AdminTableHeader>
              <tbody>
                {filteredSurveys.map((survey) => {
                  const occurrence = occurrences.find((item) => item.id === survey.occurrence_id);
                  const active = selected?.id === survey.id;
                  return (
                    <AdminTableRow key={survey.id}>
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => selectSurvey(survey)}
                          className="w-full text-left"
                        >
                          <p
                            className={`max-w-3xl break-words text-sm font-semibold leading-6 ${active ? "text-[#002d62]" : "text-slate-900"}`}
                          >
                            {survey.title ||
                              (occurrence
                                ? activityTitles[occurrence.activity_id] || occurrence.activity_id
                                : "แบบประเมิน")}
                          </p>
                          {occurrence && activityTitles[occurrence.activity_id] !== (survey.title || "") && (
                            <p className="mt-1.5 text-xs leading-5 text-slate-500">
                              <span className="font-medium text-slate-600">กิจกรรม:</span>{" "}
                              {activityTitles[occurrence.activity_id] || occurrence.activity_id}
                            </p>
                          )}
                          <p className="mt-2 inline-flex max-w-full rounded-md bg-slate-50 px-2 py-1 font-mono text-[10px] leading-4 text-slate-400 break-all">
                            ID: {survey.id}
                          </p>
                        </button>
                      </td>
                      <td className="px-4 py-4 text-center font-semibold text-slate-700">
                        {survey.questions.length}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <AdminStatusBadge tone={surveyAvailability(survey).tone}>
                          {surveyAvailability(survey).label}
                        </AdminStatusBadge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button type="button" onClick={() => setPreviewSurvey(survey)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-[#1455a0]">
                            <Eye className="h-3.5 w-3.5" /> ดูตัวอย่าง
                          </button>
                          <button type="button" onClick={() => openSurveyQr(survey)} disabled={!survey.enabled} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:bg-blue-50 hover:text-[#1455a0] disabled:cursor-not-allowed disabled:opacity-40">
                            <QrCode className="h-3.5 w-3.5" /> คิวอาร์โค้ด
                          </button>
                        </div>
                      </td>
                    </AdminTableRow>
                  );
                })}
              </tbody>
            </AdminTable>
          )}
        </AdminCard>
      </div>}

      {activeTab === "builder" && <div className="mt-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setActiveTab("list")} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#1455a0]"><ArrowLeft className="h-4 w-4" />กลับไปยังรายการแบบประเมิน</button>
          {selected && <span className="text-xs font-medium text-slate-400">รหัสแบบประเมิน: {selected.id}</span>}
        </div>
        <AdminCard className="overflow-hidden rounded-2xl border-slate-200 shadow-sm">
          {selected ? (
            <>
              <div className="border-b border-slate-100 bg-white px-5 py-6 sm:px-6">
                <div className="flex flex-col gap-5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-[#1455a0]">
                      สร้าง แก้ไขและปรับปรุงแบบสอบถาม
                    </p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {selectedOccurrence
                        ? activityTitles[selectedOccurrence.activity_id] ||
                          selectedOccurrence.activity_id
                        : "ไม่พบกิจกรรม"}
                    </p>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                      <label className="min-w-0 flex-1">
                        <span className="mb-1 block text-xs font-semibold text-slate-600">
                          ชื่อแบบประเมิน
                        </span>
                        <input
                          value={surveyTitleDraft}
                          onChange={(event) => setSurveyTitleDraft(event.target.value)}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base font-bold text-[#002d62] outline-none transition focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10"
                          placeholder="ระบุชื่อแบบประเมิน"
                        />
                      </label>
                      <AdminButton
                        variant="secondary"
                        icon={<Save className="h-4 w-4" />}
                        onClick={() => void saveSurveyTitle()}
                        disabled={surveyTitleSaving || !surveyTitleDraft.trim()}
                      >
                        {surveyTitleSaving ? "กำลังบันทึก..." : "บันทึกชื่อ"}
                      </AdminButton>
                    </div>

                  </div>
                  <div className="grid items-stretch gap-4 lg:grid-cols-2">
                    <section className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                      <div className="mb-3">
                        <p className="text-sm font-bold text-slate-900">ตรวจสอบแบบประเมิน</p>
                        <p className="mt-1 text-xs leading-5 text-slate-500">ตรวจความถูกต้องก่อนเปิดใช้งาน</p>
                      </div>
                      <div className="mt-auto grid grid-cols-1 gap-2 pt-3 sm:grid-cols-3">
                        <AdminButton className="w-full justify-center" variant="secondary" icon={<Eye className="h-4 w-4" />} onClick={() => setPreviewSurvey(selected)}>ดูตัวอย่าง</AdminButton>
                        <AdminButton className="w-full justify-center" variant="secondary" onClick={() => window.open(`/survey?surveyId=${encodeURIComponent(selected.id)}&mode=test`, "_blank", "noopener,noreferrer")}>ทดสอบแบบประเมิน</AdminButton>
                        <AdminButton className="w-full justify-center" variant="secondary" onClick={() => setTestResponsesSurvey(selected)}>ผลทดสอบ</AdminButton>
                      </div>
                    </section>

                    <section className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">เผยแพร่และรับคำตอบ</p>
                          <p className="mt-1 text-xs leading-5 text-slate-500">ควบคุมการเข้าถึงแบบประเมิน</p>
                        </div>
                        <AdminStatusBadge tone={surveyAvailability(selected).tone}>
                          {surveyAvailability(selected).label}
                        </AdminStatusBadge>
                      </div>
                      <div className="mt-auto grid grid-cols-1 gap-2 pt-3 sm:grid-cols-2">
                        <AdminButton
                          className="w-full justify-center"
                          variant={selected.enabled ? "secondary" : "primary"}
                          onClick={() =>
                            void updateAdminSurvey(selected.id, { enabled: !selected.enabled })
                              .then((updated) => {
                                setSelected({ ...selected, ...updated });
                                setSurveys((items) =>
                                  items.map((item) =>
                                    item.id === selected.id ? { ...item, ...updated } : item,
                                  ),
                                );
                                toast.success(
                                  updated.enabled ? "เปิดใช้งานแบบประเมินแล้ว" : "ปิดใช้งานแบบประเมินแล้ว",
                                );
                              })
                              .catch((e) =>
                                toast.error(e instanceof Error ? e.message : "บันทึกสถานะไม่สำเร็จ"),
                              )
                          }
                        >
                          {selected.enabled ? "ปิดรับคำตอบ" : "เปิดรับคำตอบ"}
                        </AdminButton>
                        <AdminButton className="w-full justify-center" variant="secondary" icon={<QrCode className="h-4 w-4" />} onClick={() => openSurveyQr(selected)} disabled={!selected.enabled}>จัดการคิวอาร์โค้ด</AdminButton>
                      </div>
                    </section>

                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3">
                  <p className="text-sm font-semibold text-blue-900">การเปิดรับคำตอบ</p>
                  <p className="mt-1 text-xs leading-5 text-blue-800/80">
                    แยกจากสถานะกิจกรรมโดยอิสระ หากไม่กำหนดวันและเวลา ระบบจะเปิดรับคำตอบต่อเนื่องจนกว่าจะปิดใช้งาน
                  </p>
                </div>
              </div>
              <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-5 sm:px-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">เปิดรับ</span>
                    <input
                      type="datetime-local"
                      value={toLocalDateTimeInput(selected.open_at)}
                      onChange={(event) => {
                        const value = event.target.value;
                        const openAt = fromLocalDateTimeInput(value);
                        if (openAt && selected.close_at && Date.parse(openAt) > Date.parse(selected.close_at)) {
                          toast.error("เวลาเริ่มเปิดรับต้องไม่อยู่หลังเวลาปิดรับ");
                          return;
                        }
                        void updateAdminSurvey(selected.id, {
                          open_at: openAt,
                        })
                          .then((updated) => {
                            setSelected({ ...selected, ...updated });
                            setSurveys((items) =>
                              items.map((item) =>
                                item.id === selected.id ? { ...item, ...updated } : item,
                              ),
                            );
                          })
                          .catch((e) =>
                            toast.error(e instanceof Error ? e.message : "บันทึกเวลาเปิดไม่สำเร็จ"),
                          );
                      }}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">ปิดรับ</span>
                    <input
                      type="datetime-local"
                      value={toLocalDateTimeInput(selected.close_at)}
                      onChange={(event) => {
                        const value = event.target.value;
                        const closeAt = fromLocalDateTimeInput(value);
                        if (closeAt && selected.open_at && Date.parse(closeAt) < Date.parse(selected.open_at)) {
                          toast.error("เวลาปิดรับต้องไม่อยู่ก่อนเวลาเริ่มเปิดรับ");
                          return;
                        }
                        void updateAdminSurvey(selected.id, {
                          close_at: closeAt,
                        })
                          .then((updated) => {
                            setSelected({ ...selected, ...updated });
                            setSurveys((items) =>
                              items.map((item) =>
                                item.id === selected.id ? { ...item, ...updated } : item,
                              ),
                            );
                          })                          .catch((e) =>
                            toast.error(e instanceof Error ? e.message : "บันทึกเวลาปิดไม่สำเร็จ"),
                          );
                      }}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    />
                  </label>
                </div>
              </div>

              <div className="grid items-stretch gap-5 p-5 sm:p-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                <div className="order-2 flex h-full min-w-0 w-full flex-col rounded-2xl border border-slate-200 bg-slate-50/80 p-5 sm:p-6 xl:order-2">
                  <div className="grid w-full gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold text-slate-700">ข้อความคำถาม</span>
                      <input
                        value={String(draft.question_text ?? "")}
                        onChange={(event) =>
                          setDraft((current) => ({ ...current, question_text: event.target.value }))
                        }
                        placeholder="ระบุคำถาม"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">
                        ประเภท
                      </span>
                      <select
                        value={String(draft.question_type ?? "rating")}
                        onChange={(event) =>
                          setDraft((current) => ({
                            ...current,
                            question_type: event.target.value as SurveyQuestion["question_type"],
                          }))
                        }
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10"
                      >
                        <option value="rating">ให้คะแนน 1–5</option>
                        <option value="text">คำตอบแบบข้อความ</option>
                        <option value="single_choice">เลือก 1 คำตอบ</option>
                        <option value="multi_choice">เลือกได้หลายคำตอบ</option>
                      </select>
                    </label>
                  </div>
                  <div className="mt-4 grid w-full gap-4 md:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">
                        หัวข้อ / ส่วนของแบบประเมิน
                      </span>
                      <input
                        value={String(draft.section_key ?? "general")}
                        onChange={(event) =>
                          setDraft((current) => ({ ...current, section_key: event.target.value }))
                        }
                        placeholder="เช่น ข้อมูลทั่วไป หรือ ด้านวิทยากรและการจัดอบรม"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#002d62] focus:ring-4 focus:ring-[#002d62]/10"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">
                        ช่วงคะแนน (ต่ำสุด – สูงสุด)
                      </span>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={1}
                          value={Number(draft.scale_min ?? 1)}
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              scale_min: Number(event.target.value),
                            }))
                          }
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                          aria-label="คะแนนต่ำสุด"
                        />
                        <input
                          type="number"
                          min={2}
                          value={Number(draft.scale_max ?? 5)}
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              scale_max: Number(event.target.value),
                            }))
                          }
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                          aria-label="คะแนนสูงสุด"
                        />
                      </div>
                    </label>
                    {["single_choice", "multi_choice"].includes(String(draft.question_type)) && (
                      <div className="block min-w-0 w-full rounded-xl border border-slate-200 bg-white p-4 sm:p-5 md:col-span-2">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-700">ตัวเลือกคำตอบ</span>
                          <span className="text-xs text-slate-500">เพิ่มทีละข้อ ไม่ต้องคั่นด้วยเครื่องหมาย</span>
                        </div>
                        <div className="space-y-2">
                          {(Array.isArray(draft.options) ? draft.options : []).map((option, index) => (
                            <div key={index} className="flex items-center gap-2">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-500">{index + 1}</span>
                              <input
                                value={String(option ?? "")}
                                onChange={(event) =>
                                  setDraft((current) => ({
                                    ...current,
                                    options: (Array.isArray(current.options) ? current.options : []).map((item, itemIndex) => itemIndex === index ? event.target.value : item),
                                  }))
                                }
                                placeholder={`พิมพ์ตัวเลือกที่ ${index + 1}`}
                                aria-label={`ตัวเลือกที่ ${index + 1}`}
                                className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((current) => ({
                                    ...current,
                                    options: (Array.isArray(current.options) ? current.options : []).filter((_, itemIndex) => itemIndex !== index),
                                  }))
                                }
                                aria-label={`ลบตัวเลือกที่ ${index + 1}`}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((current) => ({
                                ...current,
                                options: [...(Array.isArray(current.options) ? current.options : []), ""],
                              }))
                            }
                            className="mt-1 inline-flex h-10 items-center gap-2 rounded-xl border border-dashed border-blue-300 px-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
                          >
                            <span className="text-lg leading-none">+</span>
                            เพิ่มตัวเลือก
                          </button>
                        </div>
                        <p className="mt-2 text-xs text-slate-500">ผู้ตอบจะเห็นตัวเลือกแยกเป็นข้อ ๆ ตามลำดับนี้</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 self-start rounded-xl bg-white px-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200">
                      <input
                        type="checkbox"
                        checked={draft.required !== false}
                        onChange={(event) =>
                          setDraft((current) => ({ ...current, required: event.target.checked }))
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#002d62] focus:ring-[#002d62]"
                      />
                      คำถามบังคับ
                    </label>
                    <AdminButton
                      variant="primary"
                      icon={<Save className="h-4 w-4" />}
                      className="h-11 w-full justify-center sm:w-auto sm:min-w-44"
                      onClick={() => void saveQuestion()}
                    >
                      บันทึกคำถาม
                    </AdminButton>
                  </div>

                  <div className="mt-5 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50/80 to-white p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-800">ตัวอย่างหน้าตาแบบประเมิน</p>
                        <p className="mt-1 text-xs text-slate-500">ตัวอย่างที่ผู้ตอบจะเห็น โดยอัปเดตตามข้อมูลที่กำลังแก้ไข</p>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-blue-700 ring-1 ring-blue-100">Preview</span>
                    </div>
                    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                      <p className="text-sm font-semibold leading-6 text-slate-900">
                        {String(draft.question_text ?? "").trim() || "ข้อความคำถามจะแสดงที่นี่"}
                        {draft.required !== false && <span className="ml-1 text-red-500">*</span>}
                      </p>
                      {draft.question_type === "rating" ? (
                        <div className="mt-4">
                          <div className="grid grid-cols-5 gap-2">
                            {Array.from({ length: Math.min(10, Math.max(0, Number(draft.scale_max ?? 5) - Number(draft.scale_min ?? 1) + 1)) }, (_, index) => Number(draft.scale_min ?? 1) + index).map((score) => (
                              <div key={score} className="flex h-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-600">{score}</div>
                            ))}
                          </div>
                          <div className="mt-2 flex justify-between text-[11px] text-slate-400">
                            <span>น้อยที่สุด</span><span>มากที่สุด</span>
                          </div>
                        </div>
                      ) : draft.question_type === "text" ? (
                        <div className="mt-3 h-20 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400">พิมพ์คำตอบของคุณ...</div>
                      ) : (
                        <div className="mt-3 space-y-2">
                          {(Array.isArray(draft.options) && draft.options.length ? draft.options : ["ตัวเลือก A", "ตัวเลือก B"]).map((option, index) => (
                            <div key={index} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600">
                              <span className={draft.question_type === "multi_choice" ? "h-4 w-4 rounded border border-slate-300" : "h-4 w-4 rounded-full border border-slate-300"} />
                              {String(option ?? "")}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <p className="mt-3 text-[11px] leading-5 text-slate-500">หมายเหตุ: เป็นตัวอย่างการแสดงผลเท่านั้น ยังไม่มีการบันทึกหรือส่งคำตอบ</p>
                  </div>
                </div>

                <div className="order-1 min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:order-1">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">รายการคำถาม</h3>
                      <p className="mt-1 text-xs text-slate-500">เลือกคำถามเพื่อแก้ไข และดูรายการแยกตามหัวข้อ</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#1455a0]">
                      {selected.questions.length} ข้อ
                    </span>
                  </div>

                  <div className="mt-4">
                    <input
                      value={questionListSearch}
                      onChange={(event) => setQuestionListSearch(event.target.value)}
                      placeholder="ค้นหาข้อคำถาม..."
                      aria-label="ค้นหาข้อคำถาม"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div className="mt-4 max-h-[680px] space-y-4 overflow-y-auto pr-1">
                    {selected.questions.length === 0 ? (
                      <AdminEmptyState title="ยังไม่มีคำถาม" description="เพิ่มคำถามแรกของแบบประเมินนี้จากช่องด้านบน" />
                    ) : questionGroups.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                        ไม่พบคำถามที่ตรงกับคำค้นหา
                      </div>
                    ) : (
                      questionGroups.map((group) => {
                        const collapsed = collapsedQuestionSections.includes(group.key);
                        return (
                          <section key={group.key} className="overflow-hidden rounded-xl border border-slate-200">
                            <button
                              type="button"
                              onClick={() => setCollapsedQuestionSections((current) => collapsed ? current.filter((key) => key !== group.key) : [...current, group.key])}
                              aria-expanded={!collapsed}
                              className="flex w-full items-center justify-between gap-3 bg-slate-50 px-3 py-3 text-left transition hover:bg-blue-50/70"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="text-xs font-bold text-slate-700">{group.title}</span>
                                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">{group.questions.length} ข้อ</span>
                              </span>
                              <span className="shrink-0 text-slate-400">{collapsed ? "แสดงคำถาม" : "ย่อรายการ"}</span>
                            </button>
                            {!collapsed && (
                              <div className="space-y-2 p-2">
                                {group.questions.map(({ question, index }) => {
                                  const active = draft.id === question.id;
                                  const typeLabels: Record<string, string> = {
                                    rating: "ให้คะแนน",
                                    text: "คำตอบแบบข้อความ",
                                    single_choice: "เลือก 1 คำตอบ",
                                    multi_choice: "เลือกได้หลายคำตอบ",
                                  };
                                  return (
                                    <div
                                      key={question.id}
                                      className={`rounded-xl border p-3 transition ${active ? "border-blue-300 bg-blue-50/60 shadow-sm" : "border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50"}`}
                                    >
                                      <div className="flex items-start gap-2.5">
                                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-bold text-slate-600">
                                          {String(index + 1).padStart(2, "0")}
                                        </span>
                                        <button type="button" onClick={() => setDraft(question)} className="min-w-0 flex-1 text-left">
                                          <span className="block break-words text-sm font-semibold leading-5 text-slate-900">{question.question_text}</span>
                                          <span className="mt-2 flex flex-wrap items-center gap-1.5">
                                            <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600">{typeLabels[question.question_type] || question.question_type}</span>
                                            {question.question_type === "rating" && (
                                              <span className="rounded-md bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700">คะแนน {question.scale_min}–{question.scale_max}</span>
                                            )}
                                            <span className={`rounded-md px-2 py-1 text-[10px] font-medium ${question.required ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{question.required ? "จำเป็น" : "ไม่บังคับ"}</span>
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setDraft(question)}
                                          aria-label={`แก้ไขคำถาม ${index + 1}`}
                                          className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-blue-100 hover:text-blue-700"
                                        >
                                          <FileText className="h-4 w-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void deactivate(question)}
                                          aria-label="ปิดใช้งานคำถาม"
                                          className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </section>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="grid min-h-[520px] place-items-center p-8">
              <AdminEmptyState
                title="เลือกแบบประเมิน"
                description="เลือกแบบประเมินจากรายการด้านซ้ายเพื่อเริ่มจัดการคำถาม"
              />
            </div>
          )}
        </AdminCard>
      </div>}
    </div>
      {previewSurvey && (
        <SurveyPreviewModal survey={previewSurvey} onClose={() => setPreviewSurvey(null)} />
      )}
      {qrSurvey && (
        <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="survey-qr-title">
          <div className="my-8 w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1455a0]">แบบประเมินสาธารณะ</p>
                <h2 id="survey-qr-title" className="mt-1 text-xl font-bold text-[#002d62]">คิวอาร์โค้ดแบบประเมิน</h2>
                <p className="mt-1 text-sm text-slate-600">{qrSurvey.title || "แบบประเมินกิจกรรม"}</p>
              </div>
              <button type="button" onClick={() => setQrSurvey(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="ปิดคิวอาร์โค้ด"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-5 grid place-items-center rounded-2xl border border-slate-200 bg-white p-5">
              <img src={qrImageUrl} alt="คิวอาร์โค้ดสำหรับเปิดแบบประเมิน" className="h-64 w-64 max-w-full object-contain" />
              <p className="mt-3 text-center text-sm font-semibold text-slate-800">สแกนเพื่อเปิดแบบประเมิน</p>
              <p className="mt-1 text-center text-xs text-slate-500">ผู้ตอบสามารถส่งคำตอบได้โดยไม่ต้องเข้าสู่ระบบ</p>
            </div>
            <label className="mt-4 block">
              <span className="mb-1 block text-xs font-semibold text-slate-600">ลิงก์สาธารณะ</span>
              <input readOnly value={publicSurveyUrl(qrSurvey.id)} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700" onFocus={(event) => event.currentTarget.select()} />
            </label>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <AdminButton variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={() => void copySurveyLink(qrSurvey)}>คัดลอกลิงก์</AdminButton>
              <AdminButton variant="secondary" icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open(publicSurveyUrl(qrSurvey.id), "_blank", "noopener,noreferrer")}>เปิดหน้าแบบประเมิน</AdminButton>
              <AdminButton variant="primary" icon={<Download className="h-4 w-4" />} onClick={() => void downloadSurveyQr()} disabled={qrDownloading}>{qrDownloading ? "กำลังดาวน์โหลด..." : "ดาวน์โหลดไฟล์ PNG"}</AdminButton>
            </div>
            <p className="mt-3 text-[11px] leading-5 text-slate-400">คิวอาร์โค้ดสร้างจากลิงก์สาธารณะของแบบประเมินที่เปิดใช้งาน</p>
          </div>
        </div>
      )}
    </section>
  );
}

function SurveyPreviewModal({ survey, onClose }: { survey: AdminSurvey; onClose: () => void }) {
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const questionCount = survey.questions.length;
  const answeredCount = survey.questions.filter((question) => {
    const value = answers[question.id];
    return Array.isArray(value) ? value.length > 0 : typeof value === "string" && value.trim().length > 0;
  }).length;
  const progress = questionCount ? Math.round((answeredCount / questionCount) * 100) : 0;
  const sectionTitles: Record<string, string> = {
    satisfaction_content: "ความพึงพอใจด้านเนื้อหาและวิทยากร",
    satisfaction_practice: "ความพึงพอใจด้านกิจกรรมและการฝึกปฏิบัติ",
    satisfaction_management: "ความพึงพอใจด้านการบริหารจัดการ",
    satisfaction_overall: "ความพึงพอใจโดยภาพรวม",
    feedback: "ข้อเสนอแนะ",
    general: "คำถามประเมิน",
  };
  const groups = survey.questions.reduce<Array<{ key: string; title: string; questions: SurveyQuestion[] }>>((items, question) => {
    const key = question.section_key || "general";
    let group = items.find((item) => item.key === key);
    if (!group) {
      group = { key, title: sectionTitles[key] || key.replace(/[_-]+/g, " "), questions: [] };
      items.push(group);
    }
    group.questions.push(question);
    return items;
  }, []);

  function setAnswer(question: SurveyQuestion, value: string) {
    setAnswers((current) => ({ ...current, [question.id]: value }));
  }

  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto bg-[#fffdf7] text-[#183153]" role="dialog" aria-modal="true" aria-labelledby="survey-preview-title">
      <div className="sticky top-0 z-30 flex min-h-10 items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 py-2">
        <p className="text-xs font-bold text-amber-900">โหมดดูตัวอย่างสำหรับผู้ดูแล · คำตอบจะไม่ถูกส่งหรือบันทึก</p>
        <button type="button" onClick={onClose} className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"><X className="h-3.5 w-3.5" /> ปิดตัวอย่าง</button>
      </div>
      <header className="w-full border-b-[3px] border-[#d6b34a] bg-[#102d55] text-white">
        <div className="mx-auto flex min-h-[76px] w-full max-w-[560px] flex-col items-center justify-center gap-2 px-3 py-3 sm:flex-row sm:justify-between sm:gap-3 sm:px-0 sm:py-0">
          <div className="flex w-full items-center justify-center gap-2.5 sm:w-auto sm:min-w-0 sm:flex-1 sm:justify-start">
            <div className="flex shrink-0 items-center gap-1">
              <img src="/mahidol-logo.png" alt="มหาวิทยาลัยมหิดล" className="h-9 w-[68px] rounded bg-white object-contain p-1" />
              <img src="/envi-logo.jpg" alt="คณะสิ่งแวดล้อมและทรัพยากรศาสตร์" className="h-9 w-[42px] rounded bg-white object-contain p-1" />
              <img src="/social-engagement-logo.png" alt="งานพันธกิจเพื่อสังคม" className="h-9 w-[30px] rounded bg-white object-contain p-1" />
            </div>
            <div className="hidden min-w-0 leading-tight sm:block">
              <p className="text-xs font-bold text-white sm:text-sm">งานพันธกิจเพื่อสังคม</p>
              <p className="mt-0.5 text-[9px] font-medium leading-4 text-white/90 sm:text-[10px]">คณะสิ่งแวดล้อมและทรัพยากรศาสตร์</p>
              <p className="text-[9px] leading-3 text-white/65">มหาวิทยาลัยมหิดล</p>
            </div>
          </div>
          <div className="flex w-full flex-col items-center gap-2 sm:w-auto sm:flex-row sm:justify-end">
            <div className="text-center sm:hidden"><p className="text-xs font-bold leading-5 text-white">งานพันธกิจเพื่อสังคม</p><p className="text-[10px] leading-4 text-white/75">คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ · มหาวิทยาลัยมหิดล</p></div>
            <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-white/20 bg-white/5 px-3 py-2 text-[10px] text-white/90"><ClipboardList className="h-3.5 w-3.5" /> ระบบแบบประเมินออนไลน์</span>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-[556px] px-3 pb-10 pt-7 sm:px-0 sm:pt-12">
        <div className="overflow-hidden rounded-[9px] border border-[#e8e3d8] bg-white shadow-[0_5px_18px_rgba(25,45,75,0.06)]">
          <div className="grid min-h-[102px] grid-cols-1 sm:grid-cols-[1.8fr_1fr]">
            <div className="border-l-[4px] border-[#b51f43] px-4 py-4 sm:px-5">
              <p className="text-[9px] font-bold tracking-wide text-[#b51f43]">แบบประเมินกิจกรรม</p>
              <h1 id="survey-preview-title" className="mt-2 text-[17px] font-semibold leading-6 text-[#12345b]">{survey.title || "แบบประเมินกิจกรรม"}</h1>
              <p className="mt-1 text-[10px] leading-4 text-slate-500">{survey.welcome_text || "แบบประเมินเพื่อรับฟังความคิดเห็นและนำไปพัฒนาการจัดกิจกรรมให้มีประสิทธิภาพยิ่งขึ้น"}</p>
            </div>
            <div className="border-t border-[#eee4d0] bg-[#fff8e9] px-4 py-4 sm:border-l sm:border-t-0">
              <p className="flex items-center gap-2 text-[10px] font-bold text-[#b51f43]"><ClipboardList className="h-3.5 w-3.5" /> กิจกรรม</p>
              <p className="mt-2 text-[11px] font-semibold leading-5 text-[#183153]">แบบประเมินกิจกรรม</p>
              <p className="mt-1 text-[9px] text-slate-400">ใช้เวลาประมาณ 3–5 นาที · {questionCount} คำถาม</p>
            </div>
          </div>
        </div>
        <section className="mt-3 flex items-start gap-3 rounded-[9px] border border-[#eee2c9] bg-[#fff8e9] px-3 py-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[#f0dfbd] bg-white text-[#b51f43]"><ClipboardList className="h-4 w-4" /></span>
          <div className="min-w-0"><h2 className="text-[11px] font-semibold text-[#183153]">ยินดีต้อนรับสู่แบบประเมิน</h2><p className="mt-1 text-[9px] leading-4 text-slate-500">กรุณาตอบคำถามตามความคิดเห็นของท่าน ข้อมูลคำตอบจะถูกเก็บเป็นความลับและใช้เพื่อการพัฒนากิจกรรมเท่านั้น</p></div>
        </section>
        <section className="mt-3 rounded-[9px] border border-[#dce3ec] bg-white px-3 py-3">
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-[9px] font-semibold text-[#183153]">ความคืบหน้า</p><p className="mt-1 text-[8px] text-slate-400">ตอบแล้ว {answeredCount} จาก {questionCount} ข้อ</p></div>
            <div className="flex min-w-0 flex-1 items-center gap-3 pl-3"><div className="h-[5px] flex-1 overflow-hidden rounded-full bg-[#edf1f5]"><div className="h-full rounded-full bg-[#b51f43] transition-all" style={{ width: String(progress) + "%" }} /></div><span className="text-[9px] font-bold tabular-nums text-[#b51f43]">{progress}%</span></div>
          </div>
        </section>
        <div className="mt-4 space-y-4">
          {groups.map((group) => (
            <section key={group.key}>
              <div className="mb-2 flex items-center gap-2"><h2 className="shrink-0 text-[10px] font-bold text-[#b51f43]">{group.title}</h2><div className="h-px flex-1 bg-[#e8e2d9]" /></div>
              <div className="space-y-3">
                {group.questions.map((question) => (
                  <section key={question.id} id={"preview-question-" + question.id} className="rounded-[9px] border border-[#e0e6ed] bg-white px-3 py-3 shadow-[0_2px_8px_rgba(25,45,75,0.025)]">
                    <div className="min-w-0">
                      <h3 className="text-[10px] font-semibold leading-5 text-[#183153]">{question.order_index}. {question.question_text}{question.required && <span className="ml-1 text-[#b51f43]">*</span>}</h3>
                      {question.question_type === "rating" && <>
                        <div className="mt-2 flex items-center justify-between text-[8px] text-slate-400"><span>น้อยที่สุด</span><span>มากที่สุด</span></div>
                        <div
                          className="mt-1 grid w-full gap-2"
                          style={{
                            gridTemplateColumns: `repeat(${Math.max(1, question.scale_max - question.scale_min + 1)}, minmax(0, 1fr))`,
                          }}
                        >
                          {Array.from({ length: Math.max(0, question.scale_max - question.scale_min + 1) }, (_, i) => question.scale_min + i).map((score) => (
                            <label key={score} className="min-w-0 cursor-pointer">
                              <input type="radio" name={"preview-" + question.id} value={score} checked={answers[question.id] === String(score)} onChange={() => setAnswer(question, String(score))} className="peer sr-only" />
                              <span className="grid h-9 w-full place-items-center rounded-[5px] border border-[#d4dce6] bg-white text-[10px] font-medium text-[#183153] transition peer-checked:border-[#b51f43] peer-checked:bg-[#b51f43] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#b51f43]/20">{score}</span>
                            </label>
                          ))}
                        </div>
                      </>}
                      {question.question_type === "text" && <textarea value={String(answers[question.id] ?? "")} onChange={(event) => setAnswer(question, event.target.value)} rows={3} placeholder="พิมพ์ความคิดเห็นหรือข้อเสนอแนะของท่าน..." className="mt-2 w-full rounded-md border border-[#d4dce6] bg-white px-3 py-2 text-[11px] leading-5 outline-none focus:border-[#b51f43] focus:ring-2 focus:ring-[#b51f43]/10" />}
                      {(question.question_type === "single_choice" || question.question_type === "multi_choice") && <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {(Array.isArray(question.options) ? question.options : []).map((option, optionIndex) => {
                          const label = String(option);
                          const current = answers[question.id];
                          const checked = question.question_type === "multi_choice" ? Array.isArray(current) && current.includes(label) : current === label;
                          return <label key={optionIndex} className="flex cursor-pointer items-center gap-2 rounded-md border border-[#d4dce6] px-3 py-2 text-[10px] text-slate-700 has-[:checked]:border-[#b51f43] has-[:checked]:bg-[#fff8f9]"><input type={question.question_type === "multi_choice" ? "checkbox" : "radio"} name={"preview-" + question.id} checked={checked} onChange={() => {
                            if (question.question_type === "multi_choice") {
                              setAnswers((currentAnswers) => {
                                const existing = currentAnswers[question.id];
                                const values = Array.isArray(existing) ? existing : [];
                                return { ...currentAnswers, [question.id]: values.includes(label) ? values.filter((item) => item !== label) : [...values, label] };
                              });
                            } else setAnswer(question, label);
                          }} className="h-3.5 w-3.5 shrink-0 accent-[#b51f43]" /><span>{label}</span></label>;
                        })}
                      </div>}
                    </div>
                  </section>
                ))}
              </div>
            </section>
          ))}
        </div>
        <section className="mt-4 flex flex-col gap-3 rounded-[9px] border border-[#e0e6ed] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-[10px] font-semibold text-[#183153]">ตรวจสอบคำตอบก่อนส่ง</p><p className="mt-1 text-[9px] text-slate-500">ตัวอย่างปุ่มส่งแบบประเมิน · ระบบไม่บันทึกคำตอบ</p></div>
          <button type="button" disabled className="inline-flex min-h-9 cursor-not-allowed items-center justify-center gap-2 rounded-md bg-slate-300 px-5 py-2 text-[10px] font-semibold text-white">ส่งแบบประเมิน (ปิดใช้งานในโหมดตัวอย่าง)</button>
        </section>
        <footer className="mt-6 border-t border-[#e8e2d9] pt-4 text-center text-[9px] leading-4 text-slate-400">มหาวิทยาลัยมหิดล · คณะสิ่งแวดล้อมและทรัพยากรศาสตร์ · งานพันธกิจเพื่อสังคม</footer>
        <div className="mt-5 flex justify-center"><button type="button" onClick={onClose} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#d4dce6] bg-white px-5 text-xs font-semibold text-[#183153] hover:bg-slate-50"><X className="h-3.5 w-3.5" /> ปิดหน้าตัวอย่าง</button></div>
      </div>
    </div>
  );
}


function SurveyTestResponsesModal({ survey, onClose }: { survey: AdminSurvey; onClose: () => void }) {
  const [rows, setRows] = useState<SurveyTestResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getSurveyTestResponses(survey.id)
      .then((data) => { if (active) setRows(data); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : "โหลดผลทดสอบไม่สำเร็จ"); })
      .finally(() => { if (active) setLoading(false); });    return () => { active = false; };
  }, [survey.id]);

  async function remove(row: SurveyTestResponse) {
    if (!window.confirm("ยืนยันลบคำตอบทดสอบรายการนี้?")) return;
    setDeletingId(row.id);
    try {
      await deleteSurveyTestResponse(survey.id, row.id);
      setRows((items) => items.filter((item) => item.id !== row.id));
      toast.success("ลบคำตอบทดสอบแล้ว");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ลบคำตอบทดสอบไม่สำเร็จ");
    } finally {
      setDeletingId("");
    }
  }

  return (
    <div className="fixed inset-0 z-[110] grid place-items-center overflow-y-auto bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="survey-test-responses-title">
      <div className="my-8 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">ข้อมูลแยกจากผลจริง</p>
            <h2 id="survey-test-responses-title" className="mt-1 text-xl font-bold text-[#002d62]">ผลการทดสอบแบบประเมิน</h2>
            <p className="mt-1 text-sm text-slate-600">{survey.title || "แบบประเมินกิจกรรม"}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="ปิด"><X className="h-5 w-5" /></button>
        </div>
        {loading ? <p className="py-10 text-center text-sm text-slate-500">กำลังโหลด...</p> : error ? <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : rows.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">ยังไม่มีคำตอบทดสอบ</p> : (
          <div className="mt-5 space-y-3">
            {rows.map((row, index) => (
              <article key={row.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">รายการทดสอบ #{rows.length - index}</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(row.created_at).toLocaleString("th-TH")} · {row.answers.length} คำตอบ</p>
                  </div>
                  <button type="button" disabled={deletingId === row.id} onClick={() => void remove(row)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" />{deletingId === row.id ? "กำลังลบ..." : "ลบข้อมูลทดสอบ"}</button>
                </div>
                <div className="mt-3 space-y-2">
                  {row.answers.map((answer, answerIndex) => {
                    const question = survey.questions.find((item) => item.id === answer.questionId);
                    const value = typeof answer.number === "number" ? String(answer.number) : Array.isArray(answer.options) ? answer.options.join(", ") : String(answer.text ?? "");
                    return <div key={answer.questionId} className="rounded-lg bg-slate-50 px-3 py-2 text-xs"><p className="font-semibold text-slate-700">{answerIndex + 1}. {question?.question_text ?? "คำถามที่ถูกปิดใช้งาน"}</p><p className="mt-1 whitespace-pre-wrap text-slate-600">{value || "—"}</p></div>;
                  })}
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="mt-5 flex justify-end"><AdminButton variant="secondary" onClick={onClose}>ปิดหน้าต่าง</AdminButton></div>
      </div>
    </div>
  );
}