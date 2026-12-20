import { getSupabaseUser, hasAdminPermission, isAdminRole, json, supabaseConfig } from "../auth/_shared";

type Env = Record<string, unknown>;
type RestParams = Record<string, string>;
type DashboardActivityRow = {
  id: string;
  title?: string | null;
  activity_date?: string | null;
  category?: string | null;
  status?: string | null;
  participant_count?: number | null;
  participants?: string | number | null;
  summary?: string | null;
  impact?: string | null;
  content?: string | null;
  objective?: string | null;
  key_activities?: unknown;
  outcomes?: string | null;
  featured_image?: string | null;
};
class DashboardQueryError extends Error {
  constructor(
    readonly table: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "DashboardQueryError";
  }
}

type DashboardMediaRow = {
  activity_id: string;
  public_url?: string | null;
  display_order?: number | null;
  created_at?: string | null;
};

async function supabaseUserRest<T>(
  env: Env,
  accessToken: string,
  table: string,
  params: RestParams = {},
): Promise<T> {
  const { url, key, configured } = supabaseConfig(env);
  if (!configured) throw new Error("Supabase is not configured");
  const query = new URLSearchParams(params);
  const response = await fetch(`${url}/rest/v1/${table}?${query.toString()}`, {
    headers: { apikey: key, Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    // Keep the upstream response in server logs only; it may contain schema details.
    throw new DashboardQueryError(
      table,
      response.status,
      `Supabase REST request failed for ${table} (HTTP ${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`,
    );
  }
  try {
    return (await response.json()) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON response";
    throw new DashboardQueryError(table, response.status, `Invalid JSON from Supabase table ${table}: ${message}`);
  }
}

function cookieValue(request: Request, name: string) {
  const header = request.headers.get("Cookie") ?? "";
  const part = header
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
}

function canonicalParticipantCount(row: DashboardActivityRow) {
  const canonical = Number(row.participant_count);
  if (Number.isFinite(canonical) && canonical >= 0) return canonical;
  const legacy = Number(row.participants);
  return Number.isFinite(legacy) && legacy >= 0 ? legacy : 0;
}

function toDashboardActivity(row: DashboardActivityRow, featuredImage: string) {
  const participantCount = canonicalParticipantCount(row);
  return {
    id: row.id,
    title: String(row.title ?? ""),
    activity_date: String(row.activity_date ?? ""),
    category: row.category ?? null,
    status: String(row.status ?? "draft"),
    participants: participantCount,
    summary: row.summary ?? null,
    content: row.content ?? null,
    objective: row.objective ?? null,
    process: Array.isArray(row.key_activities) ? row.key_activities.map(String).join("\n") : String(row.key_activities ?? ""),
    outcome: row.outcomes ?? null,
    impact: row.impact ?? null,
    featured_image: featuredImage,
  };
}

async function onRequestGetInner({ request, env }: { request: Request; env: Env }) {
  const user = await getSupabaseUser(request, env);
  const role = user?.app_metadata?.role;
  if (!user || !isAdminRole(role)) return json({ success: false, error: "Forbidden" }, 403);
  if (!hasAdminPermission(role, "overview.read")) return json({ success: false, error: "Forbidden" }, 403);
  const accessToken = cookieValue(request, "sb_access_token");
  if (!accessToken) return json({ success: false, error: "Unauthorized" }, 401);

  try {
    const config = supabaseConfig(env);
    if (!config.configured) {
      console.error("GET /api/admin/dashboard: Supabase environment is not configured", {
        hasSupabaseUrl: Boolean(config.url),
        hasSupabaseKey: Boolean(config.key),
      });
      return json(
        { success: false, error: "Supabase is not configured for this Preview deployment", code: "DASHBOARD_SUPABASE_NOT_CONFIGURED" },
        503,
      );
    }

    const [
      activities,
      occurrences,
      centers,
      organizations,
      surveys,
      surveyQuestions,
      surveyAnswers,
      responses,
      activityCenters,
      activityOrganizers,
      activityMedia,
    ] = await Promise.all([
      supabaseUserRest<DashboardActivityRow[]>(env, accessToken, "activities", {
        select: "id,title,activity_date,category,status,participant_count,participants,summary,content,objective,key_activities,outcomes,impact,featured_image",
        order: "activity_date.desc",
      }),
      supabaseUserRest(env, accessToken, "activity_occurrences", {
        select:
          "id,activity_id,occurrence_no,start_at,end_at,status,cancellation_reason,participant_count,location_type,location_detail",
        order: "start_at.desc",
      }),
      supabaseUserRest(env, accessToken, "learning_centers", {
        select: "id,name,slug,type,status",
        status: "eq.active",
        order: "name.asc",
      }),
      supabaseUserRest(env, accessToken, "organizations", {
        select: "id,name,organization_type,parent_organization_id,status,display_order",
        status: "eq.active",
        order: "display_order.asc,name.asc",
      }),
      supabaseUserRest(env, accessToken, "occurrence_surveys", {
        select: "id,occurrence_id,title,enabled,anonymous,open_at,close_at,welcome_text",
      }),
      supabaseUserRest(env, accessToken, "survey_questions", {
        select: "id,survey_id,section_key,question_type,question_text,order_index,active,scale_min,scale_max",
        active: "eq.true",
        order: "survey_id.asc,order_index.asc",
      }),
      supabaseUserRest(env, accessToken, "survey_answers", {
        select: "id,response_id,question_id,answer_number,answer_text,answer_options",
        order: "created_at.desc",
      }),
      supabaseUserRest(env, accessToken, "survey_responses", {
        select:
          "id,activity_id,occurrence_id,survey_id,participant_organization_id,submitted_at,age_group,affiliation,channels,p2_location,p2_schedule,p2_readiness,p2_reception,p2_overall,p3_interest,p3_content,p3_clarity,p3_benefit,p3_application,p4_knowledge,p4_inspiration,p4_community_resource,p4_future_return,feedback",
        order: "submitted_at.desc",
      }),
      supabaseUserRest(env, accessToken, "activity_learning_centers", {
        select: "activity_id,learning_center_id",
      }),
      supabaseUserRest(env, accessToken, "activity_organizers", {
        select: "activity_id,organization_id,organizer_role",
      }),
      supabaseUserRest<DashboardMediaRow[]>(env, accessToken, "activity_media", {
        select:
          "id,activity_id,occurrence_id,public_url,media_type,caption,is_post_event,display_order,status,created_at",
        is_post_event: "eq.true",
        status: "neq.archived",
        order: "display_order.asc,created_at.desc",
      }),
    ]);

    const activitiesWithMedia = activities.map((activity) =>
      toDashboardActivity(activity, String(activity.featured_image ?? "").trim()),
    );

    return json({
      success: true,
      data: {
        activities: activitiesWithMedia,
        occurrences,
        learningCenters: centers,
        organizations,
        surveys,
        surveyQuestions,
        surveyAnswers,
        responses,
        activityLearningCenters: activityCenters,
        activityOrganizers,
        activityMedia,
      },
    });
  } catch (error) {
    if (error instanceof DashboardQueryError) {
      console.error("GET /api/admin/dashboard query failure", {
        table: error.table,
        status: error.status,
        message: error.message.slice(0, 500),
      });
      return json(
        {
          success: false,
          error: "ไม่สามารถอ่านข้อมูล Dashboard จากฐานข้อมูลได้",
          code: "DASHBOARD_QUERY_FAILED",
          details: { table: error.table, upstreamStatus: error.status },
        },
        502,
      );
    }

    const detail = error instanceof Error
      ? { name: error.name, message: error.message.slice(0, 500) }
      : { name: "UnknownError", message: "Unexpected dashboard data failure" };
    console.error("GET /api/admin/dashboard data failure", detail);
    return json(
      { success: false, error: "ไม่สามารถโหลดข้อมูล Dashboard ได้", code: "DASHBOARD_DATA_FAILED" },
      500,
    );
  }
}

export async function onRequestGet({ request, env }: { request: Request; env: Env }) {
  try {
    return await onRequestGetInner({ request, env });
  } catch (error) {
    // Authentication, cookie parsing, and network failures must not escape the Pages Worker.
    const safeError =
      error instanceof Error
        ? { name: error.name, message: error.message.slice(0, 500) }
        : { name: "UnknownError", message: "Unexpected dashboard handler failure" };
    console.error("GET /api/admin/dashboard unhandled handler error", safeError);
    return json({ success: false, error: "ไม่สามารถโหลดข้อมูล Dashboard ได้" }, 500);
  }
}

export function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method === "GET") return onRequestGet({ request, env });
  return json({ error: "Method Not Allowed" }, 405, { Allow: "GET" });
}
