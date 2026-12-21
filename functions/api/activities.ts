import { getSupabaseRestConfig, json, methodNotAllowed, supabaseRest, supabaseRpc } from "./_supabase-rest";

type Env = Record<string, unknown>;
type ActivityRow = Record<string, unknown>;
type MediaRow = {
  activity_id: string;
  public_url: string | null;
  display_order: number;
  created_at: string;
};
type SurveySummaryRow = {
  activity_id: string;
  response_count: number;
  average_score: number | string;
  section_scores: Array<{
    section_key: string;
    response_count: number;
    average_score: number | string;
  }> | null;
};
const SELECT =
  "id,title,slug,summary,activity_date,category,location,featured_image,objective,key_activities,outcomes,impact,participant_count,participants,status";

function canonicalParticipantCount(row: ActivityRow) {
  const canonical = Number(row.participant_count);
  if (Number.isFinite(canonical) && canonical >= 0) return canonical;
  const legacy = Number(row.participants);
  return Number.isFinite(legacy) && legacy >= 0 ? legacy : undefined;
}

function toSurveySummary(row?: SurveySummaryRow) {
  if (!row) return undefined;
  return {
    responseCount: Number(row.response_count),
    averageScore: Number(row.average_score),
    sections: (Array.isArray(row.section_scores) ? row.section_scores : []).map((section) => ({
      key: String(section.section_key),
      responseCount: Number(section.response_count),
      averageScore: Number(section.average_score),
    })),
  };
}

function toActivity(row: ActivityRow, media: MediaRow[] = [], surveySummary?: SurveySummaryRow) {
  const stored = media
    .filter((item) => item.public_url)
    .sort((a, b) => a.display_order - b.display_order || b.created_at.localeCompare(a.created_at))
    .map((item) => String(item.public_url));
  const images = stored.filter((url, index, list) => url && list.indexOf(url) === index);
  return {
    id: String(row.id),
    slug: String(row.slug ?? row.id),
    title: String(row.title ?? ""),
    summary: String(row.summary ?? ""),
    activityDate: String(row.activity_date ?? ""),
    location: String(row.location ?? ""),
    featuredImage: String(row.featured_image ?? "") || images[0] || "/main banner.jpg",
    objective: String(row.objective ?? ""),
    process: Array.isArray(row.key_activities)
      ? row.key_activities.join("\n")
      : String(row.key_activities ?? ""),
    outcome: String(row.outcomes ?? ""),
    impact: String(row.impact ?? ""),
    participantCount: canonicalParticipantCount(row),
    category: String(row.category ?? ""),
    status: String(row.status ?? "draft"),
    images,
    surveySummary: toSurveySummary(surveySummary),
  };
}

export async function onRequestGet({ env }: { env: Env }) {
  if (!getSupabaseRestConfig(env).configured)
    return json({ error: "Supabase is not configured" }, 503);
  try {
    const rows = await supabaseRest<ActivityRow[]>(env, "activities", {
      select: SELECT,
      status: "eq.published",
      order: "activity_date.desc",
    });
    let media: MediaRow[] = [];
    let summaries: SurveySummaryRow[] = [];
    if (rows.length) {
      const ids = rows.map((row) => String(row.id));
      const results = await Promise.allSettled([
        supabaseRpc<MediaRow[]>(env, "get_public_activity_media", { p_activity_ids: ids }),
        supabaseRpc<SurveySummaryRow[]>(env, "get_public_activity_survey_summary", { p_activity_ids: ids }),
      ]);
      if (results[0].status === "fulfilled") media = results[0].value;
      else console.warn("Public activity gallery is temporarily unavailable", results[0].reason);
      if (results[1].status === "fulfilled") summaries = results[1].value;
      else console.warn("Public activity survey summaries are temporarily unavailable", results[1].reason);
    }
    const grouped = new Map<string, MediaRow[]>();
    for (const item of media) {
      const current = grouped.get(item.activity_id) ?? [];
      current.push(item);
      grouped.set(item.activity_id, current);
    }
    const summaryByActivity = new Map(summaries.map((item) => [item.activity_id, item]));
    return json({
      success: true,
      data: rows.map((row) =>
        toActivity(row, grouped.get(String(row.id)) ?? [], summaryByActivity.get(String(row.id))),
      ),
    });
  } catch (error) {
    console.error("GET /api/activities", error);
    return json({ error: "ไม่สามารถโหลดกิจกรรมได้" }, 500);
  }
}

export function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method === "GET") return onRequestGet({ env });
  return methodNotAllowed("GET");
}
