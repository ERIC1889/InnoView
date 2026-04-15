# 🎤 통합 음성 분석 시스템

## 📋 개요

InnoView의 이중 음성 시스템을 통합하여 일관성 있고 확장 가능한 구조로 개선했습니다.

## 🔄 통합 전후 비교

### **Before (이중 시스템)**

```
일반 면접: user_answers → voice_analysis_results (AssemblyAI)
AI 면접: ai_interview_answers.ai_analysis (JSON)
```

### **After (통합 시스템)**

```
모든 면접: voice_analysis_results (통합 테이블)
- AssemblyAI + OpenAI 분석 결합
- JSON raw_data로 상세 정보 저장
- analysis_type으로 분석 방식 구분
```

## 🗃️ 새로운 테이블 구조

### `voice_analysis_results` (확장됨)

```sql
CREATE TABLE voice_analysis_results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  answer_id INT UNIQUE NOT NULL,
  pronunciation_score DECIMAL(5,2),      -- 발음 점수 (0-100)
  emotion VARCHAR(50),                   -- 감정 상태
  speed_wpm INT,                         -- 분당 단어 수
  filler_count INT,                      -- 필러 단어 개수
  pitch_variation DECIMAL(5,2),          -- 음성 변조 (새로 추가)
  confidence_score DECIMAL(5,2),         -- 신뢰도 점수 (새로 추가)
  analysis_type ENUM('assemblyai', 'openai', 'combined'), -- 분석 타입 (새로 추가)
  raw_analysis_data JSON,                -- 원본 분석 데이터 (새로 추가)
  created_at TIMESTAMP,                  -- 생성 시간 (새로 추가)
  updated_at TIMESTAMP,                  -- 수정 시간 (새로 추가)
  FOREIGN KEY (answer_id) REFERENCES user_answers(id) ON DELETE CASCADE
);
```

### `feedback_reports` (확장됨)

```sql
CREATE TABLE feedback_reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id INT UNIQUE NOT NULL,
  total_score DECIMAL(5,2),              -- 확장된 점수 범위
  strengths TEXT,                        -- 강점 (새로 추가)
  weaknesses TEXT,                       -- 약점 (새로 추가)
  suggestions TEXT,                      -- 개선 제안 (새로 추가)
  report TEXT,                           -- 기존 리포트
  report_json JSON,                      -- JSON 리포트 (새로 추가)
  created_at TIMESTAMP,
  updated_at TIMESTAMP,                  -- 수정 시간 (새로 추가)
  FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE
);
```

## 🛠️ 사용 방법

### 1. 마이그레이션 실행

```bash
# 데이터베이스 스키마 업데이트
node server/migrations/unifyVoiceSystem.js
```

### 2. API 엔드포인트

#### **통합 음성 분석 실행**

```javascript
POST /api/voice-unified/unified-analysis
{
  "answerId": 123,
  "answerType": "user" | "ai"
}
```

#### **세션 전체 분석**

```javascript
POST /api/voice-unified/unified-analysis/session/:sessionId
{
  "sessionType": "regular" | "ai"
}
```

#### **분석 결과 조회**

```javascript
GET /api/voice-unified/unified-analysis/:answerId?answerType=user|ai
```

#### **사용자 통합 통계**

```javascript
GET / api / voice - unified / unified - stats / user;
```

### 3. 프로그래밍 사용법

#### **통합 분석 실행**

```javascript
const UnifiedVoiceAnalysisService = require("./services/unifiedVoiceAnalysisService");

// 단일 답변 분석
const result = await UnifiedVoiceAnalysisService.performUnifiedAnalysis(
  answerId,
  audioPath,
  "user" // 또는 'ai'
);

// 세션 전체 분석
const sessionResult = await UnifiedVoiceAnalysisService.analyzeSessionAnswers(
  sessionId,
  "regular" // 또는 'ai'
);
```

#### **통합 모델 사용**

