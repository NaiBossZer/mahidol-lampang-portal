import { getSupabaseUser, isAdminRole, json, supabaseConfig, hasAdminPermission } from "../auth/_shared";
type Env = Record<string, unknown>;
type Row = Record<string, unknown>;
function cookieValue(r: Request, n: string) {
  const p = (r.headers.get("Cookie") ?? "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(`${n}=`));
  return p ? decodeURIComponent(p.slice(n.length + 1)) : null;
}
async function sb<T>(env: Env, token: string, path: string) {
  const { url, key, configured } = supabaseConfig(env);
  if (!configured) throw new Error("Supabase is not configured");

  // PostgREST applies a server-side max-rows limit (commonly 1,000).
  // Read every page so activity summaries never silently omit later answers.
  const pageSize = 1000;
  const rows: unknown[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const r = await fetch(`${url}/rest/v1/${path}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        Range: `${offset}-${offset + pageSize - 1}`,
        "Range-Unit": "items",
      },
    });
    const b = await r.json().catch(() => null);
    if (!r.ok) throw new Error(`Supabase REST ${r.status}`);
    if (!Array.isArray(b)) throw new Error("Unexpected Supabase response");
    rows.push(...b);
    if (b.length < pageSize) break;
  }
  return rows as T;
}
async function activitySurveySummary(env: Env, token: string, activityId: string) {
  const { url, key, configured } = supabaseConfig(env);
  if (!configured) throw new Error("Supabase is not configured");
  const response = await fetch(`${url}/rest/v1/rpc/get_public_activity_survey_summary`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ target_activity_id: activityId }),
  });
  if (!response.ok) throw new Error(`Survey summary RPC ${response.status}`);
  return await response.json() as {
    respondents?: number;
    answeredScores?: number;
    averageScore?: number | null;
    sections?: Array<{
      sectionKey?: string;
      questionCount?: number;
      answeredScores?: number;
      averageScore?: number | null;
    }>;
  } | null;
}
function numeric(value: unknown): number | null {
  const n = Number(value);
  return value !== null && value !== undefined && value !== "" && Number.isFinite(n) ? n : null;
}
export async function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method !== "GET")
    return json({ success: false, error: "Method Not Allowed" }, 405, { Allow: "GET" });
  const u = await getSupabaseUser(request, env);
  const role = u?.app_metadata?.role;
  const token = cookieValue(request, "sb_access_token");
  if (!u || !isAdminRole(role) || !token)
    return json({ success: false, error: "Unauthorized" }, 401);
  if (!hasAdminPermission(role, "survey.read"))
    return json({ success: false, error: "Forbidden" }, 403);
  try {
    const [responses, questions, answers, activities, occurrences, surveys] = await Promise.all([
      sb<Row[]>(env, token, "survey_responses?select=id,activity_id,occurrence_id,survey_id,submitted_at,age_group,affiliation,feedback,p2_location,p2_schedule,p2_readiness,p2_reception,p2_overall,p3_interest,p3_content,p3_clarity,p3_benefit,p3_application,p4_knowledge,p4_inspiration,p4_community_resource,p4_future_return&order=submitted_at.desc,id.asc"),
      sb<Row[]>(env, token, "survey_questions?select=id,survey_id,section_key,question_text,question_type,scale_min,scale_max,active&order=order_index.asc,id.asc"),
      sb<Row[]>(env, token, "survey_answers?select=id,response_id,question_id,answer_number&order=id.asc"),
      sb<Row[]>(env, token, "activities?select=id,title,slug,status&order=activity_date.desc,id.asc"),
      sb<Row[]>(env, token, "activity_occurrences?select=id,activity_id,occurrence_no,status&order=id.asc"),
      sb<Row[]>(env, token, "occurrence_surveys?select=id,occurrence_id,title,enabled&order=id.asc"),
    ]);

    const questionById = new Map(questions.map((q) => [String(q.id), q]));
    const responseById = new Map(responses.map((r) => [String(r.id), r]));
    const answerRows = answers.flatMap((answer) => {
      const response = responseById.get(String(answer.response_id));
      const question = questionById.get(String(answer.question_id));
      const score = numeric(answer.answer_number);
      if (!response || !question || question.question_type !== "rating" || question.active !== true || score === null)
        return [];
      const min = numeric(question.scale_min) ?? 1;
      const max = numeric(question.scale_max) ?? 5;
      if (score < min || score > max) return [];
      return [{ activityId: String(response.activity_id), responseId: String(response.id), sectionKey: String(question.section_key ?? "general"), questionId: String(question.id), score }];
    });

    // The current ADMIN designation is stored as app_metadata.is_admin=true.
    // Legacy RLS policies still hide raw survey tables from this canonical role,
    // so use the existing SECURITY DEFINER summary RPC for published activities.
    // It returns aggregate scores only and does not expose respondent details.
    const activitySummaries = await Promise.all(activities.map(async (activity) => {
      const activityId = String(activity.id);
      let rpcSummary: Awaited<ReturnType<typeof activitySurveySummary>> = null;
      try {
        rpcSummary = await activitySurveySummary(env, token, activityId);
      } catch (error) {
        console.error("Activity survey summary RPC failed", activityId, error);
      }

      const activityResponses = responses.filter((r) => String(r.activity_id) === activityId);
      const scores = answerRows.filter((a) => a.activityId === activityId);
      const rpcRespondents = Number(rpcSummary?.respondents ?? 0);
      const rpcAnsweredScores = Number(rpcSummary?.answeredScores ?? 0);
      const useRpc = rpcRespondents > 0 || rpcAnsweredScores > 0;
      const sections = useRpc
        ? (rpcSummary?.sections ?? []).map((section) => ({
            sectionKey: String(section.sectionKey ?? "general"),
            questionCount: Number(section.questionCount ?? 0),
            answeredScores: Number(section.answeredScores ?? 0),
            averageScore: section.averageScore == null ? null : Number(section.averageScore),
          }))
        : [...new Set(scores.map((a) => a.sectionKey))].map((sectionKey) => {
            const sectionScores = scores.filter((a) => a.sectionKey === sectionKey);
            const questionIds = new Set(sectionScores.map((a) => a.questionId));
            return {
              sectionKey,
              questionCount: questionIds.size,
              answeredScores: sectionScores.length,
              averageScore: sectionScores.length ? sectionScores.reduce((sum, a) => sum + a.score, 0) / sectionScores.length : null,
            };
          });
      const occurrenceIds = new Set(occurrences.filter((o) => String(o.activity_id) === activityId).map((o) => String(o.id)));
      const linkedSurveys = surveys.filter((s) => occurrenceIds.has(String(s.occurrence_id)));
      return {
        activityId,
        title: String(activity.title ?? ""),
        slug: String(activity.slug ?? ""),
        status: String(activity.status ?? ""),
        respondents: useRpc ? rpcRespondents : new Set(activityResponses.map((r) => String(r.id))).size,
        answeredScores: useRpc ? rpcAnsweredScores : scores.length,
        averageScore: useRpc
          ? (rpcSummary?.averageScore == null ? null : Number(rpcSummary.averageScore))
          : scores.length ? scores.reduce((sum, a) => sum + a.score, 0) / scores.length : null,
        sections,
        surveyCount: linkedSurveys.length,
        enabledSurveyCount: linkedSurveys.filter((s) => s.enabled === true).length,
      };
    })).then((items) => items.filter((summary) => summary.respondents > 0 || summary.answeredScores > 0));

    const legacyScores = responses.flatMap((r) =>
      Object.entries(r)
        .filter(([k, v]) => /^p[234]_/.test(k) && typeof v === "number")
        .map(([, value]) => Number(value)),
    );
    const average = legacyScores.length ? legacyScores.reduce((a, value) => a + value, 0) / legacyScores.length : null;
    const rpcRespondents = activitySummaries.reduce((sum, activity) => sum + activity.respondents, 0);
    const rpcAnsweredScores = activitySummaries.reduce((sum, activity) => sum + activity.answeredScores, 0);
    const rpcScoreTotal = activitySummaries.reduce(
      (sum, activity) => sum + (activity.averageScore ?? 0) * activity.answeredScores,
      0,
    );
    const rpcAverage = rpcAnsweredScores ? rpcScoreTotal / rpcAnsweredScores : null;
    const summaryRespondents = responses.length || rpcRespondents;
    const summaryAnsweredScores = answerRows.length || rpcAnsweredScores || legacyScores.length;
    const summaryAverage = answerRows.length
      ? answerRows.reduce((sum, answer) => sum + answer.score, 0) / answerRows.length
      : rpcAnsweredScores ? rpcAverage : average;
    return json({
      success: true,
      data: {
        responses,
        questions,
        activitySummaries,
        summary: {
          respondents: summaryRespondents,
          answeredScores: summaryAnsweredScores,
          averageScore: summaryAverage,
          satisfactionPercent: summaryAverage == null
            ? null
            : Number(((summaryAverage / 5) * 100).toFixed(2)),
        },
      },
    });
  } catch (e) {
    console.error("/api/admin/survey-responses", e);
    return json(
      { success: false, error: e instanceof Error ? e.message : "ไม่สามารถโหลดผลแบบสอบถามได้" },
      500,
    );
  }
}
