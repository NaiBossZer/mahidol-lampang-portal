import { getSupabaseUser, hasAdminPermission, isAdminRole, json, supabaseConfig } from "../auth/_shared";

type Env = Record<string, unknown>;

function cookieValue(request: Request, name: string) {
  const part = (request.headers.get("Cookie") ?? "")
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

export async function onRequestGet({ request, env }: { request: Request; env: Env }) {
  const user = await getSupabaseUser(request, env);
  const role = user?.app_metadata?.role;
  const token = cookieValue(request, "sb_access_token");
  if (!user || !isAdminRole(role) || !token) return json({ success: false, error: "Unauthorized" }, 401);
  if (!hasAdminPermission(role, "overview.read")) return json({ success: false, error: "Forbidden" }, 403);

  const { url, key, configured } = supabaseConfig(env);
  if (!configured) return json({ success: false, error: "Supabase is not configured" }, 503);

  try {
    const activityResponse = await fetch(
      `${url}/rest/v1/activities?select=id,title,status&order=activity_date.desc`,
      { headers: { apikey: key, Authorization: `Bearer ${token}`, Accept: "application/json" } },
    );
    if (!activityResponse.ok) throw new Error(`Activities request failed (${activityResponse.status})`);
    const activities = await activityResponse.json() as Array<{ id: string; title?: string; status?: string }>;

    const summaries = await Promise.all(activities.map(async (activity) => {
      const response = await fetch(`${url}/rest/v1/rpc/get_public_activity_survey_summary`, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ target_activity_id: activity.id }),
      });
      if (!response.ok) {
        console.error("Executive dashboard survey summary RPC failed", activity.id, response.status);
        return null;
      }
      const summary = await response.json() as {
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
      const respondents = Number(summary?.respondents ?? 0);
      const answeredScores = Number(summary?.answeredScores ?? 0);
      if (!respondents && !answeredScores) return null;

      // Return aggregate-only question and channel analytics. The RPC is SECURITY DEFINER
      // and intentionally excludes respondent IDs, names, comments, and other personal data.
      let details: {
        questionScores?: Array<{
          questionId?: string;
          sectionKey?: string;
          orderIndex?: number;
          label?: string;
          answeredScores?: number;
          averageScore?: number | null;
        }>;
        channelDistribution?: Array<{ label?: string; count?: number }>;
      } | null = null;
      const detailResponse = await fetch(`${url}/rest/v1/rpc/get_public_activity_survey_details`, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ target_activity_id: activity.id }),
      });
      if (detailResponse.ok) details = await detailResponse.json();
      else console.error("Executive dashboard survey details RPC failed", activity.id, detailResponse.status);

      return {
        activityId: activity.id,
        title: String(activity.title ?? ""),
        status: String(activity.status ?? ""),
        respondents,
        answeredScores,
        averageScore: summary?.averageScore == null ? null : Number(summary.averageScore),
        sections: (summary?.sections ?? []).map((section) => ({
          sectionKey: String(section.sectionKey ?? "general"),
          questionCount: Number(section.questionCount ?? 0),
          answeredScores: Number(section.answeredScores ?? 0),
          averageScore: section.averageScore == null ? null : Number(section.averageScore),
        })),
        questionScores: (details?.questionScores ?? []).map((item) => ({
          questionId: String(item.questionId ?? ""),
          sectionKey: String(item.sectionKey ?? "general"),
          orderIndex: Number(item.orderIndex ?? 0),
          label: String(item.label ?? ""),
          answeredScores: Number(item.answeredScores ?? 0),
          averageScore: item.averageScore == null ? null : Number(item.averageScore),
        })),
        channelDistribution: (details?.channelDistribution ?? []).map((item) => ({
          label: String(item.label ?? "อื่นๆ"),
          count: Number(item.count ?? 0),
        })),
      };
    }));

    return json({ success: true, data: summaries.filter(Boolean) });
  } catch (error) {
    console.error("GET /api/admin/activity-survey-summaries", error);
    return json(
      { success: false, error: error instanceof Error ? error.message : "ไม่สามารถโหลดคะแนนประเมินได้" },
      500,
    );
  }
}

export function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method === "GET") return onRequestGet({ request, env });
  return json({ success: false, error: "Method Not Allowed" }, 405, { Allow: "GET" });
}
