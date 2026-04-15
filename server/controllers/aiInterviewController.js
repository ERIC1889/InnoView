const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");
const ffmpeg = require("fluent-ffmpeg");
const ffmpegInstaller = require("@ffmpeg-installer/ffmpeg");
const dotenv = require("dotenv");
const User = require("../models/User");
const SelfIntroduction = require("../models/SelfIntroduction");
const Resume = require("../models/Resume");

// .env 파일에서 환경 변수 로드
dotenv.config({
  path: ".env",
});

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

// OpenAI 설정 (API 키가 있을 때만 초기화)
let openai = null;
let assistantId = null;

if (process.env.OPENAI_API_KEY) {
  const OpenAI = require("openai");
  openai = new OpenAI(process.env.OPENAI_API_KEY);
  assistantId = process.env.BAEMIN;
}

// Google Cloud TTS 설정 (환경 변수가 있을 때만 로드)
let textToSpeech = null;
if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  textToSpeech = require("@google-cloud/text-to-speech");
}

// 오디오 파일을 저장할 디렉토리 설정
const audioDir = path.join(__dirname, "audio_files");
const aiAudioDir = path.join(__dirname, "audio_files_AI");

if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir);
}
if (!fs.existsSync(aiAudioDir)) {
  fs.mkdirSync(aiAudioDir);
}

