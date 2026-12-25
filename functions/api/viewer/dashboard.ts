import { getSupabaseRestConfig, json, methodNotAllowed, supabaseRest } from "../_supabase-rest";
import { getAccessToken, getSupabaseUser, isAdminRole } from "../auth/_shared";

type Env = Record<string, unknown>;
type ActivityRow = { id: string; title: string; slug: string; activity_date: string | null; status: string; featured_image?: string | null; summary?: string | null; objective?: string | null; content?: string | null; outcomes?: string | null; impact?: string | null };
type SurveySummary = { respondents?: number; answeredScores?: number; averageScore?: number | null; sections?: Array<{ sectionKey?: string; questionCount?: number; answeredScores?: number; averageScore?: number | null }> };
type SurveyDetails = {
  questionScores?: Array<{
    questionId?: string; sectionKey?: string; orderIndex?: number; label?: string;
    answeredScores?: number; averageScore?: number | null;
  }>;
};

export async function onRequestGet({ request, env }: { request: Request; env: Env }) {
  if (!getSupabaseRestConfig(env).configured) return json({ success: false, error: "Supabase is not configured" }, 503);
  try {
    // Public dataset only: the database query itself excludes drafts and archived records.
    const viewerToken = getAccessToken(request);
    const user = await getSupabaseUser(request, env);
    if (!viewerToken || !user) return json({ success: false, error: "Unauthorized" }, 401);
    if (isAdminRole(user.app_metadata?.role)) return json({ success: false, error: "Forbidden" }, 403);

    // Server-side authorization: only approved Viewer accounts may access this aggregate endpoint.
    const { url, key } = getSupabaseRestConfig(env);
    const accessResponse = await fetch(
      `${url}/rest/v1/dashboard_viewer_access_requests?select=status&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
      { headers: { apikey: key, Authorization: `Bearer ${viewerToken}`, Accept: "application/json" }, cache: "no-store" },
    );
    if (!accessResponse.ok) return json({ success: false, error: "ไม่สามารถตรวจสอบสิทธิ์ Viewer ได้" }, 502);
    const accessRows = await accessResponse.json() as Array<{ status?: string }>;
    if (accessRows[0]?.status !== "approved") return json({ success: false, error: "Forbidden" }, 403);
    const rows = await supabaseRest<ActivityRow[]>(env, "activities", {
      select: "id,title,slug,activity_date,status,featured_image,summary,objective,content,outcomes,impact",
      status: "eq.published",
      order: "activity_date.desc",
    });
    const activities = await Promise.all(rows.map(async (activity) => {
      let surveySummary: SurveySummary | null = null;
      try {
        surveySummary = await supabaseRest<SurveySummary | null>(
          env,
          "rpc/get_public_activity_survey_summary",
          { target_activity_id: activity.id },
        );
      } catch (error) {
        // An unavailable aggregate must not expose raw survey answers or block published activities.
        console.error("Viewer public survey summary unavailable", activity.id, error);
      }
      let surveyDetails: SurveyDetails | null = null;
      try {
        const { url, key } = getSupabaseRestConfig(env);
        const detailResponse = await fetch(`${url}/rest/v1/rpc/get_public_activity_survey_details`, {
          method: "POST",
          headers: {
            apikey: key,
            Authorization: `Bearer ${viewerToken}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ target_activity_id: activity.id }),
          cache: "no-store",
        });
        if (!detailResponse.ok) {
          const detailError = await detailResponse.text().catch(() => "");
          throw new Error(`Survey details RPC failed (${detailResponse.status}): ${detailError.slice(0, 240)}`);
        }
        surveyDetails = await detailResponse.json() as SurveyDetails | null;
      } catch (error) {
        console.error("Viewer public survey details unavailable", activity.id, error);
      }
      return {
        id: String(activity.id),
        title: String(activity.title ?? ""),
        slug: String(activity.slug ?? ""),
        activityDate: String(activity.activity_date ?? ""),
        featuredImage: activity.featured_image ? String(activity.featured_image) : null,
        summary: activity.summary ? String(activity.summary) : null,
        objective: activity.objective ? String(activity.objective) : null,
        process: activity.content ? String(activity.content) : null,
        outcome: activity.outcomes ? String(activity.outcomes) : null,
        impact: activity.impact ? String(activity.impact) : null,
        respondents: Math.max(0, Number(surveySummary?.respondents ?? 0)),
        answeredScores: Math.max(0, Number(surveySummary?.answeredScores ?? 0)),
        averageScore: surveySummary?.averageScore == null ? null : Number(surveySummary.averageScore),
        sections: (surveySummary?.sections ?? []).map((section) => ({
          sectionKey: String(section.sectionKey ?? "general"),
          questionCount: Number(section.questionCount ?? 0),
          answeredScores: Number(section.answeredScores ?? 0),
          averageScore: section.averageScore == null ? null : Number(section.averageScore),
        })),
        questionScores: (surveyDetails?.questionScores ?? []).map((item) => ({
          questionId: String(item.questionId ?? ""),
          sectionKey: String(item.sectionKey ?? "general"),
          orderIndex: Number(item.orderIndex ?? 0),
          label: String(item.label ?? ""),
          answeredScores: Number(item.answeredScores ?? 0),
          averageScore: item.averageScore == null ? null : Number(item.averageScore),
        })),
      };
    }));
    const respondents = activities.reduce((sum, activity) => sum + activity.respondents, 0);
    const answeredScores = activities.reduce((sum, activity) => sum + activity.answeredScores, 0);
    const scoreTotal = activities.reduce((sum, activity) => sum + (activity.averageScore ?? 0) * activity.answeredScores, 0);
    return json({
      success: true,
      data: {
        publishedActivityCount: activities.length,
        respondents,
        answeredScores,
        averageScore: answeredScores ? Number((scoreTotal / answeredScores).toFixed(2)) : null,
        activities,
      },
    }, 200, { "Cache-Control": "no-store" });
  } catch (error) {
    console.error("GET /api/viewer/dashboard", error);
    return json({ success: false, error: "ไม่สามารถโหลดข้อมูลผลสัมฤทธิ์ที่เผยแพร่ได้" }, 500);
  }
}

export function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method === "GET") return onRequestGet({ request, env });
  return methodNotAllowed("GET");
}
