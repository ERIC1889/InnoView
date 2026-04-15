import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  selfIntroductionAPI, 
  resumeAPI, 
  aiInterviewAPI 
} from '../services/api';
import Layout from '../components/Layout';
import '../styles/AIInterviewSelect.css';

// 개발 환경 확인
const isDevelopment = process.env.NODE_ENV === 'development';

// 기업 목록
const COMPANIES = [
  { id: 'baemin', name: '배달의 민족' },
  { id: 'coupang', name: '쿠팡' },
  { id: 'naver', name: '네이버' },
  { id: 'kakao', name: '카카오' }
];

// 직무 카테고리
const JOB_CATEGORIES = [
  { id: 'general', name: '일반 직무' },
  { id: 'dev', name: '개발 전문 직무' }
];

// 일반 직무 목록
const GENERAL_JOBS = [
  { id: 'cs', name: '고객 서비스 (CS)' },
  { id: 'design_ux_ui', name: '디자인/UX/UI' },
  { id: 'education', name: '교육' },
  { id: 'hr', name: '인사/HR' },
  { id: 'marketing', name: '마케팅/브랜드 기획' },
  { id: 'media_culture', name: '미디어/문화/콘텐츠' },
  { id: 'rd_research', name: 'R&D/연구개발' },
  { id: 'startup', name: '스타트업' }
];

// 개발 전문 직무 목록
const DEV_JOBS = [
  { id: 'ai_engineer', name: 'AI 엔지니어' },
  { id: 'backend_developer', name: '백엔드 개발자' },
  { id: 'cloud_engineer', name: '클라우드 엔지니어' },
  { id: 'data_analyst', name: '데이터 분석가' },
  { id: 'frontend_developer', name: '프론트엔드 개발자' },
  { id: 'network_specialist', name: '네트워크 전문가' },
  { id: 'product_planner', name: '서비스 기획자' },
  { id: 'security_specialist', name: '보안 전문가' }
];