// 기업별/직무별 Assistant ID 매핑
function resolveAssistantId(companyId, jobId = null, jobCategory = null) {
  // 직무별 면접인 경우 각 직무에 맞는 Assistant ID 사용
  if (jobId) {
    // 일반 직무 매핑
    const generalJobMap = {
      cs: process.env.CS_ASSISTANT,
      data_ai: process.env.DATA_AI_ASSISTANT,
      design_ux_ui: process.env.DESIGN_UX_UI_ASSISTANT,
      education: process.env.EDUCATION_ASSISTANT,
      hr: process.env.HR_ASSISTANT,
      it_dev_specialized: process.env.IT_DEV_SPECIALIZED_ASSISTANT,
      it_software_dev: process.env.IT_SOFTWARE_DEV_ASSISTANT,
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

// 음성 인식 (STT) - 사용자 음성을 텍스트로 변환
async function transcribeAudio(req, res) {
  try {
    // OpenAI API 키가 설정되지 않은 경우 임시 응답
    if (!process.env.OPENAI_API_KEY || !openai) {
      console.warn(
        "OpenAI API 키가 설정되지 않았습니다. 임시 응답을 반환합니다."
      );
      return res.json({
        success: true,
        transcription: "음성 인식 테스트입니다. OpenAI API 키를 설정해주세요.",
        audioFile: "temp_audio.wav",
      });
    }

    if (!req.file) {
      console.error("오디오 파일이 업로드되지 않았습니다.");
      return res.status(400).json({
        success: false,
        error: "오디오 파일이 필요합니다.",
      });
    }

    const audioBuffer = req.file.buffer;

    // 고유한 파일 이름 생성
    const timestamp = Date.now();
    const outputFilename = `User[${timestamp}].wav`;
    const outputFilePath = path.join(audioDir, outputFilename);

    // ffmpeg를 사용하여 WebM을 WAV로 변환 및 저장
    await new Promise((resolve, reject) => {
      const stream = Readable.from(audioBuffer);

      ffmpeg(stream)
        .inputFormat("webm") // 입력 형식 지정
        .outputFormat("wav") // 출력 형식 지정
        .on("error", (err) => {
          console.error("오디오 변환 중 오류:", err);
          reject(err);
        })
        .on("end", () => {
          resolve();
        })
        .save(outputFilePath); // 변환된 파일을 저장할 경로 지정
    });

    const audioStream = fs.createReadStream(outputFilePath);

    // OpenAI API를 사용하여 텍스트로 변환
    const response = await openai.audio.transcriptions.create({
      file: audioStream,
      model: "whisper-1",
    });

    res.json({
      success: true,
      transcription: response.text,
      audioFile: outputFilename,
    });
  } catch (error) {
    console.error("=== 음성 인식 오류 ===");
    console.error("오류 타입:", error.constructor.name);
    console.error("오류 메시지:", error.message);
    console.error("오류 스택:", error.stack);

    // OpenAI API 관련 오류인 경우 임시 응답
    if (
      error.code === "ECONNRESET" ||
      error.type === "system" ||
      error.name === "APIConnectionError" ||
      error.message.includes("Connection error") ||
      error.message.includes("socket hang up") ||
      error.cause?.code === "ECONNRESET" ||
      error.code === "ECANCELED"
    ) {
      console.warn("OpenAI API 연결 오류. 임시 응답을 반환합니다.");
      return res.json({
        success: true,
        transcription:
          "음성 인식 중 네트워크 오류가 발생했습니다. 다시 시도해주세요.",
        audioFile: "error_audio.wav",
      });
    }

    // 기타 OpenAI API 오류
    if (error.name === "APIError" || error.name === "APIConnectionError") {
      console.warn("OpenAI API 오류. 임시 응답을 반환합니다.");
      return res.json({
        success: true,
        transcription:
          "음성 인식 서비스에 일시적인 문제가 있습니다. 잠시 후 다시 시도해주세요.",
        audioFile: "error_audio.wav",
      });
    }

    res.status(500).json({
      success: false,
      error: "오디오 변환 중 오류 발생",
    });
  }
}

// AI 인터뷰어와의 대화 처리
async function handleChat(req, res) {
  try {
    const userQuestion = req.body.message;
    let threadId = req.body.thread_id;
    const companyId = req.body.company_id || null;
    const jobId = req.body.job_id || null;

    // OpenAI API 키가 설정되지 않은 경우 임시 응답
    if (!process.env.OPENAI_API_KEY || !openai) {
      console.warn(
        "OpenAI API 키가 설정되지 않았습니다. 임시 응답을 반환합니다."
      );
      return res.json({
        success: true,
        response:
          "안녕하세요! AI 면접을 시작하겠습니다. 현재 임시 모드로 실행 중입니다. 실제 AI 기능을 사용하려면 OpenAI API 키를 설정해주세요.",
        audioContent: null,
        audioFile: null,
        thread_id: threadId || `temp_thread_${Date.now()}`,
      });
    }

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

    // Assistant 실행
    const jobCategory = req.body.job_category || null;
    const run = await openai.beta.threads.runs.create(threadId, {
      assistant_id: resolveAssistantId(companyId, jobId, jobCategory),
    });

    // 실행 상태 확인
    let runStatus = await openai.beta.threads.runs.retrieve(threadId, run.id);

    // Assistant가 완료될 때까지 대기 (최대 60초)
    let waitTime = 0;
    const maxWaitTime = 60000; // 60초

    while (runStatus.status !== "completed" && waitTime < maxWaitTime) {
      await new Promise((resolve) => setTimeout(resolve, 2000)); // 2초마다 확인
      waitTime += 2000;

      try {
        runStatus = await openai.beta.threads.runs.retrieve(threadId, run.id);
      } catch (statusError) {
        console.error("실행 상태 확인 중 오류:", statusError);
        break;
      }

      if (["failed", "cancelled", "expired"].includes(runStatus.status)) {
        return res.status(500).json({
          success: false,
          error: "Assistant 실행 실패",
        });
      }
    }

    if (waitTime >= maxWaitTime) {
      console.error("Assistant 실행 시간 초과");
      return res.status(500).json({
        success: false,
        error: "Assistant 응답 시간이 초과되었습니다.",
      });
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

      // TTS 처리 (Google Cloud TTS가 설정되지 않은 경우 텍스트만 반환)
      if (!process.env.GOOGLE_APPLICATION_CREDENTIALS || !textToSpeech) {
        console.warn(
          "Google Cloud TTS가 설정되지 않았습니다. 텍스트만 반환합니다."
        );
        return res.json({
          success: true,
          response: assistantResponseText,
          audioContent: null,
          audioFile: null,
          thread_id: threadId,
        });
      }

      const client = new textToSpeech.TextToSpeechClient();

      const ttsRequest = {
        input: { text: assistantResponseText },
        voice: { languageCode: "en-US", name: "en-US-Journey-F" }, // 한국어 음성
        audioConfig: { audioEncoding: "MP3" },
      };

      const [ttsResponse] = await client.synthesizeSpeech(ttsRequest);

      // 고유한 파일 이름 생성
      const timestamp = Date.now();
      const audioFilename = `AI[${timestamp}].mp3`;
      const audioFilePath = path.join(aiAudioDir, audioFilename);

      // 오디오 콘텐츠를 파일로 저장
      fs.writeFileSync(audioFilePath, ttsResponse.audioContent, "binary");

      // 오디오 콘텐츠를 base64로 인코딩
      const audioContent = ttsResponse.audioContent.toString("base64");

      return res.json({
        success: true,
        response: assistantResponseText,
        audioContent: audioContent,
        audioFile: audioFilename,
        thread_id: threadId,
      });
    } else {
      console.error("Assistant가 응답을 제공하지 않았습니다.");
      return res.status(500).json({
        success: false,
        error: "Assistant가 응답을 제공하지 않았습니다.",
      });
    }
  } catch (error) {
    console.error("=== handleChat 오류 ===");
    console.error("오류 타입:", error.constructor.name);
    console.error("오류 메시지:", error.message);
    console.error("오류 스택:", error.stack);

    // OpenAI API 관련 오류인 경우 임시 응답
    if (
      error.code === "ECONNRESET" ||
      error.type === "system" ||
      error.name === "APIConnectionError" ||
      error.message.includes("Connection error") ||
      error.message.includes("socket hang up") ||
      error.cause?.code === "ECONNRESET" ||
      error.code === "ECANCELED"
    ) {
      console.warn("OpenAI API 연결 오류. 임시 응답을 반환합니다.");
      return res.json({
        success: true,
        response:
          "죄송합니다. 현재 네트워크 연결에 문제가 있습니다. 잠시 후 다시 시도해주세요.",
        audioContent: null,
        audioFile: null,
        thread_id: req.body.thread_id || `temp_thread_${Date.now()}`,
      });
    }

    // 기타 OpenAI API 오류
    if (error.name === "APIError" || error.name === "APIConnectionError") {
      console.warn("OpenAI API 오류. 임시 응답을 반환합니다.");
      return res.json({
        success: true,
        response:
          "AI 서비스에 일시적인 문제가 있습니다. 잠시 후 다시 시도해주세요.",
        audioContent: null,
        audioFile: null,
        thread_id: req.body.thread_id || `temp_thread_${Date.now()}`,
      });
    }

    return res.status(500).json({
      success: false,
      error: "오류 발생",
    });
  }
}

// AI 인터뷰 세션 시작
async function startInterviewSession(req, res) {
  try {
    const {
      userId,
      companyId,
      jobId,
      jobCategory,
      interviewType,
      position,
      includeInitialQuestion,
    } = req.body;

    // OpenAI API 키가 설정되지 않은 경우 임시 응답
    if (!process.env.OPENAI_API_KEY) {
      console.warn(
        "OpenAI API 키가 설정되지 않았습니다. 임시 응답을 반환합니다."
      );
      return res.json({
        success: true,
        thread_id: `temp_thread_${Date.now()}`,
        message: "AI 인터뷰 세션이 시작되었습니다. (임시 모드)",
        initialQuestion:
          "안녕하세요! 면접을 시작하겠습니다. 자기소개를 해주세요.",
        audioContent: null,
      });
    }

    // 새로운 스레드 생성
    const thread = await openai.beta.threads.create();

    let initialQuestion = null;
    let audioContent = null;

    // 초기 질문이 요청된 경우 생성
    if (includeInitialQuestion) {
      try {
        // 초기 메시지를 스레드에 추가
        await openai.beta.threads.messages.create(thread.id, {
          role: "user",
          content: "안녕하세요. 면접을 시작해주세요.",
        });

        // 어시스턴트 실행
        const run = await openai.beta.threads.runs.create(thread.id, {
          assistant_id: resolveAssistantId(companyId, jobId, jobCategory),
        });

        // 실행 완료 대기
        let runStatus = await openai.beta.threads.runs.retrieve(
          thread.id,
          run.id
        );
        while (
          runStatus.status === "in_progress" ||
          runStatus.status === "queued"
        ) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          runStatus = await openai.beta.threads.runs.retrieve(
            thread.id,
            run.id
          );
        }

        if (runStatus.status === "completed") {
          // 최신 메시지 가져오기
          const messages = await openai.beta.threads.messages.list(thread.id);
          const latestMessage = messages.data[0];

          if (
            latestMessage &&
            latestMessage.content &&
            latestMessage.content.length > 0
          ) {
            initialQuestion = latestMessage.content[0].text.value;

            // TTS로 음성 생성 (Google Cloud TTS가 설정된 경우)
            if (textToSpeech) {
              try {
                const client = new textToSpeech.TextToSpeechClient();
                const request = {
                  input: { text: initialQuestion },
                  voice: { languageCode: "ko-KR", ssmlGender: "NEUTRAL" },
                  audioConfig: { audioEncoding: "MP3" },
                };

                const [response] = await client.synthesizeSpeech(request);
                audioContent = Buffer.from(response.audioContent).toString(
                  "base64"
                );
              } catch (ttsError) {
                console.warn("TTS 생성 실패:", ttsError);
              }
            }
          }
        }
      } catch (questionError) {
        console.warn("초기 질문 생성 실패:", questionError);
        initialQuestion =
          "안녕하세요! 면접을 시작하겠습니다. 자기소개를 해주세요.";
      }
    }

    // 세션 정보를 데이터베이스에 저장 (필요시)
    // const session = await AIInterviewSession.create({
    //   userId,
    //   companyId,
    //   position,
    //   threadId: thread.id,
    //   status: 'active'
    // });

    res.json({
      success: true,
      thread_id: thread.id,
      message: "AI 인터뷰 세션이 시작되었습니다.",
      initialQuestion: initialQuestion,
      audioContent: audioContent,
    });
  } catch (error) {
    console.error("세션 시작 오류:", error);
    res.status(500).json({
      success: false,
      error: "세션 시작 중 오류가 발생했습니다.",
    });
  }
}

// AI 인터뷰 세션 종료
async function endInterviewSession(req, res) {
  try {
    const { threadId } = req.body;

    // 세션 상태 업데이트 (필요시)
    // await AIInterviewSession.updateStatus(threadId, 'completed');

    res.json({
      success: true,
      message: "AI 인터뷰 세션이 종료되었습니다.",
    });
  } catch (error) {
    console.error("세션 종료 오류:", error);
    res.status(500).json({
      success: false,
      error: "세션 종료 중 오류가 발생했습니다.",
    });
  }
}

// AI 면접 질문 생성 (5단계 프로세스)
async function generateQuestion(req, res) {
  try {
    const {
      task_type,
      company_id,
      job_id,
      job_category,
      question_text,
      transcription,
      thread_id,
      current_question_count = 0,
      follow_up_count = 0,
    } = req.body;

    // 사용자 정보 가져오기
    const userId = req.user.userId;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: "사용자를 찾을 수 없습니다.",
      });
    }

    // 사용자의 자기소개서와 이력서 정보 가져오기 (최신 1건 사용)
    const selfIntroductions = await SelfIntroduction.findByUserId(userId);
    const resumes = await Resume.findByUserId(userId);
    const selfIntroductionId =
      Array.isArray(selfIntroductions) && selfIntroductions.length > 0
        ? selfIntroductions[0].id
        : null;
    const resumeId =
      Array.isArray(resumes) && resumes.length > 0 ? resumes[0].id : null;

    const userData = {
      task_type,
      company_id,
      job_id,
      job_category,
      question_text,
      transcription,
      self_introduction_id: selfIntroductionId,
      resume_id: resumeId,
      current_question_count,
      follow_up_count,
    };

    // aiInterviewService의 generateQuestion 함수 호출
    const aiInterviewService = require("../services/aiInterviewService");
    const result = await aiInterviewService.generateQuestion(
      userData,
      thread_id
    );

    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: result.error,
      });
    }

    // TTS로 음성 생성 (Google Cloud TTS가 설정된 경우)
    let audioContent = null;
    if (textToSpeech && result.data.question_text) {
      try {
        const client = new textToSpeech.TextToSpeechClient();
        const request = {
          input: { text: result.data.question_text },
          voice: { languageCode: "en-US", name: "en-US-Journey-F" },
          audioConfig: { audioEncoding: "MP3" },
        };

        const [response] = await client.synthesizeSpeech(request);
        audioContent = Buffer.from(response.audioContent).toString("base64");
      } catch (ttsError) {
        console.warn("TTS 생성 실패:", ttsError);
      }
    }

    res.json({
      success: true,
      data: result.data,
      thread_id: result.thread_id,
      audioContent: audioContent,
    });
  } catch (error) {
    console.error("질문 생성 오류:", error);
    res.status(500).json({
      success: false,
      error: "질문 생성 중 오류가 발생했습니다.",
    });
  }
}

