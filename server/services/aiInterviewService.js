const OpenAI = require("openai");
const dotenv = require("dotenv");
const Company = require("../models/Company");
const SelfIntroduction = require("../models/SelfIntroduction");
const Resume = require("../models/Resume");

// .env 파일에서 환경 변수 로드
dotenv.config({
  path: ".env",
});

// OpenAI API 키 확인
if (!process.env.OPENAI_API_KEY) {
  console.warn("OPENAI_API_KEY가 설정되지 않았습니다. 기본 질문을 사용합니다.");
}

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI(process.env.OPENAI_API_KEY)
  : null;

// Assistant ID 설정
const assistantId = process.env.BAEMIN || process.env.ASSISTANT_ID;

if (!assistantId) {
  console.warn("ASSISTANT_ID가 설정되지 않았습니다. 기본 질문을 사용합니다.");
}

// 기업별/직무별 Assistant ID 선택
function resolveAssistantId(companyId, jobId = null, jobCategory = null) {
  // 직무별 면접인 경우 각 직무에 맞는 Assistant ID 사용
  if (jobId) {
    // 일반 직무 매핑
    const generalJobMap = {
      cs: process.env.CS_ASSISTANT,
      design_ux_ui: process.env.DESIGN_UX_UI_ASSISTANT,
      education: process.env.EDUCATION_ASSISTANT,
      hr: process.env.HR_ASSISTANT,
      marketing: process.env.MARKETING_ASSISTANT,
      media_culture: process.env.MEDIA_CULTURE_ASSISTANT,
      rd_research: process.env.RD_RESEARCH_ASSISTANT,
      startup: process.env.STARTUP_ASSISTANT,
    };

    // 개발 전문 직무 매핑
    const devJobMap = {
      ai_engineer: process.env.AI_ENGINEER_ASSISTANT,
      backend_developer: process.env.BACKEND_DEVELOPER_ASSISTANT,
      cloud_engineer: process.env.CLOUD_ENGINEER_ASSISTANT,
      data_analyst: process.env.DATA_ANALYST_ASSISTANT,
      frontend_developer: process.env.FRONTEND_DEVELOPER_ASSISTANT,
      network_specialist: process.env.NETWORK_SPECIALIST_ASSISTANT,
      product_planner: process.env.PRODUCT_PLANNER_ASSISTANT,
      security_specialist: process.env.SECURITY_SPECIALIST_ASSISTANT,
    };

    // 직무 카테고리에 따라 매핑 선택
    const jobMap = jobCategory === "dev" ? devJobMap : generalJobMap;
    const jobAssistantId = jobMap[jobId];

    if (!jobAssistantId) {
      console.error(
        `❌ 직무 ${jobId}에 대한 Assistant ID가 설정되지 않았습니다.`
      );
      throw new Error(
        `직무 '${jobId}'에 대한 Assistant ID가 설정되지 않았습니다. 관리자에게 문의하세요.`
      );
    }

    return jobAssistantId;
  }

  // 기업별 면접인 경우
  if (companyId) {
    const companyMap = {
      baemin: process.env.BAEMIN,
      coupang: process.env.COUPANG,
      naver: process.env.NAVER,
      kakao: process.env.KAKAO,
    };

    const companyAssistantId = companyMap[companyId];

    if (!companyAssistantId) {
      console.error(
        `❌ 기업 ${companyId}에 대한 Assistant ID가 설정되지 않았습니다.`
      );
      throw new Error(
        `기업 '${companyId}'에 대한 Assistant ID가 설정되지 않았습니다. 관리자에게 문의하세요.`
      );
    }

    return companyAssistantId;
  }

  // 기업도 직무도 선택하지 않은 경우
  console.error("❌ 기업 또는 직무를 선택해주세요.");
  throw new Error("면접 유형(기업 또는 직무)을 선택해주세요.");
}

