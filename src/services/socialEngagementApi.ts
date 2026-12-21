import type { SocialActivity, SocialActivitySurveySummary } from "@/data/socialEngagement";
import { apiRequest } from "@/services/api";

function normalizeSurveySummary(value: unknown): SocialActivitySurveySummary | undefined {
  if (!value || typeof value !== "object") return undefined;
  const summary = value as Record<string, unknown>;
  const responseCount = Number(summary["responseCount"]);
  const averageScore = Number(summary["averageScore"]);
  if (!Number.isFinite(responseCount) || responseCount < 5 || !Number.isFinite(averageScore)) {
    return undefined;
  }
  const sections = Array.isArray(summary["sections"])
    ? summary["sections"].flatMap((entry) => {
        if (!entry || typeof entry !== "object") return [];
        const section = entry as Record<string, unknown>;
        const sectionResponseCount = Number(section["responseCount"]);
        const sectionAverageScore = Number(section["averageScore"]);
        if (
          typeof section["key"] !== "string" ||
          !Number.isFinite(sectionResponseCount) ||
          sectionResponseCount < 5 ||
          !Number.isFinite(sectionAverageScore)
        ) return [];
        return [{
          key: section["key"],
          responseCount: sectionResponseCount,
          averageScore: sectionAverageScore,
        }];
      })
    : [];
  return { responseCount, averageScore, sections };
}

function normalizeActivity(value: unknown): SocialActivity | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (typeof item["title"] !== "string" || typeof item["slug"] !== "string") return null;

  const result: SocialActivity = {
    id: String(item["id"] ?? item["slug"]),
    slug: item["slug"],
    title: item["title"],
    summary: typeof item["summary"] === "string" ? item["summary"] : "",
    activityDate: String(item["activityDate"] ?? ""),
    location: String(item["location"] ?? ""),
    featuredImage:
      typeof item["featuredImage"] === "string" ? item["featuredImage"] : "/main banner.jpg",
    system: "social",
    surveySummary: normalizeSurveySummary(item["surveySummary"]),
  };

  if (typeof item["category"] === "string" && item["category"].trim()) {
    result.category = item["category"].trim();
  }

  const photos = Array.isArray(item["images"])
    ? item["images"].filter((url): url is string => typeof url === "string" && url.trim().length > 0)
    : [];
  if (photos.length) result.photos = photos.map((imageUrl) => ({ imageUrl }));

  const optionalFields = [
    "participantCount",
    "centerName",
    "projectTitle",
    "objective",
    "process",
    "outcome",
    "impact",
  ] as const;

  for (const key of optionalFields) {
    const value = item[key];
    if (key === "participantCount" && typeof value === "number") result.participantCount = value;
    if (key !== "participantCount" && typeof value === "string") result[key] = value;
  }

  return result;
}

export async function getActivities(): Promise<SocialActivity[]> {
  try {
    const data = await apiRequest<unknown[]>("/api/activities");
    const activities = Array.isArray(data)
      ? (data.map(normalizeActivity).filter(Boolean) as SocialActivity[])
      : [];
    return activities;
  } catch {
    return [];
  }
}

export async function getActivity(slug: string): Promise<SocialActivity | null> {
  try {
    const data = await apiRequest<unknown>(`/api/activity?slug=${encodeURIComponent(slug)}`);
    return normalizeActivity(data);
  } catch {
    return null;
  }
}