```javascript
const VoiceAnalysis = require("./models/VoiceAnalysis");

// AI 답변용 분석 생성
await VoiceAnalysis.createForAIAnswer(aiAnswerId, analysisData);

// 통합 분석 결과 조회
const analysis = await VoiceAnalysis.getUnifiedAnalysis(answerId, "ai");

// AI 세션 분석 결과 조회
const aiAnalyses = await VoiceAnalysis.findByAISessionId(aiSessionId);
```

## 🔧 분석 데이터 구조

### **분석 결과 객체**

```javascript
{
  answer_id: 123,
  pronunciation_score: 85.5,
  emotion: "POSITIVE",
  speed_wpm: 150,
  filler_count: 3,
  pitch_variation: 0.0,
  confidence_score: 85.5,
  analysis_type: "combined",
  raw_analysis_data: {
    assembly_ai: {
      transcript: "분석된 텍스트...",
      confidence: 0.855,
      words_per_minute: 150,
      sentiment_analysis: [...],
      auto_highlights: [...]
    },
    openai: {
      clarity_score: 80,
      content_quality: 85,
      structure_score: 75,
      keyword_relevance: 90,
      overall_impression: "..."
    },
    analysis_timestamp: "2024-01-01T00:00:00.000Z"
  }
}
```

## 🚀 개선사항

### **1. 통합된 분석**

- AssemblyAI (음성 품질) + OpenAI (내용 품질) 결합
- 더 정확하고 포괄적인 분석 결과

### **2. 확장성**

- 새로운 분석 엔진 쉽게 추가 가능
- JSON raw_data로 유연한 데이터 저장

### **3. 성능 최적화**

- 중복 분석 방지
- 인덱스 추가로 쿼리 성능 향상

### **4. 호환성**

- 기존 API 유지하면서 새로운 통합 API 제공
- 점진적 마이그레이션 가능

## ⚠️ 주의사항

### **1. API 키 설정 필요**

```bash
# .env 파일에 추가
ASSEMBLY_API_KEY=your_assemblyai_key
OPENAI_API_KEY=your_openai_key
```

### **2. 음성 파일 경로**

- `audio_files/` (사용자 음성)
- `audio_files_AI/` (AI 응답 음성)

### **3. 마이그레이션 후 확인**

```javascript
// 레거시 데이터 마이그레이션
POST / api / voice - unified / migrate - legacy;
```

## 📈 모니터링

### **분석 타입별 통계**

```javascript
GET / api / voice - unified / unified - stats / analysis - types;
```

### **사용자 통합 통계**

```javascript
GET / api / voice - unified / unified - stats / user;
```

## 🧹 **정리된 파일들**

### **제거된 레거시 파일들**

- ❌ `server/controllers/voiceAnalysis.js` - 독립 실행용 컨트롤러
- ❌ `server/controllers/voiceController.js` - 레거시 음성 컨트롤러
- ❌ `server/services/voiceAnalysisService.js` - 레거시 음성 분석 서비스
- ❌ `server/routes/voiceRoutes.js` - 레거시 음성 라우트

### **통합된 새로운 구조**

- ✅ `server/controllers/unifiedVoiceController.js` - 통합 음성 컨트롤러
- ✅ `server/services/unifiedVoiceAnalysisService.js` - 통합 음성 분석 서비스
- ✅ `server/routes/unifiedVoiceRoutes.js` - 통합 음성 라우트
- ✅ **API 경로 변경**: `/api/voice-unified/*` → `/api/voice/*` (기존 경로 유지)

### **업데이트된 파일들**

- 🔄 `server/services/reportService.js` - 통합 서비스 사용
- 🔄 `server/controllers/reportController.js` - 통합 서비스 사용
- 🔄 `server/app.js` - 통합 라우트만 사용

## 🔮 향후 개선 계획

1. **실시간 음성 분석** - WebSocket 기반
2. **pitch_variation 실제 구현** - 음성 신호 처리
3. **감정 분석 고도화** - 더 세밀한 감정 상태 분석
4. **성능 최적화** - 분석 결과 캐싱
5. **AI 모델 업그레이드** - 최신 음성 인식 모델 적용
