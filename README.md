# InnoView — AI 기반 맞춤형 모의 면접 연습 플랫폼

이력서·자기소개서를 분석해 기업별 맞춤 질문을 생성하고, 음성·표정·자세 분석까지 결합해 피드백을 제공하는 웹 서비스입니다.

---

## 스크린샷 / 데모 URL

- 데모 URL: _배포 예정_
- 주요 화면
  - 홈 / 로그인 / 회원가입
  - 대시보드 (이력서·자기소개서 관리)
  - AI 면접 선택 → 면접룸(실시간 음성/웹캠) → 피드백 → 최종 리포트

> `client/src/pages` 하위의 각 화면 컴포넌트가 실제 UI 기준 흐름과 1:1로 매칭됩니다.

---

## 기술 스택

### Frontend (`client/`)
- React 19, React Router DOM 7
- Axios (API 클라이언트)
- TensorFlow.js + face-detection / face-landmarks-detection / pose-detection (실시간 표정·자세 분석)
- react-markdown + remark-gfm + rehype-highlight (피드백 렌더링)
- html2pdf.js (최종 리포트 PDF 내보내기)
- Web Speech API / MediaRecorder (브라우저 네이티브 STT·녹음)

### Backend (`server/`)
- Node.js + Express 4
- MySQL 8 (mysql2)
- JWT 인증 + bcrypt
- OpenAI SDK (GPT-4o-mini, Whisper, Assistants API)
- Google Cloud Text-to-Speech
- fluent-ffmpeg + @ffmpeg-installer/ffmpeg (오디오 변환)
- multer (업로드), pdf-parse (이력서 파싱)

### 공용 (`shared/`)
- `constants.js`, `enums.js`, `types.js` — 클라이언트·서버가 공유하는 상수/열거형

---

## 주요 기능

1. **회원 관리** — 이메일 기반 회원가입·로그인, JWT 보호 라우트(`ProtectedRoute`).
2. **문서 작성·관리** — 이력서 / 자기소개서 복수 작성·수정·삭제 (`WriteForm`, `EditDocument`, `MyPage`).
3. **기업별 AI 면접** — 카카오·네이버·쿠팡·배민 등 기업별 Assistant ID를 사용해 맞춤 질문 생성.
4. **실시간 면접룸**
   - MediaRecorder로 답변 녹음 → Whisper STT
   - GPT-4o-mini로 자기소개 요청 → 초기 질문 → 꼬리 질문 → 다음 질문 → 종료 단계 순차 진행
   - Google Cloud TTS로 AI 면접관 음성 재생
   - 웹캠 기반 얼굴·자세·감정 분석 (TensorFlow.js)
5. **통합 음성 분석** — 발음, 감정, WPM, 필러 단어, 신뢰도 등 지표를 `voice_analysis_results`에 저장.
6. **피드백 & 최종 리포트** — 세션별 피드백(의사소통/전문지식/인성 점수, 강점·약점·개선안) + 누적 리포트 PDF 출력.

---

## 폴더 구조

```
InnoView/
├── client/                     # React 19 (CRA) 프론트엔드
│   ├── public/
│   └── src/
│       ├── App.jsx             # 라우트 정의
│       ├── components/         # Layout, ProtectedRoute, WebcamViewer, IntegratedAnalysisDisplay
│       ├── context/            # UserContext (인증 상태)
│       ├── hooks/              # useWebcam
│       ├── pages/              # Home, Login/, Dashboard, WriteForm, EditDocument,
│       │                       # MyPage, AIInterviewList/Select/Room/Feedback, FinalReport
│       ├── services/           # api.js(Axios), faceAnalysisService, postureAnalysisService,
│       │                       # simpleEmotionAnalysis
│       ├── styles/             # 페이지별 CSS
│       └── utils/              # jobConstants, webcamAnalysis
│
├── server/                     # Express + MySQL 백엔드
│   ├── app.js                  # 미들웨어·라우터 등록
│   ├── server.js               # 진입점
│   ├── config/                 # db.js, dbConfig.js
│   ├── routes/                 # auth, user, company, interview, aiInterview,
│   │                           # question, report, unifiedVoice
│   ├── controllers/            # 각 라우트별 핸들러 + audio_files/, audio_files_AI/
│   ├── services/               # aiInterviewService, reportService,
│   │                           # unifiedVoiceAnalysisService
│   ├── models/                 # User, Company, Resume, SelfIntroduction,
│   │                           # Question, InterviewSession, UserAnswer, Report,
│   │                           # AIInterviewSession/Question/Answer/Feedback,
│   │                           # VoiceAnalysis, index
│   ├── middleware/             # authMiddleware (JWT 검증)
│   ├── migrations/             # unifyVoiceSystem 등
│   ├── utils/                  # 공용 유틸
│   ├── docs/                   # 설계/설정 문서
│   ├── resetDatabase.js        # 개발용 스키마 리셋
│   └── ASSISTANT_ID_SETUP.md   # OpenAI Assistant 세팅 가이드
│
├── shared/                     # 프런트·백엔드 공유 상수
│   ├── constants.js
│   ├── enums.js
│   └── types.js
│
└── data/                       # 기업/직무 샘플 데이터, file_search 자료
    ├── Company/
    ├── Part/
    ├── Dev_Part/
    └── file_search/
```