// 기업 정보 가져오기
async function getCompanyInfo(companyId) {
  try {
    if (!companyId || companyId === "일반") {
      return "일반 기업";
    }

    // 문자열 코드 매핑(프론트 고정 셋)
    const codeToNameMap = {
      baemin: "배달의 민족",
      coupang: "쿠팡",
      naver: "네이버",
      kakao: "카카오",
    };
    if (typeof companyId === "string" && codeToNameMap[companyId]) {
      return codeToNameMap[companyId];
    }

    const company = await Company.findById(companyId);
    return company ? company.name : "일반 기업";
  } catch (error) {
    console.error("기업 정보 조회 오류:", error);
    return "일반 기업";
  }
}

// 직무 정보 가져오기
function getJobInfo(jobId, jobCategory) {
  try {
    if (!jobId) {
      return "일반 직무";
    }

    // 일반 직무 매핑
    const generalJobMap = {
      cs: "고객 서비스 (CS)",
      design_ux_ui: "디자인/UX/UI",
      education: "교육",
      hr: "인사/HR",
      marketing: "마케팅/브랜드 기획",
      media_culture: "미디어/문화/콘텐츠",
      rd_research: "R&D/연구개발",
      startup: "스타트업",
    };

    // 개발 전문 직무 매핑
    const devJobMap = {
      ai_engineer: "AI 엔지니어",
      backend_developer: "백엔드 개발자",
      cloud_engineer: "클라우드 엔지니어",
      data_analyst: "데이터 분석가",
      frontend_developer: "프론트엔드 개발자",
      network_specialist: "네트워크 전문가",
      product_planner: "서비스 기획자",
      security_specialist: "보안 전문가",
    };

    // 직무 카테고리에 따라 매핑 선택
    const jobMap = jobCategory === "dev" ? devJobMap : generalJobMap;
    return jobMap[jobId] || jobId;
  } catch (error) {
    console.error("직무 정보 조회 오류:", error);
    return "일반 직무";
  }
}

// 자기소개서 정보 가져오기
async function getSelfIntroductionInfo(selfIntroductionId) {
  try {
    if (!selfIntroductionId) {
      return "자기소개서 정보가 없습니다.";
    }

    const selfIntroduction = await SelfIntroduction.findById(
      selfIntroductionId
    );
    return selfIntroduction
      ? selfIntroduction.content
      : "자기소개서 정보가 없습니다.";
  } catch (error) {
    console.error("자기소개서 정보 조회 오류:", error);
    return "자기소개서 정보를 가져올 수 없습니다.";
  }
}

// 이력서 정보 가져오기
async function getResumeInfo(resumeId) {
  try {
    if (!resumeId) {
      return "이력서 정보가 없습니다.";
    }

    const resume = await Resume.findById(resumeId);
    return resume ? resume.content : "이력서 정보가 없습니다.";
  } catch (error) {
    console.error("이력서 정보 조회 오류:", error);
    return "이력서 정보를 가져올 수 없습니다.";
  }
}

// Assistant API를 통해 메시지 전송 및 응답 받기
async function sendMessageToAssistant(
  message,
  threadId = null,
  companyId = null,
  jobId = null,
  jobCategory = null
) {
  try {
    // OpenAI API가 설정되지 않은 경우
    if (!openai || !assistantId) {
      return {
        success: false,
        error: "OpenAI API가 설정되지 않았습니다. 환경 변수를 확인해주세요.",
      };
    }

    let currentThreadId = threadId;
    const assistantIdToUse = resolveAssistantId(companyId, jobId, jobCategory);

    if (!currentThreadId) {
      // 새로운 스레드 생성
      const thread = await openai.beta.threads.create();
      currentThreadId = thread.id;
    }

    // 메시지 생성
    const instruction = `응답은 반드시 JSON만 출력하세요. 불필요한 설명이나 문장은 포함하지 마세요.`;
    const composed = `${instruction}\n\n${message}`;
    await openai.beta.threads.messages.create(currentThreadId, {
      role: "user",
      content: composed,
    });

    // Assistant 실행 및 polling
    const run = await openai.beta.threads.runs.createAndPoll(currentThreadId, {
      assistant_id: assistantIdToUse,
    });

    // run.status가 completed인지 확인
    if (run.status !== "completed") {
      return {
        success: false,
        error: `Assistant 실행 실패: ${run.status}`,
        status: run.status,
      };
    }

    // 마지막 Assistant 메시지 가져오기
    const messages = await openai.beta.threads.messages.list(currentThreadId);

    const lastMessageForRun = messages.data
      .filter(
        (message) => message.run_id === run.id && message.role === "assistant"
      )
      .pop();

    if (lastMessageForRun) {
      const assistantResponseText = lastMessageForRun.content[0].text.value;
      return {
        success: true,
        response: assistantResponseText,
        thread_id: currentThreadId,
      };
    } else {
      return {
        success: false,
        error: "Assistant가 응답을 제공하지 않았습니다.",
      };
    }
  } catch (error) {
    console.error("Assistant 메시지 전송 오류:", error);
    return {
      success: false,
      error: `메시지 전송 중 오류가 발생했습니다: ${error.message}`,
    };
  }
}

