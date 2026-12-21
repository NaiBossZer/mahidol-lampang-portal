import { getSupabaseRestConfig, json, methodNotAllowed, supabaseRest, supabaseRpc } from "./_supabase-rest";

type Env = Record<string, unknown>;
type ActivityRow = Record<string, unknown>;
type MediaRow = {
  activity_id: string;
  public_url: string | null;
  display_order: number;
  created_at: string;
};
const SELECT =
  "id,title,slug,summary,activity_date,category,location,featured_image,objective,key_activities,outcomes,impact,participant_count,participants,status";

function canonicalParticipantCount(row: ActivityRow) {
  const canonical = Number(row.participant_count);
  if (Number.isFinite(canonical) && canonical >= 0) return canonical;
  const legacy = Number(row.participants);
  return Number.isFinite(legacy) && legacy >= 0 ? legacy : undefined;
}

function toActivity(row: ActivityRow, media: MediaRow[] = []) {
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
    if (rows.length) {
      try {
        media = await supabaseRpc<MediaRow[]>(env, "get_public_activity_media", {
          p_activity_ids: rows.map((row) => String(row.id)),
        });
      } catch (error) {
        // Keep published activity summaries available while the database migration is pending.
        console.warn("Public activity gallery is temporarily unavailable", error);
      }
    }
    const grouped = new Map<string, MediaRow[]>();
    for (const item of media) {
      const current = grouped.get(item.activity_id) ?? [];
      current.push(item);
      grouped.set(item.activity_id, current);
    }
    return json({
      success: true,
      data: rows.map((row) => toActivity(row, grouped.get(String(row.id)) ?? [])),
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