// 사용자의 면접 세션 목록 조회
async function getUserSessions(req, res) {
  try {
    const userId = req.user.userId;

    // 실제 데이터베이스에서 세션 조회
    const InterviewSession = require("../models/InterviewSession");
    const sessions = await InterviewSession.findByUserId(userId);

    // 프론트엔드가 기대하는 형식으로 변환
    const formattedSessions = sessions.map((session) => ({
      sessionId: session.session_id,
      company: session.company_name || "Unknown Company",
      position: "AI 면접", // 기본값
      createdAt: session.started_at,
      status: session.ended_at ? "completed" : "active",
      duration:
        session.ended_at && session.started_at
          ? Math.floor(
              (new Date(session.ended_at) - new Date(session.started_at)) / 1000
            )
          : 0,
    }));

    res.json({
      success: true,
      data: formattedSessions,
      meta: {
        userId,
        totalSessions: formattedSessions.length,
      },
    });
  } catch (error) {
    console.error("❌ 사용자 세션 목록 조회 오류:", error);
    res.status(500).json({
      success: false,
      message: "세션 목록 조회 중 오류가 발생했습니다.",
      error: error.message,
    });
  }
}

module.exports = {
  transcribeAudio,
  handleChat,
  startInterviewSession,
  endInterviewSession,
  generateQuestion,
  getUserSessions,
};
