# InnoView

이력서와 직무에 맞는 면접 질문을 만들고, 답변을 음성·텍스트·영상으로 분석해 꼬리 질문을 이어 가는 모의 면접 서비스입니다. 2025.05–08 팀 초안에서 백엔드·프론트엔드·AI 모델을 맡아 오픈소스 개발자대회에 출품했고, 2025.10–12에 혼자 리뉴얼하며 직무별 면접을 더했습니다. 한신대 AI 면접 특강 2회(2025.10)와 쏘랩 시연(2025.11)에서 학생들이 직접 써 봤습니다.

## 무엇을 하나요

- **이력서·자기소개서 관리** — 이메일 회원가입과 JWT 로그인, 문서 여러 개를 작성·수정·삭제합니다.
- **기업·직무별 AI 면접** — 기업과 직무마다 따로 둔 OpenAI Assistant가 자기소개 요청 → 초기 질문 → 꼬리 질문 → 다음 질문 → 마무리 순서로 면접을 진행합니다. 면접은 서버에서 15문항으로 제한합니다.
- **면접룸** — 답변을 녹음해 Whisper로 받아 적고, Google TTS가 면접관 질문을 읽어 줍니다. 표정·시선·자세는 브라우저에서 TensorFlow.js로, 발음·감정·말 속도·간투사는 서버에서 분석합니다.
- **피드백과 리포트** — 세션별 점수(의사소통·전문지식·인성)와 강점·약점·개선안, 누적 리포트 PDF.

## 구조

브라우저(React, 영상 분석) → Express API(면접 진행, 음성 변환·분석, PDF 리포트) → OpenAI Assistants · Whisper · AssemblyAI · Google TTS → MySQL.

```
InnoView/
├── client/                     # React 19 (CRA)
│   └── src/
│       ├── pages/              # Home, Login, Dashboard, WriteForm, EditDocument, MyPage,
│       │                       # AIInterviewList/Select/Room/Feedback, FinalReport
│       ├── components/         # Layout, ProtectedRoute, WebcamViewer, IntegratedAnalysisDisplay
│       ├── services/           # api.js(Axios), faceAnalysisService, postureAnalysisService, simpleEmotionAnalysis
│       ├── hooks/useWebcam     # 웹캠
│       └── context/            # UserContext (인증 상태)
├── server/                     # Express 4 + MySQL
│   ├── routes/                 # auth, user, company, interview, aiInterview, question, report, unifiedVoice
│   ├── controllers/ · services/   # aiInterviewService, reportService, unifiedVoiceAnalysisService
│   ├── models/                 # User, Company, Resume, SelfIntroduction, Question, InterviewSession,
│   │                           # UserAnswer, Report, AIInterviewSession/Question/Answer/Feedback, VoiceAnalysis
│   ├── middleware/             # JWT 검증
│   ├── migrations/             # 음성 분석 결과 테이블 통합 등
│   ├── resetDatabase.js        # 개발용 스키마 재생성
│   └── ASSISTANT_ID_SETUP.md   # Assistant 설정 안내
├── shared/                     # 클라이언트·서버 공용 상수 · 열거형 · 타입
└── data/                       # 기업·직무 샘플 데이터, file_search 자료
```

## 실행

준비물: Node.js 18+ · MySQL 8+ · OpenAI API 키. FFmpeg는 패키지에 번들돼 있어 따로 설치하지 않습니다.

```bash
cd server && npm install
cd ../client && npm install
```

`server/.env`

```env
DB_HOST=localhost
DB_USER=innoview_user
DB_PASSWORD=********
DB_NAME=innoview
JWT_SECRET=replace-with-32chars-min
OPENAI_API_KEY=sk-...
ASSISTANT_ID=asst_default          # 기본 면접관
KAKAO=asst_kakao                   # 기업별 Assistant (server/ASSISTANT_ID_SETUP.md)
NAVER=asst_naver
COUPANG=asst_coupang
BAEMIN=asst_baemin
GOOGLE_APPLICATION_CREDENTIALS=./keys/google-tts.json   # 선택
NODE_ENV=development
PORT=3001
```