function safeParseAssistantResponse(raw, defaultType) {
  try {
    let text = typeof raw === "string" ? raw.trim() : "";
    if (!text) return null;
    if (text.startsWith("```")) {
      const firstNl = text.indexOf("\n");
      if (firstNl !== -1) text = text.slice(firstNl + 1);
      if (text.endsWith("```")) text = text.slice(0, -3).trim();
    }
    return JSON.parse(text);
  } catch (e) {
    return {
      question_text: String(raw || ""),
      question_type: defaultType || "기타",
    };
  }
}

// 작업 0: 자기소개 요청 (무조건 첫 단계)
async function requestSelfIntroduction(userData) {
  try {
    // OpenAI API가 설정되지 않은 경우 기본 질문 반환
    if (!openai || !assistantId) {
      return {
        success: true,
        data: {
          question_text:
            "면접을 시작하겠습니다. 먼저, 본인에 대해 간단히 소개해 주시겠어요?",
          question_type: "인성",
        },
        thread_id: null,
      };
    }

    const {
      company_id,
      job_id,
      job_category,
      self_introduction_id,
      resume_id,
    } = userData;

    // 실제 데이터 가져오기
    const companyName = company_id ? await getCompanyInfo(company_id) : null;
    const jobName = job_id ? getJobInfo(job_id, job_category) : null;
    const targetName = companyName || jobName || "일반";

    const selfIntroduction = await getSelfIntroductionInfo(
      self_introduction_id
    );
    const resume = await getResumeInfo(resume_id);

    const userPrompt = `

작업 0(자기소개 요청)을 위한 입력:
{
  "task_type": "self_introduction_request",
  "target": "${targetName}",
  "self_introduction": "${selfIntroduction.replace(/"/g, '\\"')}",
  "resume": "${resume.replace(/"/g, '\\"')}"
}`;

    const result = await sendMessageToAssistant(
      userPrompt,
      null,
      company_id,
      job_id,
      job_category
    );

    if (!result.success) {
      console.error("Assistant 응답 실패:", result.error);
      return {
        success: false,
        error: result.error,
      };
    }

    // JSON 파싱 (유연하게 처리)
    const parsed = safeParseAssistantResponse(result.response, "인성");
    return {
      success: true,
      data: { ...parsed, is_follow_up: false },
      thread_id: result.thread_id,
    };
  } catch (error) {
    console.error("자기소개 요청 오류:", error);
    return {
      success: false,
      error: `자기소개 요청 중 오류가 발생했습니다: ${error.message}`,
    };
  }
}