const AIInterviewSelect = () => {
  const [interviewType, setInterviewType] = useState(''); // 'company' or 'job'
  const [selfIntroductions, setSelfIntroductions] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [selectedJobCategory, setSelectedJobCategory] = useState('');
  const [selectedJob, setSelectedJob] = useState('');
  const [selectedSelfIntro, setSelectedSelfIntro] = useState('');
  const [selectedResume, setSelectedResume] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [selfIntroResponse, resumesResponse] = await Promise.all([
        selfIntroductionAPI.getAll(),
        resumeAPI.getAll()
      ]);

      if (selfIntroResponse.success && selfIntroResponse.data) {
        setSelfIntroductions(selfIntroResponse.data);
      } else {
        if (isDevelopment) {
          console.warn('자기소개서 응답 구조가 예상과 다릅니다:', selfIntroResponse);
        }
        setSelfIntroductions([]);
      }

      if (resumesResponse.success && resumesResponse.data) {
        setResumes(resumesResponse.data);
      } else {
        if (isDevelopment) {
          console.warn('이력서 응답 구조가 예상과 다릅니다:', resumesResponse);
        }
        setResumes([]);
      }
    } catch (err) {
      setError('데이터를 불러오는데 실패했습니다.');
      if (isDevelopment) {
        console.error('Error loading data:', err);
      }
      setSelfIntroductions([]);
      setResumes([]);
    } finally {
      setLoading(false);
    }
  };

  // 면접 유형 변경 시 선택 초기화
  const handleInterviewTypeChange = (type) => {
    setInterviewType(type);
    setSelectedCompany('');
    setSelectedJobCategory('');
    setSelectedJob('');
  };

  // 직무 카테고리 변경 시 세부 직무 초기화
  const handleJobCategoryChange = (category) => {
    setSelectedJobCategory(category);
    setSelectedJob('');
  };

  // 선택된 직무 카테고리에 따른 직무 목록 반환
  const getJobList = () => {
    if (selectedJobCategory === 'general') {
      return GENERAL_JOBS;
    } else if (selectedJobCategory === 'dev') {
      return DEV_JOBS;
    }
    return [];
  };

  const handleStartInterview = async () => {
    // 필수 선택 검증
    if (!selectedSelfIntro || !selectedResume) {
      setError('자기소개서와 이력서는 필수입니다.');
      return;
    }

    // 면접 유형 선택 검증
    if (!interviewType) {
      setError('면접 유형을 선택해주세요.');
      return;
    }

    // 기업별 면접 선택 검증
    if (interviewType === 'company' && !selectedCompany) {
      setError('기업을 선택해주세요.');
      return;
    }

    // 직무별 면접 선택 검증
    if (interviewType === 'job') {
      if (!selectedJobCategory) {
        setError('직무 카테고리를 선택해주세요.');
        return;
      }
      if (!selectedJob) {
        setError('세부 직무를 선택해주세요.');
        return;
      }
    }

    try {
      setCreating(true);
      setError(null);

      // 새로운 AI 인터뷰 시스템에 맞는 세션 데이터 구조
      const sessionData = {
        userId: localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')).id : null,
        selfIntroductionId: selectedSelfIntro,
        resumeId: selectedResume,
        interviewType: interviewType
      };

      // 면접 유형에 따라 추가 정보 설정
      if (interviewType === 'company') {
        sessionData.companyId = selectedCompany;
        sessionData.position = '일반';
      } else if (interviewType === 'job') {
        sessionData.jobId = selectedJob;
        sessionData.jobCategory = selectedJobCategory;
        
        // 선택한 직무 이름 찾기
        const jobList = selectedJobCategory === 'general' ? GENERAL_JOBS : DEV_JOBS;
        const jobObj = jobList.find(j => j.id === selectedJob);
        sessionData.position = jobObj ? jobObj.name : '일반';
      }

      if (isDevelopment) {
        console.log('세션 시작 요청:', sessionData);
      }
      const response = await aiInterviewAPI.startSession(sessionData);
      if (isDevelopment) {
        console.log('세션 시작 응답:', response);
      }
      
      if (response.success && response.thread_id) {
        // 선택한 면접 정보를 로컬스토리지에 저장하여 면접실에서 사용
        if (interviewType === 'company') {
          const selectedCompanyObj = COMPANIES.find(c => c.id === selectedCompany);
          if (selectedCompanyObj) {
            localStorage.setItem('ai_interview_type', 'company');
            localStorage.setItem('ai_selected_company_id', selectedCompanyObj.id);
            localStorage.setItem('ai_selected_company_name', selectedCompanyObj.name);
            localStorage.removeItem('ai_selected_job_id');
            localStorage.removeItem('ai_selected_job_name');
          }
        } else if (interviewType === 'job') {
          const jobList = selectedJobCategory === 'general' ? GENERAL_JOBS : DEV_JOBS;
          const selectedJobObj = jobList.find(j => j.id === selectedJob);
          if (selectedJobObj) {
            localStorage.setItem('ai_interview_type', 'job');
            localStorage.setItem('ai_selected_job_id', selectedJobObj.id);
            localStorage.setItem('ai_selected_job_name', selectedJobObj.name);
            localStorage.setItem('ai_selected_job_category', selectedJobCategory);
            localStorage.removeItem('ai_selected_company_id');
            localStorage.removeItem('ai_selected_company_name');
          }
        }
        
        // 새로운 시스템에서는 thread_id를 받아서 면접실로 이동
        const threadId = response.thread_id;
        navigate(`/ai-interview/room/${threadId}`);
      } else {
        throw new Error(response.message || '세션 시작에 실패했습니다.');
      }
    } catch (err) {
      if (isDevelopment) {
        console.error('Error starting session:', err);
      }
      
      // AxiosError인 경우 더 자세한 에러 정보 제공
      if (err.response) {
        // 서버에서 응답을 받았지만 에러 상태인 경우
        const errorMessage = err.response.data?.message || err.response.data?.error || '서버 오류가 발생했습니다.';
        setError(`면접 세션 시작 실패: ${errorMessage}`);
      } else if (err.request) {
        // 요청은 보냈지만 응답을 받지 못한 경우
        setError('서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요.');
      } else {
        // 요청 자체에 문제가 있는 경우
        setError(`면접 세션을 시작하는데 실패했습니다: ${err.message}`);
      }
    } finally {
      setCreating(false);
    }
  };

  const handleCreateSelfIntro = () => {
    navigate('/write?type=self-intro');
  };

  const handleCreateResume = () => {
    navigate('/write?type=resume');
  };

  if (loading) {
    return (
      <Layout>
        <div className="container">
          <div className="ai-interview-select-container">
            <div className="loading">로딩 중...</div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container">
        <div className="ai-interview-select-container">
          <div className="ai-select-header">
            <h1>AI 면접 설정</h1>
            <p>면접에 사용할 정보를 선택해주세요</p>
          </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      <div className="selection-form">
        <div className="form-section">
          <h3>1. 면접 유형 선택</h3>
          <div className="interview-type-selector">
            <button
              className={`type-btn ${interviewType === 'company' ? 'active' : ''}`}
              onClick={() => handleInterviewTypeChange('company')}
            >
              <div className="type-icon">🏢</div>
              <div className="type-title">기업별 면접</div>
              <div className="type-desc">특정 기업에 맞춘 면접</div>
            </button>
            <button
              className={`type-btn ${interviewType === 'job' ? 'active' : ''}`}
              onClick={() => handleInterviewTypeChange('job')}
            >
              <div className="type-icon">💼</div>
              <div className="type-title">직무별 면접</div>
              <div className="type-desc">직무에 맞춘 전문 면접</div>
            </button>
          </div>
        </div>

        {interviewType === 'company' && (
          <div className="form-section">
            <h3>2. 면접 기업 선택</h3>
            <select 
              value={selectedCompany} 
              onChange={(e) => setSelectedCompany(e.target.value)}
              className="form-select"
            >
              <option value="">기업을 선택하세요</option>
              {COMPANIES.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {interviewType === 'job' && (
          <>
            <div className="form-section">
              <h3>2. 직무 카테고리 선택</h3>
              <select 
                value={selectedJobCategory} 
                onChange={(e) => handleJobCategoryChange(e.target.value)}
                className="form-select"
              >
                <option value="">직무 카테고리를 선택하세요</option>
                {JOB_CATEGORIES.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedJobCategory && (
              <div className="form-section">
                <h3>3. 세부 직무 선택</h3>
                <select 
                  value={selectedJob} 
                  onChange={(e) => setSelectedJob(e.target.value)}
                  className="form-select"
                >
                  <option value="">세부 직무를 선택하세요</option>
                  {getJobList().map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        <div className="form-section">
          <h3>{interviewType === 'job' && selectedJobCategory ? '4' : interviewType ? '3' : '2'}. 자기소개서 선택</h3>
          {selfIntroductions.length === 0 ? (
            <div className="empty-state">
              <p>작성된 자기소개서가 없습니다.</p>
              <button onClick={handleCreateSelfIntro} className="create-btn">
                자기소개서 작성하기
              </button>
            </div>
          ) : (
            <select 
              value={selectedSelfIntro} 
              onChange={(e) => setSelectedSelfIntro(e.target.value)}
              className="form-select"
            >
              <option value="">자기소개서를 선택하세요</option>
              {selfIntroductions.map((intro) => (
                <option key={intro.id} value={intro.id}>
                  {intro.title || `자기소개서 ${intro.id}`}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="form-section">
          <h3>{interviewType === 'job' && selectedJobCategory ? '5' : interviewType ? '4' : '3'}. 이력서 선택</h3>
          {resumes.length === 0 ? (
            <div className="empty-state">
              <p>작성된 이력서가 없습니다.</p>
              <button onClick={handleCreateResume} className="create-btn">
                이력서 작성하기
              </button>
            </div>
          ) : (
            <select 
              value={selectedResume} 
              onChange={(e) => setSelectedResume(e.target.value)}
              className="form-select"
            >
              <option value="">이력서를 선택하세요</option>
              {resumes.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.title || `이력서 ${resume.id}`}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="form-actions">
          <button 
            onClick={() => navigate('/ai-interview')} 
            className="cancel-btn"
          >
            취소
          </button>
          <button 
            onClick={handleStartInterview}
            disabled={!selectedSelfIntro || !selectedResume || !interviewType || creating}
            className="start-btn"
          >
            {creating ? '면접 준비 중...' : 'AI 면접 시작'}
          </button>
        </div>
      </div>

      <div className="info-section">
        <h3>AI 면접 안내</h3>
        <ul>
          <li>면접 유형을 선택하고 기업 또는 직무를 선택해주세요.</li>
          <li>AI가 선택하신 정보를 바탕으로 맞춤형 면접 질문을 생성합니다.</li>
          <li>음성으로 답변하시면 AI가 실시간으로 분석하고 피드백을 제공합니다.</li>
          <li>면접이 완료되면 종합적인 평가 리포트를 받으실 수 있습니다.</li>
        </ul>
        </div>
        </div>
      </div>
    </Layout>
  );
};

export default AIInterviewSelect;
