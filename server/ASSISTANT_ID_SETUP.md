# Assistant ID 설정 가이드

## ⚠️ 중요: 반드시 설정해야 합니다!

**각 기업/직무에 해당하는 Assistant ID가 없으면 면접을 시작할 수 없습니다.**

- 기본 fallback Assistant ID는 사용하지 않습니다
- Assistant ID가 없으면 에러가 발생하고 면접 선택 페이지로 돌아갑니다

## 필요한 Assistant 총 개수: 23개

### 1. 기업별 Assistant (4개)

```env
BAEMIN=asst_baemin_xxx
COUPANG=asst_coupang_xxx
NAVER=asst_naver_xxx
KAKAO=asst_kakao_xxx
```

### 2. 일반 직무별 Assistant (11개)

```env
CS_ASSISTANT=asst_cs_xxx
DATA_AI_ASSISTANT=asst_data_ai_xxx
DESIGN_UX_UI_ASSISTANT=asst_design_ux_ui_xxx
EDUCATION_ASSISTANT=asst_education_xxx
HR_ASSISTANT=asst_hr_xxx
IT_DEV_SPECIALIZED_ASSISTANT=asst_it_dev_specialized_xxx
IT_SOFTWARE_DEV_ASSISTANT=asst_it_software_dev_xxx
MARKETING_ASSISTANT=asst_marketing_xxx
MEDIA_CULTURE_ASSISTANT=asst_media_culture_xxx
RD_RESEARCH_ASSISTANT=asst_rd_research_xxx
STARTUP_ASSISTANT=asst_startup_xxx
```

### 3. 개발 전문 직무별 Assistant (8개)

```env
AI_ENGINEER_ASSISTANT=asst_ai_engineer_xxx
BACKEND_DEVELOPER_ASSISTANT=asst_backend_developer_xxx
CLOUD_ENGINEER_ASSISTANT=asst_cloud_engineer_xxx
DATA_ANALYST_ASSISTANT=asst_data_analyst_xxx
FRONTEND_DEVELOPER_ASSISTANT=asst_frontend_developer_xxx
NETWORK_SPECIALIST_ASSISTANT=asst_network_specialist_xxx
PRODUCT_PLANNER_ASSISTANT=asst_product_planner_interview_id
SECURITY_SPECIALIST_ASSISTANT=asst_security_specialist_xxx
```

---

## 빠른 시작 (테스트용)

테스트 단계에서는 모든 환경 변수를 **같은 Assistant ID**로 설정해도 됩니다:

```env
# 테스트용: 모두 같은 ID 사용
BAEMIN=asst_your_single_assistant_id
COUPANG=asst_your_single_assistant_id
NAVER=asst_your_single_assistant_id
KAKAO=asst_your_single_assistant_id

CS_ASSISTANT=asst_your_single_assistant_id
DATA_AI_ASSISTANT=asst_your_single_assistant_id
DESIGN_UX_UI_ASSISTANT=asst_your_single_assistant_id
EDUCATION_ASSISTANT=asst_your_single_assistant_id
HR_ASSISTANT=asst_your_single_assistant_id
IT_DEV_SPECIALIZED_ASSISTANT=asst_your_single_assistant_id
IT_SOFTWARE_DEV_ASSISTANT=asst_your_single_assistant_id
MARKETING_ASSISTANT=asst_your_single_assistant_id
MEDIA_CULTURE_ASSISTANT=asst_your_single_assistant_id
RD_RESEARCH_ASSISTANT=asst_your_single_assistant_id
STARTUP_ASSISTANT=asst_your_single_assistant_id

AI_ENGINEER_ASSISTANT=asst_your_single_assistant_id
BACKEND_DEVELOPER_ASSISTANT=asst_your_single_assistant_id
CLOUD_ENGINEER_ASSISTANT=asst_your_single_assistant_id
DATA_ANALYST_ASSISTANT=asst_your_single_assistant_id
FRONTEND_DEVELOPER_ASSISTANT=asst_your_single_assistant_id
NETWORK_SPECIALIST_ASSISTANT=asst_your_single_assistant_id
PRODUCT_PLANNER_ASSISTANT=asst_your_single_assistant_id
SECURITY_SPECIALIST_ASSISTANT=asst_your_single_assistant_id
```

**주의**: 사용하지 않을 기업/직무의 Assistant ID는 설정하지 않아도 되지만,
사용자가 해당 기업/직무를 선택하면 에러가 발생하고 면접을 시작할 수 없습니다.

---

## OpenAI Assistant 생성 방법

1. OpenAI Platform에 접속: https://platform.openai.com/assistants
2. "Create" 버튼 클릭
3. Assistant 설정:
   - **Name**: 예) "프론트엔드 개발자 면접관"
   - **Instructions**: 해당 직무/기업에 맞는 프롬프트 작성
   - **Model**: gpt-4-turbo 또는 gpt-4
4. Assistant ID 복사 (asst_xxx 형식)
5. `.env` 파일에 추가

---

## 프롬프트 예시

### 기업별 (예: 배민)

```
당신은 배달의 민족의 채용 담당자입니다.
배달의 민족의 기업 문화와 가치관을 반영하여 면접 질문을 생성하고 평가하세요.
- 고객 중심 사고
- 빠른 실행력
- 데이터 기반 의사결정
```

### 직무별 (예: 프론트엔드 개발자)

```
당신은 프론트엔드 개발자 채용 담당자입니다.
다음 기술과 역량을 중점적으로 평가하세요:
- React, Vue.js 등 프론트엔드 프레임워크
- HTML/CSS/JavaScript 기초
- 웹 접근성 및 성능 최적화
- 사용자 경험 (UX) 이해도
- 반응형 웹 디자인
```

---

## 로그 확인

서버 실행 시 다음과 같은 로그가 표시됩니다:

```
✅ 직무별 Assistant 선택: frontend_developer -> asst_xxx123
✅ 기업별 Assistant 선택: naver -> asst_xxx456
⚠️ 직무 marketing에 대한 Assistant ID가 없습니다. 기본 Assistant 사용
```

- ✅ 표시: 해당 Assistant ID가 정상적으로 로드됨
- ⚠️ 표시: 환경 변수가 없어서 기본 Assistant 사용

---

## 문제 해결

### Q: "Assistant ID가 설정되지 않았습니다" 에러가 발생해요

A:

1. `.env` 파일이 `server/` 디렉토리에 있는지 확인하세요
2. 선택한 기업/직무에 해당하는 환경 변수가 설정되어 있는지 확인하세요
3. 서버를 재시작하세요 (`npm restart` 또는 `node server.js`)

### Q: 모든 직무에 같은 Assistant를 사용해도 되나요?

A: 네, 테스트 단계에서는 가능합니다. 모든 환경 변수를 같은 Assistant ID로 설정하면 됩니다.
단, 직무별로 특화된 질문을 받으려면 각각 별도로 생성하는 것이 좋습니다.

### Q: 특정 직무의 Assistant만 만들고 싶어요

A: 가능하지만, **설정하지 않은 직무를 사용자가 선택하면 면접을 시작할 수 없습니다.**
사용하지 않을 직무는 프론트엔드에서 숨기거나, 모든 직무에 대해 최소한 1개의 범용 Assistant ID를 설정하세요.

### Q: 에러 발생 시 어떻게 되나요?

A: Assistant ID가 없으면:

1. 서버 콘솔에 `❌ 직무 xxx에 대한 Assistant ID가 설정되지 않았습니다` 로그 출력
2. 사용자에게 에러 메시지 알림 표시
3. 자동으로 면접 선택 페이지(`/ai-interview/select`)로 돌아감
