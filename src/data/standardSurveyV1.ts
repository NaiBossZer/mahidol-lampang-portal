export type StandardSurveyQuestion = {
  order: number;
  section: string;
  text: string;
  type: "rating" | "text";
  required: boolean;
  metricKey?: string;
};

export const STANDARD_ACTIVITY_SURVEY_V1 = {
  key: "social-engagement-standard",
  version: 1,
  title: "แบบประเมินมาตรฐานกิจกรรมเพื่อสังคม",
  subtitle: "Standard Activity Evaluation Survey",
  status: "draft" as const,
  scale: [
    { value: 1, label: "น้อยที่สุด" },
    { value: 2, label: "น้อย" },
    { value: 3, label: "ปานกลาง" },
    { value: 4, label: "มาก" },
    { value: 5, label: "มากที่สุด" },
  ],
  sections: [
    {
      title: "การจัดกิจกรรม",
      description: "ประเมินความพร้อมและการบริหารจัดการ",
      questions: [
        {
          order: 1,
          section: "การจัดกิจกรรม",
          text: "สถานที่และสิ่งอำนวยความสะดวกมีความเหมาะสมและเพียงพอต่อการเข้าร่วมกิจกรรม",
          type: "rating",
          required: true,
          metricKey: "organization_facilities",
        },
        {
          order: 2,
          section: "การจัดกิจกรรม",
          text: "การจัดกิจกรรมและการบริหารเวลาเป็นไปตามกำหนดการอย่างเหมาะสม",
          type: "rating",
          required: true,
          metricKey: "organization_management",
        },
      ] satisfies StandardSurveyQuestion[],
    },
    {
      title: "การเรียนรู้และการมีส่วนร่วม",
      description: "ประเมินเนื้อหา การถ่ายทอด และประสบการณ์ระหว่างกิจกรรม",
      questions: [
        {
          order: 3,
          section: "การเรียนรู้และการมีส่วนร่วม",
          text: "เนื้อหาและสาระของกิจกรรมมีความเหมาะสม ชัดเจน และตรงกับวัตถุประสงค์",
          type: "rating",
          required: true,
          metricKey: "content_quality",
        },
        {
          order: 4,
          section: "การเรียนรู้และการมีส่วนร่วม",
          text: "วิทยากรหรือผู้ดำเนินกิจกรรมสามารถถ่ายทอดความรู้และอธิบายได้เข้าใจง่าย",
          type: "rating",
          required: true,
          metricKey: "speaker_delivery",
        },
        {
          order: 5,
          section: "การเรียนรู้และการมีส่วนร่วม",
          text: "กิจกรรมเปิดโอกาสให้ผู้เข้าร่วมมีส่วนร่วมและได้เรียนรู้จากการลงมือปฏิบัติ",
          type: "rating",
          required: true,
          metricKey: "activity_engagement",
        },
      ] satisfies StandardSurveyQuestion[],
    },
    {
      title: "ผลลัพธ์ที่ได้รับ",
      description: "ประเมินประโยชน์และความพึงพอใจโดยรวม",
      questions: [
        {
          order: 6,
          section: "ผลลัพธ์ที่ได้รับ",
          text: "ความรู้หรือประสบการณ์ที่ได้รับสามารถนำไปประยุกต์ใช้ให้เกิดประโยชน์ได้",
          type: "rating",
          required: true,
          metricKey: "knowledge_application",
        },
        {
          order: 7,
          section: "ผลลัพธ์ที่ได้รับ",
          text: "โดยภาพรวม ท่านพึงพอใจต่อการเข้าร่วมกิจกรรมครั้งนี้",
          type: "rating",
          required: true,
          metricKey: "overall_satisfaction",
        },
      ] satisfies StandardSurveyQuestion[],
    },
    {
      title: "ข้อเสนอแนะ",
      description: "ความคิดเห็นเพิ่มเติม (ไม่บังคับ)",
      questions: [
        {
          order: 8,
          section: "ข้อเสนอแนะ",
          text: "ข้อเสนอแนะหรือความคิดเห็นเพิ่มเติมเพื่อพัฒนาการจัดกิจกรรมครั้งต่อไป",
          type: "text",
          required: false,
        },
      ] satisfies StandardSurveyQuestion[],
    },
  ],
} as const;
