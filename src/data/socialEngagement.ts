export type SocialActivitySurveySection = {
  key: string;
  responseCount: number;
  averageScore: number;
};

export type SocialActivitySurveySummary = {
  responseCount: number;
  averageScore: number;
  sections: SocialActivitySurveySection[];
};

export type SocialActivity = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  activityDate: string;
  location: string;
  participantCount?: number;
  featuredImage: string;
  system: "smart-farm" | "clean-energy" | "shellac" | "social";
  category?: string;
  centerName?: string;
  projectTitle?: string;
  objective?: string;
  process?: string;
  outcome?: string;
  impact?: string;
  photos?: { imageUrl: string; caption?: string }[];
  partners?: string[];
  surveySummary?: SocialActivitySurveySummary;
};
