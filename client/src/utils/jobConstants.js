// 일반 직무 목록
export const GENERAL_JOBS = [
  { id: "cs", name: "고객 서비스 (CS)" },
  { id: "data_ai", name: "데이터/AI" },
  { id: "design_ux_ui", name: "디자인/UX/UI" },
  { id: "education", name: "교육" },
  { id: "hr", name: "인사/HR" },
  { id: "it_dev_specialized", name: "IT 개발 특화" },
  { id: "it_software_dev", name: "IT 소프트웨어 개발" },
  { id: "marketing", name: "마케팅/브랜드 기획" },
  { id: "media_culture", name: "미디어/문화/콘텐츠" },
  { id: "rd_research", name: "R&D/연구개발" },
  { id: "startup", name: "스타트업" },
];

// 개발 전문 직무 목록
export const DEV_JOBS = [
  { id: "ai_engineer", name: "AI 엔지니어" },
  { id: "backend_developer", name: "백엔드 개발자" },
  { id: "cloud_engineer", name: "클라우드 엔지니어" },
  { id: "data_analyst", name: "데이터 분석가" },
  { id: "frontend_developer", name: "프론트엔드 개발자" },
  { id: "network_specialist", name: "네트워크 전문가" },
  { id: "product_planner", name: "서비스 기획자" },
  { id: "security_specialist", name: "보안 전문가" },
];

// ID로 직무 찾기
export const findJobById = (jobId) => {
  const allJobs = [...GENERAL_JOBS, ...DEV_JOBS];
  return allJobs.find((job) => job.id === jobId);
};

// ID로 직무명 가져오기
export const getJobNameById = (jobId) => {
  const job = findJobById(jobId);
  return job ? job.name : "";
};