// 작업 1: 초기 면접 질문 생성
async function generateInitialQuestion(userData, threadId = null) {
  try {
    // OpenAI API가 설정되지 않은 경우 기본 질문 반환
    if (!openai || !assistantId) {
      return {
        success: true,
        data: {
          question_text:
            "귀하의 경험 중 가장 도전적이었던 프로젝트는 무엇이었고, 이를 어떻게 해결하셨나요?",
          question_type: "경험",
        },
        thread_id: null,
      };
    }

    const {
      company_id,
      job_id,
      job_category,
      self_introduction_id,
      resume_id,
    } = userData;

    // 실제 데이터 가져오기
    const companyName = company_id ? await getCompanyInfo(company_id) : null;
    const jobName = job_id ? getJobInfo(job_id, job_category) : null;
    const targetName = companyName || jobName || "일반";

    const selfIntroduction = await getSelfIntroductionInfo(
      self_introduction_id
    );
    const resume = await getResumeInfo(resume_id);

    const userPrompt = `

작업 1(초기 면접 질문 생성)을 위한 입력:
{
  "task_type": "initial_question",
  "target": "${targetName}",
  "self_introduction": "${selfIntroduction.replace(/"/g, '\\"')}",
  "resume": "${resume.replace(/"/g, '\\"')}"
}`;

    const result = await sendMessageToAssistant(
      userPrompt,
      threadId,
      company_id,
      job_id,
      job_category
    );

    if (!result.success) {
      console.error("Assistant 응답 실패:", result.error);
      return {
        success: false,
        error: result.error,
      };
    }

    // JSON 파싱 (유연하게 처리)
    const parsed = safeParseAssistantResponse(result.response, "경험");
    return {
      success: true,
      data: { ...parsed, is_follow_up: false },
      thread_id: result.thread_id,
    };
  } catch (error) {
    console.error("초기 질문 생성 오류:", error);
    return {
      success: false,
      error: `질문 생성 중 오류가 발생했습니다: ${error.message}`,
    };
  }
}

// 작업 2: 심화/꼬리 질문 생성
async function generateFollowUpQuestion(userData, threadId = null) {
  try {
    const {
      company_id,
      job_id,
      job_category,
      question_text,
      transcription,
      self_introduction_id,
      resume_id,
    } = userData;

    // 실제 데이터 가져오기
    const companyName = company_id ? await getCompanyInfo(company_id) : null;
    const jobName = job_id ? getJobInfo(job_id, job_category) : null;
    const targetName = companyName || jobName || "일반";

    const selfIntroduction = await getSelfIntroductionInfo(
      self_introduction_id
    );
    const resume = await getResumeInfo(resume_id);

    const userPrompt = `

작업 2(심화/꼬리 질문 생성)을 위한 입력:
{
  "task_type": "follow_up_question",
  "target": "${targetName}",
  "question_text": "${question_text.replace(/"/g, '\\"')}",
  "transcription": "${transcription.replace(/"/g, '\\"')}",
  "self_introduction": "${selfIntroduction.replace(/"/g, '\\"')}",
  "resume": "${resume.replace(/"/g, '\\"')}"
}`;

    const result = await sendMessageToAssistant(
      userPrompt,
      threadId,
      company_id,
      job_id,
      job_category
    );

    if (!result.success) {
      return {
        success: false,
        error: result.error,
      };
    }

    const parsed = safeParseAssistantResponse(result.response, "기타");
    return {
      success: true,
      data: { ...parsed, is_follow_up: true },
      thread_id: result.thread_id,
    };
  } catch (error) {
    console.error("심화 질문 생성 오류:", error);
    return {
      success: false,
      error: "심화 질문 생성 중 오류가 발생했습니다.",
    };
  }
}

// 작업 3: 다음 기본 면접 질문으로 전환
async function generateNextQuestion(userData, threadId = null) {
  try {
    const {
      company_id,
      job_id,
      job_category,
      question_text,
      transcription,
      self_introduction_id,
      resume_id,
      current_question_count,
    } = userData;

    // 실제 데이터 가져오기
    const companyName = company_id ? await getCompanyInfo(company_id) : null;
    const jobName = job_id ? getJobInfo(job_id, job_category) : null;
    const targetName = companyName || jobName || "일반";

    const selfIntroduction = await getSelfIntroductionInfo(
      self_introduction_id
    );
    const resume = await getResumeInfo(resume_id);

    const userPrompt = `

작업 3(다음 기본 질문 생성)을 위한 입력:
{
  "task_type": "next_question",
  "target": "${targetName}",
  "question_text": "${question_text.replace(/"/g, '\\"')}",
  "transcription": "${transcription.replace(/"/g, '\\"')}",
  "self_introduction": "${selfIntroduction.replace(/"/g, '\\"')}",
  "resume": "${resume.replace(/"/g, '\\"')}",
  "current_question_count": ${current_question_count}
}`;

    const result = await sendMessageToAssistant(
      userPrompt,
      threadId,
      company_id,
      job_id,
      job_category
    );

    if (!result.success) {
      return {
        success: false,
        error: result.error,
      };
    }

    const parsed = safeParseAssistantResponse(result.response, "기타");
    return {
      success: true,
      data: { ...parsed, is_follow_up: false },
      thread_id: result.thread_id,
    };
  } catch (error) {
    console.error("다음 질문 생성 오류:", error);
    return {
      success: false,
      error: "다음 질문 생성 중 오류가 발생했습니다.",
    };
  }
}

