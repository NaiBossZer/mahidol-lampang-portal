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
export async function onRequestGet({ request, env }: { request: Request; env: Env }) {
  if (!getSupabaseRestConfig(env).configured)
    return json({ error: "Supabase is not configured" }, 503);
  const slug = new URL(request.url).searchParams.get("slug")?.trim();
  if (!slug) return json({ error: "slug is required" }, 400);
  try {
    const rows = await supabaseRest<ActivityRow[]>(env, "activities", {
      select: SELECT,
      status: "eq.published",
      order: "activity_date.desc",
    });
    const raw = rows.find((row) => String(row.id) === slug || String(row.slug ?? "") === slug);
    if (!raw) return json({ error: "Activity not found" }, 404);
    let media: MediaRow[] = [];
    try {
      media = await supabaseRpc<MediaRow[]>(env, "get_public_activity_media", {
        p_activity_ids: [String(raw.id)],
      });
    } catch (error) {
      // The featured image remains available if the public gallery RPC is not deployed yet.
      console.warn("Public activity gallery is temporarily unavailable", error);
    }
    const activity = toActivity(raw, media);
    const participantCount = await supabaseRest<number>(
      env,
      "rpc/get_public_activity_registration_count",
      { target_activity_id: String(raw.id) },
    );
    return json({ success: true, data: { ...activity, participantCount: Number(participantCount) } });
  } catch (error) {
    console.error("GET /api/activity", error);
    return json({ error: "ไม่สามารถโหลดรายละเอียดกิจกรรมได้" }, 500);
  }
}
export function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method === "GET") return onRequestGet({ request, env });
  return methodNotAllowed("GET");
}