```bash
cd server && node resetDatabase.js   # 개발용 스키마 재생성
cd server && npm run dev             # API  http://localhost:3001
cd client && npm start               # Web  http://localhost:3000
```

배포 빌드는 `cd client && npm run build` 뒤 `cd server && npm start`입니다. 공개 배포는 하지 않았습니다.

## 기술

React 19 · React Router 7 · Axios · TensorFlow.js(face-detection · face-landmarks-detection · pose-detection) · Web Speech API · MediaRecorder · html2pdf.js · Node.js · Express 4 · MySQL(mysql2) · JWT · OpenAI(Assistants API · Whisper · GPT-4o-mini) · AssemblyAI · Google Cloud Text-to-Speech · fluent-ffmpeg · multer · pdf-parse

## 문제 해결

- **끝나지 않는 면접** — AI 면접관이 꼬리 질문을 끝없이 만들었습니다. 프롬프트 수정만으로는 멈추지 않아 서버 규칙으로 막았습니다. 총 15문항, 15번째는 고정 마무리, 꼬리 질문은 짧은 답변에 한 번까지입니다.
- **직무에 맞는 질문** — 프롬프트 하나에 모든 직무를 넣으니 직무와 무관한 자료가 검색돼 질문이 두루뭉술했습니다. 질문 데이터와 검색 자료를 직무·기업별로 나누고 Assistant도 따로 만든 뒤에야 지원 직무와 기업에 맞는 질문이 나왔습니다.

### 설계 판단

- **Assistants API** — 기업별 프롬프트와 지식 자료가 많아 매 요청에 system 프롬프트를 넣는 방식은 토큰 낭비가 컸습니다. 기업별 `ASSISTANT_ID`를 환경 변수로 두고 세션의 `thread_id`를 저장해 대화 맥락을 서버 쪽에 맡겼습니다.
- **영상은 브라우저에서** — 프레임 이미지는 너무 커서 표정·시선·자세는 브라우저에서 분석하고 결과 값만 서버로 보냅니다. 그래도 분석 결과가 Express 기본 한도를 넘어 본문 한도를 10MB로 올렸습니다.
- **음성 분석 결과 통합** — AssemblyAI 분석과 OpenAI 분석 결과가 다른 테이블에 있어 같은 지표를 두 곳에서 읽어야 했습니다. `voice_analysis_results` 한 테이블에 `analysis_type`과 JSON 컬럼으로 합쳤습니다.
- **TTS 지연** — 질문을 만든 직후 TTS MP3를 만들어 저장하고, 사용자가 답하는 동안 다음 질문의 음성을 미리 만들어 체감 대기를 줄였습니다.
- **녹음 변환** — 브라우저 녹음(WebM)은 Whisper가 바로 받지 못해 ffmpeg로 WAV로 바꿔 넘깁니다. 환경마다 FFmpeg 경로가 달라 번들 바이너리로 고정했습니다.

## 결과

- 2025 한신 AISW 페스티벌 창업 아이디어 부문 장려상
- 오픈소스 개발자대회 출품. 한신대 AI 면접 특강 2회(2025.10)와 쏘랩 시연(2025.11)에서 학생들이 직접 사용했습니다.

## 한계

- 면접 질문의 품질은 모델보다 검색에 어떤 자료를 넣느냐에 더 좌우됩니다. 자료가 적은 직무는 질문이 일반적입니다.
- 공개 배포가 없고, 기업별 Assistant는 직접 만들어 ID를 넣어야 합니다.
- 전사 정확도는 녹음 환경에 따라 달라집니다.

## 기록

- 포트폴리오: https://junyoung-portfolio.vercel.app/projects/innoview