// 작업 4: 면접 종료 조건 감지
async function checkInterviewEndCondition(userData, threadId = null) {
  try {
    const {
      company_id,
      question_text,
      transcription,
      self_introduction_id,
      resume_id,
    } = userData;

    // 종료 키워드 감지
    const endKeywords = [
      "마지막으로",
      "끝으로",
      "마지막 질문입니다",
      "이것으로",
      "면접을 마치겠습니다",
    ];
    const hasEndKeyword = endKeywords.some(
      (keyword) =>
        transcription.includes(keyword) || question_text.includes(keyword)
    );

    if (hasEndKeyword) {
      return {
        success: true,
        data: {
          question_text:
            "면접에 응해 주셔서 감사합니다. 오늘 말씀해 주신 내용을 바탕으로 추후 결과를 안내드리겠습니다.",
          question_type: "기타",
          is_end: true,
        },
        thread_id: threadId,
      };
    }

    return {
      success: true,
      data: {
        is_end: false,
      },
      thread_id: threadId,
    };
  } catch (error) {
    console.error("면접 종료 조건 확인 오류:", error);
    return {
      success: false,
      error: "면접 종료 조건 확인 중 오류가 발생했습니다.",
    };
  }
}

// 통합 질문 생성 함수 (5단계 프로세스)
async function generateQuestion(userData, threadId = null) {
  try {
    const {
      task_type,
      company_id,
      question_text,
      transcription,
      self_introduction_id,
      resume_id,
      current_question_count = 0,
      follow_up_count = 0,
    } = userData;

    // 면접 총 질문 수 제한
    const MAX_TOTAL_QUESTIONS = 15; // 총 15개
    const nextQuestionIndex = current_question_count + 1; // 다음 질문 번호(1-base)

    // 15번째는 무조건 마지막 질문
    if (nextQuestionIndex >= MAX_TOTAL_QUESTIONS) {
      return {
        success: true,
        data: {
          question_text:
            "마지막 질문입니다. 오늘 면접에서 스스로 가장 잘했다고 생각하는 점과 개선하고 싶은 점을 한 가지씩 말씀해 주세요.",
          question_type: "마무리",
          is_end: true,
        },
        thread_id: threadId,
      };
    }

    // 작업 0: 자기소개 요청 (첫 번째 질문)
    if (task_type === "self_introduction_request") {
      return await requestSelfIntroduction(userData);
    }

    // 작업 4: 면접 종료 조건 감지
    const endCheck = await checkInterviewEndCondition(userData, threadId);
    if (endCheck.success && endCheck.data.is_end) {
      return endCheck;
    }

    // 작업 1: 초기 면접 질문 생성 (자기소개 후 첫 번째 질문)
    if (task_type === "initial_question" || current_question_count === 1) {
      return await generateInitialQuestion(userData, threadId);
    }

    // 작업 2: 심화/꼬리 질문 생성 (답변이 간결하거나 모호한 경우)
    const MAX_FOLLOW_UPS = 1; // 고정: 꼬리질문 최대 2회
    const MIN_LENGTH_FOR_DETAILED = Number(
      process.env.MIN_TRANSCRIPT_LEN || 100
    );
    const isShortAnswer = !!(
      transcription && transcription.length < MIN_LENGTH_FOR_DETAILED
    );
    const remainingSlots = MAX_TOTAL_QUESTIONS - nextQuestionIndex;
    const canAskFollowUp =
      remainingSlots > 1 && follow_up_count < MAX_FOLLOW_UPS;
    const shouldFollowUp =
      task_type === "follow_up_question" || (isShortAnswer && canAskFollowUp);

    if (shouldFollowUp) {
      const nextUserData = {
        ...userData,
        follow_up_count: follow_up_count + 1,
      };
      return await generateFollowUpQuestion(nextUserData, threadId);
    }

    // 작업 3: 다음 기본 면접 질문으로 전환
    return await generateNextQuestion(userData, threadId);
  } catch (error) {
    console.error("통합 질문 생성 오류:", error);
    return {
      success: false,
      error: `질문 생성 중 오류가 발생했습니다: ${error.message}`,
    };
  }
}

