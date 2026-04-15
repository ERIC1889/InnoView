import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { aiInterviewAPI } from '../services/api';
import Layout from '../components/Layout';
import WebcamViewer from '../components/WebcamViewer';
import IntegratedAnalysisDisplay from '../components/IntegratedAnalysisDisplay';
import { getJobNameById } from '../utils/jobConstants';
import { calculateQuestionBehaviorStats, generateInterviewBehaviorSummary, validateAndImproveAnalysis, analyzeVideoFrame } from '../utils/webcamAnalysis';
import '../styles/AIInterviewRoom.css';

const AIInterviewRoom = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [threadId, setThreadId] = useState(null);
  const [aiResponse, setAiResponse] = useState('');
  const [aiAudioUrl, setAiAudioUrl] = useState(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [interviewLog, setInterviewLog] = useState([]);
  const MAX_TOTAL_QUESTIONS = 15;
  const recordStartedAtRef = useRef(null);
  
  // 새로운 상태 추가
  const [interviewStage, setInterviewStage] = useState('self_introduction_request'); // 면접 단계
  const [questionCount, setQuestionCount] = useState(0); // 질문 카운트
  const [followUpCount, setFollowUpCount] = useState(0); // 꼬리질문 카운트
  const [hasSelfIntroduction, setHasSelfIntroduction] = useState(false); // 자기소개 완료 여부
  const [isInterviewEnded, setIsInterviewEnded] = useState(false); // 면접 종료 여부
  const [isGeneratingQuestion, setIsGeneratingQuestion] = useState(false); // GPT 요청 중복 방지
  
  // 웹캠 분석 관련 상태
  const [webcamAnalysisData, setWebcamAnalysisData] = useState([]); // 전체 분석 데이터
  const [questionBehaviorData, setQuestionBehaviorData] = useState({}); // 질문별 행동 분석 데이터
  const [isWebcamAnalysisEnabled, setIsWebcamAnalysisEnabled] = useState(true);
  const [currentEmotionData, setCurrentEmotionData] = useState(null);
  const [currentPostureData, setCurrentPostureData] = useState(null);
  
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const initializationRef = useRef(false);

  useEffect(() => {
    if (sessionId && !isInitialized && !initializationRef.current) {
      initializationRef.current = true;
      setIsInitialized(true);
      initializeSession();
      initializeSpeechRecognition();
    }
    
    return () => {
      initializationRef.current = false;
    };
  }, [sessionId]);

  const initializeSession = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // AI 인터뷰 세션 시작 (자기소개 요청부터)
      const response = await aiInterviewAPI.startSession({
        userId: localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')).id : null,
        companyId: localStorage.getItem('ai_selected_company_id') || null,
        jobId: localStorage.getItem('ai_selected_job_id') || null,
        jobCategory: localStorage.getItem('ai_selected_job_category') || null,
        interviewType: localStorage.getItem('ai_interview_type') || null,
        position: '개발자',
        includeInitialQuestion: true
      });
      
      if (response.success) {
        const newThreadId = response.thread_id;
        setThreadId(newThreadId);
        setSession({ id: sessionId, thread_id: newThreadId });
        
        // 작업 0: 자기소개 요청으로 시작
        await requestSelfIntroduction(newThreadId);
      } else {
        throw new Error(response.message || '세션을 초기화할 수 없습니다.');
      }
    } catch (err) {
      console.error('Error initializing session:', err);
      
      let errorMessage = '';
      if (err.response) {
        errorMessage = err.response.data?.message || err.response.data?.error || '서버 오류가 발생했습니다.';
      } else if (err.request) {
        errorMessage = '서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요.';
      } else {
        errorMessage = err.message || '세션을 초기화하는데 실패했습니다.';
      }
      
      // Assistant ID 관련 에러이거나 중요한 에러인 경우 이전 페이지로 이동
      if (errorMessage.includes('Assistant ID') || errorMessage.includes('면접 유형')) {
        alert(`❌ ${errorMessage}\n\n이전 페이지로 돌아갑니다.`);
        navigate('/ai-interview/select');
      } else {
        setError(`세션 초기화 실패: ${errorMessage}`);
      }
    } finally {
      setLoading(false);
    }
  };

  // 작업 0: 자기소개 요청
  const requestSelfIntroduction = async (threadId) => {
    try {
      const response = await aiInterviewAPI.generateQuestion({
        task_type: 'self_introduction_request',
        company_id: localStorage.getItem('ai_selected_company_id') || null,
        job_id: localStorage.getItem('ai_selected_job_id') || null,
        job_category: localStorage.getItem('ai_selected_job_category') || null,
        thread_id: threadId
      });
      
      if (response.success) {
        setCurrentQuestion({
          question_text: response.data.question_text,
          question_type: response.data.question_type,
          question_number: 0
        });
        setAiResponse(response.data.question_text);
        setInterviewStage('self_introduction_request');
        setQuestionCount(0);
        
        // AI 음성 설정
        if (response.audioContent) {
          const audioBlob = new Blob(
            [Uint8Array.from(atob(response.audioContent), c => c.charCodeAt(0))],
            { type: 'audio/mp3' }
          );
          const audioUrl = URL.createObjectURL(audioBlob);
          setAiAudioUrl(audioUrl);
        }
      } else {
        throw new Error(response.error || '자기소개 요청에 실패했습니다.');
      }
    } catch (err) {
      console.error('자기소개 요청 오류:', err);
      setError('자기소개 요청에 실패했습니다.');
    }
  };

  const initializeSpeechRecognition = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'ko-KR';

      recognitionRef.current.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        setTranscription(finalTranscript + interimTranscript);
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setError('음성 인식에 오류가 발생했습니다.');
      };
    } else {
      setError('이 브라우저는 음성 인식을 지원하지 않습니다.');
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        handleAnswerSubmission(audioBlob);
      };

      mediaRecorderRef.current.start();
      recordStartedAtRef.current = Date.now();
      setIsRecording(true);
      setTranscription('');
      
      if (recognitionRef.current) {
        recognitionRef.current.start();
      }
    } catch (err) {
      setError('마이크 접근 권한이 필요합니다.');
      console.error('Error starting recording:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      
      
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    }
  };

  const handleAnswerSubmission = async (audioBlob) => {
    try {
      setIsProcessing(true);
      setError(null);

      // 답변 제출 시점에 비언어적 표현 데이터 수집
      console.log('🎯 답변 제출 시점 - 비언어적 표현 데이터 수집 시작');
      await collectAnswerCompletionAnalysis();

      // 음성 인식 (STT)
      const transcribeResponse = await aiInterviewAPI.transcribeAudio(audioBlob);
      
      if (!transcribeResponse.success) {
        throw new Error(transcribeResponse.error || '음성 인식에 실패했습니다.');
      }

      const userTranscription = transcribeResponse.transcription;
      setTranscription(userTranscription);

      // 간이 음성 지표 계산
      const startedAt = recordStartedAtRef.current || Date.now();
      const durationMs = Math.max(1, Date.now() - startedAt);
      const durationMin = durationMs / 60000;
      const words = (userTranscription || '').trim().split(/\s+/).filter(Boolean).length;
      const speedWpm = Math.max(1, Math.round(words / (durationMin || 1)));
      const fillerCount = (userTranscription.match(/\b(음|어|그|음...|어..|그..|uh|um)\b/g) || []).length;
      const senseVoice = {
        pronunciation_score: null,
        emotion: 'neutral',
        speed_wpm: speedWpm,
        filler_count: fillerCount,
        pitch_variation: null,
      };

      // 로그에 기록 (질문/답변/음성지표)
      if (currentQuestion?.question_text) {
        setInterviewLog(prev => ([
          ...prev,
          {
            question_text: currentQuestion.question_text,
            transcription: userTranscription,
            sense_voice_analysis: senseVoice,
          }
        ]));
      }

      // 면접 단계에 따른 처리
      if (interviewStage === 'self_introduction_request') {
        // 자기소개 완료 후 첫 번째 질문으로
        setHasSelfIntroduction(true);
        setInterviewStage('initial_question');
        setQuestionCount(1);
        await generateNextQuestion(userTranscription, 'initial_question');
      } else {
        // 일반적인 답변 처리
        await generateNextQuestion(userTranscription, 'next_question');
      }
      

    } catch (err) {
      console.error('=== 답변 처리 오류 ===');
      console.error('오류 타입:', err.constructor.name);
      console.error('오류 메시지:', err.message);
      console.error('오류 스택:', err.stack);
      
      if (err.response) {
        console.error('응답 상태:', err.response.status);
        console.error('응답 데이터:', err.response.data);
        const errorMessage = err.response.data?.error || err.response.data?.message || '서버 오류가 발생했습니다.';
        setError(`답변 처리 실패: ${errorMessage}`);
      } else if (err.request) {
        console.error('요청 오류:', err.request);
        setError('서버에 연결할 수 없습니다. 네트워크 연결을 확인해주세요.');
      } else {
        setError(`답변을 처리하는데 실패했습니다: ${err.message}`);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // 다음 질문 생성
  const generateNextQuestion = async (transcription, taskType) => {
    // 중복 요청 방지
    if (isGeneratingQuestion) {
      console.log('⚠️ GPT 요청 중복 방지 - 이미 생성 중');
      return;
    }
    
    try {
      setIsGeneratingQuestion(true);
      console.log('🎯 GPT 요청 시작:', {
        taskType,
        transcription: transcription?.substring(0, 50) + '...',
        questionCount,
        followUpCount,
        threadId
      });

      
      const response = await aiInterviewAPI.generateQuestion({
        task_type: taskType,
        company_id: localStorage.getItem('ai_selected_company_id') || null,
        job_id: localStorage.getItem('ai_selected_job_id') || null,
        job_category: localStorage.getItem('ai_selected_job_category') || null,
        question_text: currentQuestion?.question_text || '',
        transcription: transcription,
        thread_id: threadId,
        current_question_count: questionCount,
        follow_up_count: followUpCount
      });
      
      if (response.success) {
        console.log('✅ GPT 응답 받음:', {
          isEnd: response.data.is_end,
          hasQuestion: !!response.data.question_text,
          hasAudio: !!response.data.audio_filename
        });
        
        // 면접 종료 확인
        if (response.data.is_end) {
          setIsInterviewEnded(true);
          // 마지막 문제 표기를 15로 고정
          setQuestionCount(MAX_TOTAL_QUESTIONS);
          setCurrentQuestion({
            question_text: response.data.question_text,
            question_type: response.data.question_type,
            question_number: MAX_TOTAL_QUESTIONS
          });
          setAiResponse(response.data.question_text);
          setInterviewStage('final');
          
          // 3초 후 면접 종료
          setTimeout(() => {
            handleEndInterview();
          }, 2000);
          return;
        }
        
        // 꼬리질문 횟수 업데이트
        if (response.data.is_follow_up) {
          setFollowUpCount((c) => c + 1);
        } else {
          setFollowUpCount(0);
        }

        // 다음 질문으로 업데이트
        const nextQuestionCount = questionCount + 1;
        setQuestionCount(nextQuestionCount);
        setCurrentQuestion({
          question_text: response.data.question_text,
          question_type: response.data.question_type,
          question_number: nextQuestionCount
        });
        setAiResponse(response.data.question_text);
        
        // AI 음성 설정
        if (response.audioContent) {
          const audioBlob = new Blob(
            [Uint8Array.from(atob(response.audioContent), c => c.charCodeAt(0))],
            { type: 'audio/mp3' }
          );
          const audioUrl = URL.createObjectURL(audioBlob);
          setAiAudioUrl(audioUrl);
        }
        
        // 면접 단계 업데이트
        if (response.data.is_follow_up) {
          setInterviewStage('follow_up_question');
        } else if (taskType === 'initial_question') {
          setInterviewStage('next_question');
        } else {
          setInterviewStage('next_question');
        }
      } else {
        throw new Error(response.error || '다음 질문 생성에 실패했습니다.');
      }
    } catch (err) {
      console.error('다음 질문 생성 오류:', err);
      
      let errorMessage = '';
      if (err.response) {
        errorMessage = err.response.data?.message || err.response.data?.error || '서버 오류가 발생했습니다.';
      } else if (err.request) {
        errorMessage = '서버에 연결할 수 없습니다.';
      } else {
        errorMessage = err.message || '다음 질문을 생성하는데 실패했습니다.';
      }
      
      // Assistant ID 관련 에러인 경우 이전 페이지로 이동
      if (errorMessage.includes('Assistant ID') || errorMessage.includes('면접 유형')) {
        alert(`❌ ${errorMessage}\n\n이전 페이지로 돌아갑니다.`);
        navigate('/ai-interview/select');
      } else {
        setError(`질문 생성 실패: ${errorMessage}`);
      }
    } finally {
      setIsGeneratingQuestion(false);
      console.log('🏁 GPT 요청 완료');
    }
  };

  const handleEndInterview = async () => {
    if (window.confirm('면접을 종료하시겠습니까?')) {
      try {
        await aiInterviewAPI.endSession(threadId);
        // 면접 종료 후 피드백 페이지로 이동
        // 선택한 기업 정보 및 직무 정보 가져오기
        const companyName = localStorage.getItem('ai_selected_company_name');
        const jobId = localStorage.getItem('ai_selected_job_id');
        const jobName = getJobNameById(jobId);
        
        // 선택한 기업 정보 정리
        localStorage.removeItem('ai_selected_company_id');
        localStorage.removeItem('ai_selected_company_name');
        localStorage.removeItem('ai_selected_job_id');
        localStorage.removeItem('ai_selected_job_category');
        
        const userStr = localStorage.getItem('user');
        const user = userStr ? JSON.parse(userStr) : null;
        const user_info = { name: user?.nickname || user?.name || '사용자' };
        
        // 행동 분석 통계 생성
        const behaviorStats = calculateQuestionBehaviorStats(questionBehaviorData);
        const behaviorSummary = generateInterviewBehaviorSummary(questionBehaviorData, webcamAnalysisData);
        
        console.log('📊 면접 종료 - 최종 분석 통계:', {
          totalAnalyses: webcamAnalysisData.length,
          totalQuestions: Object.keys(questionBehaviorData).length,
          behaviorSummary,
          questionBehaviorDataKeys: Object.keys(questionBehaviorData),
          webcamAnalysisDataLength: webcamAnalysisData.length,
          behaviorStatsKeys: Object.keys(behaviorStats)
        });
        
        navigate('/ai-interview/final-report', {
          state: {
            user_info,
            interview_data_log: interviewLog,
            behavior_analysis_by_question: questionBehaviorData,
            total_behavior_analysis: webcamAnalysisData,
            behavior_stats: behaviorStats,
            behavior_summary: behaviorSummary,
            company_name: companyName,
            job_name: jobName
          }
        });
      } catch (err) {
        setError('면접을 종료하는데 실패했습니다.');
        console.error('Error ending session:', err);
      }
    }
  };

  const handlePauseInterview = () => {
    navigate('/ai-interview');
  };

  // 답변 완료 시점의 비언어적 표현 데이터 수집
  const collectAnswerCompletionAnalysis = async () => {
    try {
      if (!isWebcamAnalysisEnabled) {
        console.log('⚠️ 웹캠 분석이 비활성화되어 있음');
        return;
      }

      // 현재 웹캠 상태 확인
      const video = document.querySelector('.webcam-video');
      const canvas = document.querySelector('.webcam-canvas');
      
      if (!video || !canvas || video.videoWidth === 0 || video.videoHeight === 0) {
        console.warn('⚠️ 웹캠이 준비되지 않음');
        return;
      }

      console.log('📊 답변 완료 시점 분석 시작:', {
        currentQuestion: currentQuestion?.question_number || 0,
        questionText: currentQuestion?.question_text?.substring(0, 50) + '...' || '질문 없음',
        timestamp: new Date().toISOString()
      });

      // 비디오 프레임 분석 수행
      const analysisData = await analyzeVideoFrame(video, canvas);
      
      if (analysisData) {
        console.log('✅ 답변 완료 시점 분석 성공:', {
          faceDetected: analysisData.faceDetected,
          emotions: analysisData.emotions,
          eyeContact: analysisData.eyeContact,
          posture: analysisData.posture?.overall,
          confidence: analysisData.confidence?.overall
        });

        // 답변 완료 시점 분석 데이터에 특별한 플래그 추가
        const answerCompletionData = {
          ...analysisData,
          isAnswerCompletion: true,
          completionTimestamp: new Date().toISOString(),
          questionNumber: currentQuestion?.question_number || 0,
          questionText: currentQuestion?.question_text || ''
        };

        // 분석 데이터를 질문별 행동 분석에 추가
        handleWebcamAnalysis(answerCompletionData);
      } else {
        console.warn('⚠️ 답변 완료 시점 분석 실패');
      }
    } catch (error) {
      console.error('❌ 답변 완료 시점 분석 오류:', error);
    }
  };

  // 웹캠 분석 데이터 처리 - 질문별로 분리 저장
  const handleWebcamAnalysis = async (analysisData) => {
    const isAnswerCompletion = analysisData.isAnswerCompletion;
    const logPrefix = isAnswerCompletion ? '🎯 답변 완료 시점' : '📊 주기적';
    
    console.log(`${logPrefix} 웹캠 분석 데이터 수신:`, {
      timestamp: new Date().toISOString(),
      currentQuestion: currentQuestion?.question_number || 0,
      questionText: currentQuestion?.question_text?.substring(0, 50) + '...' || '질문 없음',
      faceDetected: analysisData.faceDetected,
      emotions: analysisData.emotions,
      eyeContact: analysisData.eyeContact,
      posture: analysisData.posture,
      confidence: analysisData.confidence,
      analysisType: analysisData.analysisType,
      isAnswerCompletion: isAnswerCompletion,
      completionTimestamp: analysisData.completionTimestamp
    });
    
    // 분석 데이터 검증 및 품질 개선
    const validatedAnalysisData = validateAndImproveAnalysis(analysisData);
    if (!validatedAnalysisData) {
      console.warn('⚠️ 분석 데이터 검증 실패, 건너뜀');
      return;
    }
    
    // 현재 질문 번호 가져오기
    const currentQuestionNumber = currentQuestion?.question_number || 0;
    
    // 핵심 데이터만 추출하여 압축 (검증된 데이터 사용)
    const compressedAnalysisData = {
      timestamp: new Date().toISOString(),
      questionNumber: currentQuestionNumber,
      questionText: currentQuestion?.question_text || '',
      // 답변 완료 시점 여부
      isAnswerCompletion: isAnswerCompletion || false,
      completionTimestamp: analysisData.completionTimestamp || null,
      // 감정 분석 (핵심만)
      emotions: validatedAnalysisData.emotions ? {
        dominant: Object.entries(validatedAnalysisData.emotions)
          .reduce((a, b) => validatedAnalysisData.emotions[a[0]] > validatedAnalysisData.emotions[b[0]] ? a : b)[0],
        confidence: Math.max(...Object.values(validatedAnalysisData.emotions))
      } : null,
      // 눈맞춤
      eyeContact: validatedAnalysisData.eyeContact,
      // 미소
      smile: validatedAnalysisData.smile ? {
        intensity: validatedAnalysisData.smile.intensity,
        confidence: validatedAnalysisData.smile.confidence
      } : null,
      // 자세 (핵심만)
      posture: validatedAnalysisData.posture ? {
        overall: validatedAnalysisData.posture.overall?.level || 'unknown',
        shoulders: validatedAnalysisData.posture.shoulders?.level || 'unknown',
        head: validatedAnalysisData.posture.head?.level || 'unknown'
      } : null,
      // 제스처 (핵심만)
      gestures: validatedAnalysisData.gestures ? {
        count: validatedAnalysisData.gestures.count || 0,
        dominant: validatedAnalysisData.gestures.dominant || 'none'
      } : null,
      // 움직임 (핵심만)
      movement: validatedAnalysisData.movement ? {
        isMoving: validatedAnalysisData.movement.isMoving,
        intensity: validatedAnalysisData.movement.intensity
      } : null,
      // 신뢰도 (검증된 신뢰도 사용)
      confidence: validatedAnalysisData.confidence?.overall || 0,
      // 얼굴 감지
      faceDetected: validatedAnalysisData.faceDetected,
      // 분석 품질 정보
      analysisQuality: {
        faceDetection: validatedAnalysisData.confidence?.faceDetection || 0,
        eyeContact: validatedAnalysisData.confidence?.eyeContact || 0,
        posture: validatedAnalysisData.confidence?.posture || 0,
        emotions: validatedAnalysisData.confidence?.emotions || 0
      }
    };
    
    // 전체 분석 데이터 배열에 추가 (압축된 데이터)
    setWebcamAnalysisData(prev => {
      const newData = [...prev, compressedAnalysisData];
      console.log('📊 전체 분석 데이터 업데이트:', {
        totalCount: newData.length,
        latestData: compressedAnalysisData
      });
      return newData;
    });
    
    // 질문별 행동 분석 데이터 저장 (압축된 데이터)
    setQuestionBehaviorData(prev => {
      const questionKey = `question_${currentQuestionNumber}`;
      const questionData = prev[questionKey] || {
        questionNumber: currentQuestionNumber,
        questionText: currentQuestion?.question_text || '',
        analyses: [],
        startTime: new Date().toISOString(),
        analysisCount: 0
      };
      
      const updatedQuestionData = {
        ...questionData,
        analyses: [...questionData.analyses, compressedAnalysisData],
        analysisCount: questionData.analysisCount + 1,
        lastAnalysisTime: new Date().toISOString()
      };
      
      console.log(`📈 질문 ${currentQuestionNumber} 분석 데이터 업데이트:`, {
        questionKey,
        analysisCount: updatedQuestionData.analysisCount,
        totalAnalyses: updatedQuestionData.analyses.length,
        lastAnalysis: updatedQuestionData.lastAnalysisTime,
        latestAnalysis: compressedAnalysisData
      });
      
      return {
        ...prev,
        [questionKey]: updatedQuestionData
      };
    });
    
    // 현재 감정 데이터 업데이트 (검증된 데이터 사용)
    setCurrentEmotionData({
      emotions: validatedAnalysisData.emotions,
      smile: validatedAnalysisData.smile,
      eyeContact: validatedAnalysisData.eyeContact,
      posture: validatedAnalysisData.posture,
      faceAngle: validatedAnalysisData.faceAngle,
      confidence: validatedAnalysisData.confidence
    });

    // 현재 자세 데이터 업데이트 (검증된 데이터 사용)
    setCurrentPostureData({
      posture: validatedAnalysisData.posture,
      gestures: validatedAnalysisData.gestures,
      movement: validatedAnalysisData.movement,
      confidence: validatedAnalysisData.confidence,
      keypoints: validatedAnalysisData.keypoints,
      boundingBox: validatedAnalysisData.boundingBox
    });

    // 행동 분석 데이터는 프론트엔드에서만 관리 (압축된 데이터)
    
    // 실시간 피드백 (개선된 버전 - 검증된 데이터 사용)
    const feedbackMessages = [];
    
    if (validatedAnalysisData.emotions) {
      const dominantEmotion = Object.entries(validatedAnalysisData.emotions)
        .reduce((a, b) => validatedAnalysisData.emotions[a[0]] > validatedAnalysisData.emotions[b[0]] ? a : b)[0];
      
      feedbackMessages.push(`주요 감정: ${dominantEmotion[0]} (${(dominantEmotion[1] * 100).toFixed(1)}%)`);
    }
    
    if (validatedAnalysisData.eyeContact < 30) {
      feedbackMessages.push('시선 접촉 개선 필요');
    } else if (validatedAnalysisData.eyeContact > 70) {
    }
    
    if (validatedAnalysisData.posture?.overall?.level === 'poor') {
      feedbackMessages.push('자세 개선 필요');
    } else if (validatedAnalysisData.posture?.overall?.level === 'good') {
    }
    
    if (validatedAnalysisData.gestures?.count > 0) {
      feedbackMessages.push(`제스처: ${validatedAnalysisData.gestures.dominant}`);
    }
    
    if (validatedAnalysisData.movement?.isMoving) {
      feedbackMessages.push(`움직임 강도: ${validatedAnalysisData.movement.intensity.toFixed(1)}`);
    }
    
    // 분석 품질 피드백
    if (validatedAnalysisData.confidence?.overall < 50) {
      feedbackMessages.push('분석 품질 개선 필요');
    } else if (validatedAnalysisData.confidence?.overall > 80) {
    }
    
  };

  if (loading) {
    return (
      <Layout>
        <div className="container">
          <div className="ai-interview-room-container">
            <div className="loading">면접실을 준비 중입니다...</div>
          </div>
        </div>
      </Layout>
    );
  }

  if (error && !session) {
    return (
      <Layout>
        <div className="container">
          <div className="ai-interview-room-container">
            <div className="error">{error}</div>
            <button onClick={() => navigate('/ai-interview')} className="back-btn">
              목록으로 돌아가기
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  // 면접 정보 가져오기
  const companyName = localStorage.getItem('ai_selected_company_name');
  const jobId = localStorage.getItem('ai_selected_job_id');
  const jobName = getJobNameById(jobId);
  const interviewType = localStorage.getItem('ai_interview_type');

  return (
    <Layout>
      <div className="container ai-interview-room-container">
      <div className="interview-header">
        <div className="company-info">
          <h2>
            {interviewType === 'company' && companyName 
              ? companyName 
              : interviewType === 'job' && jobName
              ? jobName
              : companyName || jobName || '일반 면접'}
          </h2>
          <p>
            {interviewType === 'company' && jobName 
              ? `${jobName} · AI 면접 진행 중`
              : interviewType === 'job'
              ? 'AI 면접 진행 중'
              : 'AI 면접 진행 중'}
          </p>
        </div>
        
        <div className="session-info">
          <span className="question-counter">
            {questionCount} / {MAX_TOTAL_QUESTIONS}
          </span>
          <span className="interview-stage">
            {interviewStage === 'self_introduction_request' ? '자기소개 요청' :
             interviewStage === 'initial_question' ? '초기 질문' :
             interviewStage === 'next_question' ? '다음 질문' :
             interviewStage === 'follow_up_question' ? '심화 질문' :
             interviewStage === 'final' ? '마무리' : '진행중'}
          </span>
        </div>

        <div className="interview-controls">
          <button onClick={handlePauseInterview} className="pause-btn">
            일시정지
          </button>
          <button onClick={handleEndInterview} className="end-btn">
            면접 종료
          </button>
        </div>
      </div>

      <div className="interview-content">
        <div className="interview-main">
          <div className="question-answer-section">
            {currentQuestion ? (
              <div className="question-section">
                <div className="question-card">
                  <div className="question-header">
                    <span className="question-type">{currentQuestion.question_type}</span>
                    <span className="question-number">
                      {interviewStage === 'self_introduction_request' ? '자기소개 요청' : `질문 ${currentQuestion.question_number}`}
                    </span>
                  </div>
                  <h3 className="question-text">{currentQuestion.question_text}</h3>
                </div>
                
                {aiAudioUrl && (
                  <div className="ai-audio-controls">
                    <button 
                      onClick={() => {
                        const audio = new Audio(aiAudioUrl);
                        audio.play();
                      }}
                      className="play-ai-audio-btn"
                    >
                      🔊 AI 음성 다시 듣기
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="no-question">
                <p>질문을 불러오는 중입니다...</p>
              </div>
            )}

            <div className="answer-section">
              <div className="transcription-area">
                <h4>답변 내용</h4>
                <div className="transcription-text">
                  {transcription || '음성으로 답변해주세요...'}
                </div>
              </div>

              <div className="recording-controls">
                {!isRecording && !isProcessing ? (
                  <button onClick={startRecording} className="record-btn">
                    🎤 답변 시작
                  </button>
                ) : isRecording ? (
                  <button onClick={stopRecording} className="stop-btn">
                    ⏹️ 답변 완료
                  </button>
                ) : (
                  <div className="processing">
                    <div className="spinner"></div>
                    <p>답변을 분석하고 있습니다...</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="webcam-section">
            <div className="webcam-header">
              <h4>면접 분석</h4>
              <div className="webcam-controls">
                <label className="webcam-toggle">
                  <input
                    type="checkbox"
                    checked={isWebcamAnalysisEnabled}
                    onChange={(e) => setIsWebcamAnalysisEnabled(e.target.checked)}
                  />
                  <span>분석 활성화</span>
                </label>
              </div>
            </div>
            <WebcamViewer
              onAnalysisData={handleWebcamAnalysis}
              isAnalysisEnabled={isWebcamAnalysisEnabled}
              showControls={false}
              className="interview-webcam"
            />
            
            {/* 통합 분석 결과 표시 */}
            {(currentEmotionData || currentPostureData) && (
              <div className="integrated-analysis-section">
                <IntegratedAnalysisDisplay
                  emotions={currentEmotionData?.emotions}
                  smile={currentEmotionData?.smile}
                  eyeContact={currentEmotionData?.eyeContact}
                  posture={currentPostureData?.posture}
                  gestures={currentPostureData?.gestures}
                  movement={currentPostureData?.movement}
                  confidence={currentEmotionData?.confidence || currentPostureData?.confidence}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={() => setError(null)} className="close-error">
            ✕
          </button>
        </div>
      )}

      <div className="interview-tips">
        <h4>면접 팁</h4>
        <ul>
          <li>명확하고 자신감 있게 답변해주세요.</li>
          <li>구체적인 경험과 예시를 들어 설명하세요.</li>
          <li>답변 후 "답변 완료" 버튼을 눌러주세요.</li>
          <li>면접 중 언제든지 일시정지할 수 있습니다.</li>
          {interviewStage === 'self_introduction_request' && (
            <li>먼저 간단한 자기소개를 해주세요.</li>
          )}
        </ul>
      </div>
      </div>
    </Layout>
  );
};

export default AIInterviewRoom;
