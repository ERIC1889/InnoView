// 기업 목록
export const COMPANIES = [
  { id: "baemin", name: "배달의 민족", folder: "Company" },
  { id: "coupang", name: "쿠팡", folder: "Company" },
  { id: "naver", name: "네이버", folder: "Company" },
  { id: "kakao", name: "카카오", folder: "Company" },
];

// 직무 카테고리
export const JOB_CATEGORIES = [
  { id: "general", name: "일반 직무" },
  { id: "dev", name: "개발 전문 직무" },
];

// 일반 직무 목록
export const GENERAL_JOBS = [
  {
    id: "cs",
    name: "고객 서비스 (CS)",
    folder: "Part",
    file: "cs_questions.jsonl",
  },
  {
    id: "data_ai",
    name: "데이터/AI",
    folder: "Part",
    file: "data_ai_questions.jsonl",
  },
  {
    id: "design_ux_ui",
    name: "디자인/UX/UI",
    folder: "Part",
    file: "design_ux_ui_questions.jsonl",
  },
  {
    id: "education",
    name: "교육",
    folder: "Part",
    file: "education_questions.jsonl",
  },
  { id: "hr", name: "인사/HR", folder: "Part", file: "hr_questions.jsonl" },
  {
    id: "it_dev_specialized",
    name: "IT 개발 특화",
    folder: "Part",
    file: "it_dev_specialized_questions.jsonl",
  },
  {
    id: "it_software_dev",
    name: "IT 소프트웨어 개발",
    folder: "Part",
    file: "it_software_dev_questions.jsonl",
  },
  {
    id: "marketing",
    name: "마케팅/브랜드 기획",
    folder: "Part",
    file: "marketing_questions.jsonl",
  },
  {
    id: "media_culture",
    name: "미디어/문화/콘텐츠",
    folder: "Part",
    file: "media_culture_questions.jsonl",
  },
  {
    id: "rd_research",
    name: "R&D/연구개발",
    folder: "Part",
    file: "rd_research_questions.jsonl",
  },
  {
    id: "startup",
    name: "스타트업",
    folder: "Part",
    file: "startup_questions.jsonl",
  },
];

// 개발 전문 직무 목록
export const DEV_JOBS = [
  {
    id: "ai_engineer",
    name: "AI 엔지니어",
    folder: "Dev_Part",
    file: "ai_engineer_questions.jsonl",
  },
  {
    id: "backend_developer",
    name: "백엔드 개발자",
    folder: "Dev_Part",
    file: "backend_developer_questions.jsonl",
  },
  {
    id: "cloud_engineer",
    name: "클라우드 엔지니어",
    folder: "Dev_Part",
    file: "cloud_engineer_questions.jsonl",
  },
  {
    id: "data_analyst",
    name: "데이터 분석가",
    folder: "Dev_Part",
    file: "data_analyst_questions.jsonl",
  },
  {
    id: "frontend_developer",
    name: "프론트엔드 개발자",
    folder: "Dev_Part",
    file: "frontend_developer_questions.jsonl",
  },
  {
    id: "network_specialist",
    name: "네트워크 전문가",
    folder: "Dev_Part",
    file: "network_specialist_questions.jsonl",
  },
  {
    id: "product_planner",
    name: "서비스 기획자",
    folder: "Dev_Part",
    file: "product_planner_questions.jsonl",
  },
  {
    id: "security_specialist",
    name: "보안 전문가",
    folder: "Dev_Part",
    file: "security_specialist_questions.jsonl",
  },
];

// 전체 직무 목록 (카테고리별로 그룹화)
export const JOBS_BY_CATEGORY = {
  general: GENERAL_JOBS,
  dev: DEV_JOBS,
};

// ID로 직무 찾기 헬퍼 함수
export const findJobById = (jobId) => {
  const allJobs = [...GENERAL_JOBS, ...DEV_JOBS];
  return allJobs.find((job) => job.id === jobId);
};

// ID로 기업 찾기 헬퍼 함수
export const findCompanyById = (companyId) => {
  return COMPANIES.find((company) => company.id === companyId);
};

// ID로 직무명 가져오기 헬퍼 함수
export const getJobNameById = (jobId) => {
  const job = findJobById(jobId);
  return job ? job.name : "";
};