// 면접 피드백 생성
async function generateInterviewFeedback(sessionData) {
  try {
    const {
      questions,
      answers,
      self_introduction_id,
      resume_id,
      company_id,
      job_id,
      job_category,
    } = sessionData;

    // 실제 데이터 가져오기
    const companyName = company_id ? await getCompanyInfo(company_id) : null;
    const jobName = job_id ? getJobInfo(job_id, job_category) : null;
    const targetName = companyName || jobName || "일반";

    const selfIntroduction = await getSelfIntroductionInfo(
      self_introduction_id
    );
    const resume = await getResumeInfo(resume_id);

    const userPrompt = `면접 세션 데이터:
- 대상: ${targetName}
- 자기소개서: ${selfIntroduction.replace(/"/g, '\\"')}
- 이력서: ${resume.replace(/"/g, '\\"')}
- 질문 및 답변: ${JSON.stringify(
      questions.map((q, i) => ({
        question: q.question_text,
        answer: answers[i]?.transcription || "답변 없음",
      }))
    )}`;

    const result = await sendMessageToAssistant(
      userPrompt,
      null,
      company_id,
      job_id,
      job_category
    );

    if (!result.success) {
      return {
        success: false,
        error: result.error,
      };
    }

    const parsed = safeParseAssistantResponse(result.response, "기타");
    return {
      success: true,
      data: parsed,
      thread_id: result.thread_id,
    };
  } catch (error) {
    console.error("피드백 생성 오류:", error);
    return {
      success: false,
      error: "피드백 생성 중 오류가 발생했습니다.",
    };
  }
}

// OpenAI Assistant를 사용한 대화 처리 (기존 코드와 호환)
async function handleChat(req, res) {
  try {
    const userQuestion = req.body.message;
    let threadId = req.body.thread_id;

    if (!threadId) {
      // 새로운 스레드 생성
      const thread = await openai.beta.threads.create();
      threadId = thread.id;
    }

    // 메시지 생성
    await openai.beta.threads.messages.create(threadId, {
      role: "user",
      content: userQuestion,
    });

    // Assistant 실행 및 polling
    const run = await openai.beta.threads.runs.createAndPoll(threadId, {
      assistant_id: assistantId,
    });

    // run.status가 completed인지 확인
    if (run.status !== "completed") {
      return res
        .status(500)
        .json({ error: "Assistant 실행 실패", status: run.status });
    }

    // 마지막 Assistant 메시지 가져오기
    const messages = await openai.beta.threads.messages.list(threadId);

    const lastMessageForRun = messages.data
      .filter(
        (message) => message.run_id === run.id && message.role === "assistant"
      )
      .pop();

    if (lastMessageForRun) {
      const assistantResponseText = lastMessageForRun.content[0].text.value;
      return res.send({
        response: assistantResponseText,
        thread_id: threadId,
      });
    } else {
      return res
        .status(500)
        .json({ error: "Assistant가 응답을 제공하지 않았습니다." });
    }
  } catch (error) {
    console.error("챗봇 오류:", error);
    return res.status(500).json({ error: "서버 오류가 발생했습니다." });
  }
}

module.exports = {
  handleChat,
  generateQuestion,
  requestSelfIntroduction,
  generateInitialQuestion,
  generateFollowUpQuestion,
  generateNextQuestion,
  checkInterviewEndCondition,
  generateInterviewFeedback,
};