---

## 실행 방법

### 1. 요구 사항
- Node.js 18+ (개발 환경은 20 권장)
- MySQL 8+
- FFmpeg (패키지에 `@ffmpeg-installer/ffmpeg` 번들, 별도 설치 불필요)

### 2. 저장소 클론 및 의존성 설치
```bash
git clone <new-repo-url> InnoView
cd InnoView

# 서버
cd server && npm install

# 클라이언트
cd ../client && npm install
```

### 3. 환경 변수 (`server/.env`)
```env
# DB
DB_HOST=localhost
DB_USER=innoview_user
DB_PASSWORD=********
DB_NAME=innoview

# Auth
JWT_SECRET=replace-with-32chars-min

# OpenAI
OPENAI_API_KEY=sk-...
ASSISTANT_ID=asst_default
KAKAO=asst_kakao
NAVER=asst_naver
COUPANG=asst_coupang
BAEMIN=asst_baemin

# (선택) Google Cloud TTS
GOOGLE_APPLICATION_CREDENTIALS=./keys/google-tts.json

# Server
NODE_ENV=development
PORT=3001
```

### 4. DB 초기화
```bash
cd server
node resetDatabase.js        # 개발용 스키마 재생성
# 필요 시 migrations/ 내 스크립트 개별 실행
```

### 5. 개발 서버 실행
```bash
# 터미널 1 — API (http://localhost:3001)
cd server && npm run dev

# 터미널 2 — Web (http://localhost:3000)
cd client && npm start
```

### 6. 프로덕션 빌드
```bash
cd client && npm run build
cd ../server && npm start
```

---

## 트러블슈팅 / 의사결정

### 음성 분석 시스템 통합 (`migrations/unifyVoiceSystem.js`)
- **배경**: 초기에는 AssemblyAI 기반 분석과 OpenAI 기반 분석 결과 테이블이 분리되어 있어, 답변 한 건에 대해 동일 지표를 두 곳에서 조회해야 했습니다.
- **결정**: `voice_analysis_results` 단일 테이블 + `analysis_type ENUM('assemblyai','openai','combined')` + `raw_analysis_data JSON` 구조로 통합.
- **효과**: 컨트롤러(`unifiedVoiceController.js`)와 서비스(`unifiedVoiceAnalysisService.js`)가 단일 소스로 수렴되고, 이후 지표 추가 시 JSON 컬럼으로 유연하게 확장.

### Assistants API vs. Chat Completions
- 기업별 프롬프트/지식 베이스가 많아, 매 요청마다 system 프롬프트를 주입하는 Chat Completions 방식은 토큰 낭비가 큼.
- OpenAI Assistants API + 기업별 `ASSISTANT_ID`를 `.env`로 주입하고, 세션당 `thread_id`를 `ai_interview_sessions`에 저장하여 대화 맥락을 서버 측에 위임.
- 설정 상세: `server/ASSISTANT_ID_SETUP.md`.

### TTS 지연 최소화
- 질문 텍스트 생성 직후 Google Cloud TTS로 MP3를 생성해 `controllers/audio_files_AI/`에 저장, 클라이언트는 정적 URL로 바로 재생.
- 사용자가 답변을 녹음하는 동안 다음 질문의 TTS를 비동기로 선생성하는 구조로 체감 대기 시간을 줄였습니다.

### 업로드 크기 / 웹캠 분석 페이로드
- 웹캠 분석(표정·자세 좌표)이 페이로드를 크게 만들어 Express 기본 100kb 제한에 걸림.
- `app.js`에서 `express.json({ limit: '10mb' })`, `urlencoded({ limit: '10mb' })`로 상향 — 보안상 10mb 초과 데이터는 별도 업로드 엔드포인트로 분리하는 방향을 전제로 함.

### FFmpeg 번들링
- 로컬/배포 환경에서 FFmpeg 경로 이슈가 반복되어 `@ffmpeg-installer/ffmpeg`를 의존성으로 포함, `fluent-ffmpeg.setFfmpegPath()`로 고정.

### 인증 흐름
- 토큰은 클라이언트 `UserContext`에 보관하고, Axios 인터셉터(`services/api.js`)에서 `Authorization: Bearer`로 자동 주입.
- 서버는 `middleware/authMiddleware.js`에서 JWT 검증 후 `req.user`에 주입하는 단일 지점 패턴.

### 커밋 컨벤션
- 본 저장소는 **Conventional Commits**를 따릅니다: `feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`, `style:`, `perf:`.
- 예) `feat: AI 면접 꼬리질문 생성 로직 추가`, `fix: TTS 캐시 경로 인코딩 오류 수정`, `refactor: 음성 분석 결과 테이블 통합`.
