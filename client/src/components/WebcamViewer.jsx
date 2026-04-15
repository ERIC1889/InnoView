import React, { useEffect, useState } from 'react';
import useWebcam from '../hooks/useWebcam';
import { analyzeVideoFrame, generateRealtimeFeedback, calculateAnalysisQuality } from '../utils/webcamAnalysis';
import './WebcamViewer.css';

const WebcamViewer = ({ 
  onAnalysisData, 
  isAnalysisEnabled = true,
  showControls = true,
  className = '' 
}) => {
  const {
    isWebcamActive,
    isWebcamSupported,
    webcamError,
    webcamPermission,
    videoRef,
    canvasRef,
    startWebcam,
    stopWebcam,
    captureFrame,
    getVideoInfo
  } = useWebcam();

  const [isInitializing, setIsInitializing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState('idle'); // 'idle', 'analyzing', 'error'
  const [lastAnalysisTime, setLastAnalysisTime] = useState(null);
  const [realtimeFeedback, setRealtimeFeedback] = useState([]);
  const [analysisQuality, setAnalysisQuality] = useState(0);

  // 웹캠 자동 시작
  useEffect(() => {
    if (isWebcamSupported && webcamPermission !== 'denied' && !isWebcamActive) {
      handleStartWebcam();
    }
  }, [isWebcamSupported, webcamPermission]);

  // 웹캠 시작 핸들러
  const handleStartWebcam = async () => {
    try {
      setIsInitializing(true);
      await startWebcam();
    } catch (error) {
      console.error('웹캠 시작 실패:', error);
    } finally {
      setIsInitializing(false);
    }
  };

  // 웹캠 중지 핸들러
  const handleStopWebcam = () => {
    stopWebcam();
  };

  // 권한 재요청
  const handleRequestPermission = () => {
    handleStartWebcam();
  };

  // 분석 시작
  const startAnalysis = async () => {
    if (!isWebcamActive || !videoRef.current || !canvasRef.current) return;
    
    // 비디오가 준비되지 않았으면 분석하지 않음
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
      console.warn('비디오가 아직 준비되지 않았습니다.');
      return;
    }
    
    setAnalysisStatus('analyzing');
    setLastAnalysisTime(new Date());
    
    try {
      // 실제 비디오 프레임 분석 (비동기)
      const analysisData = await analyzeVideoFrame(videoRef.current, canvasRef.current);
      
      if (analysisData) {
        // 품질 점수 계산
        const quality = calculateAnalysisQuality(analysisData);
        setAnalysisQuality(quality);
        
        // 실시간 피드백 생성
        const feedback = generateRealtimeFeedback(analysisData);
        setRealtimeFeedback(feedback);
        
        // 분석 데이터를 부모 컴포넌트로 전달
        if (onAnalysisData) {
          onAnalysisData(analysisData);
        }
      }
    } catch (error) {
      console.error('분석 중 오류 발생:', error);
      setAnalysisStatus('error');
      return;
    }
    
    setAnalysisStatus('idle');
  };

  // 주기적 분석 (30초마다)
  useEffect(() => {
    if (!isWebcamActive || !isAnalysisEnabled) return;

    console.log('📊 웹캠 분석 타이머 시작 - 30초마다 실행');
    
    const analysisInterval = setInterval(() => {
      console.log('⏰ 30초 주기 분석 시작');
      startAnalysis();
    }, 30000); // 30초마다 분석

    return () => {
      console.log('🛑 웹캠 분석 타이머 정리');
      clearInterval(analysisInterval);
    };
  }, [isWebcamActive, isAnalysisEnabled]);

  // 권한 거부 상태
  if (webcamPermission === 'denied') {
    return (
      <div className={`webcam-viewer webcam-denied ${className}`}>
        <div className="webcam-denied-content">
          <div className="webcam-icon">📷</div>
          <h3>웹캠 접근이 거부되었습니다</h3>
          <p>면접 분석을 위해 웹캠 접근 권한이 필요합니다.</p>
          <div className="webcam-instructions">
            <p><strong>권한 허용 방법:</strong></p>
            <ol>
              <li>브라우저 주소창 왼쪽의 자물쇠 아이콘을 클릭하세요</li>
              <li>"카메라" 권한을 "허용"으로 변경하세요</li>
              <li>페이지를 새로고침하세요</li>
            </ol>
          </div>
          <button 
            onClick={handleRequestPermission}
            className="webcam-retry-btn"
          >
            권한 재요청
          </button>
        </div>
      </div>
    );
  }

  // 웹캠 미지원
  if (!isWebcamSupported) {
    return (
      <div className={`webcam-viewer webcam-unsupported ${className}`}>
        <div className="webcam-unsupported-content">
          <div className="webcam-icon">❌</div>
          <h3>웹캠을 지원하지 않는 브라우저입니다</h3>
          <p>최신 브라우저(Chrome, Firefox, Safari, Edge)를 사용해주세요.</p>
        </div>
      </div>
    );
  }

  // 웹캠 오류
  if (webcamError) {
    return (
      <div className={`webcam-viewer webcam-error ${className}`}>
        <div className="webcam-error-content">
          <div className="webcam-icon">⚠️</div>
          <h3>웹캠 오류</h3>
          <p>{webcamError}</p>
          <button 
            onClick={handleStartWebcam}
            className="webcam-retry-btn"
            disabled={isInitializing}
          >
            {isInitializing ? '시작 중...' : '다시 시도'}
          </button>
        </div>
      </div>
    );
  }

  // 웹캠 비활성 상태
  if (!isWebcamActive) {
    return (
      <div className={`webcam-viewer webcam-inactive ${className}`}>
        <div className="webcam-inactive-content">
          <div className="webcam-icon">📷</div>
          <h3>웹캠이 비활성화되어 있습니다</h3>
          <p>면접 분석을 위해 웹캠을 활성화해주세요.</p>
          <button 
            onClick={handleStartWebcam}
            className="webcam-start-btn"
            disabled={isInitializing}
          >
            {isInitializing ? '시작 중...' : '웹캠 시작'}
          </button>
        </div>
      </div>
    );
  }

  // 웹캠 활성 상태
  return (
    <div className={`webcam-viewer webcam-active ${className}`}>
      <div className="webcam-container">
        <video
          ref={videoRef}
          className="webcam-video"
          autoPlay
          muted
          playsInline
        />
        <canvas
          ref={canvasRef}
          className="webcam-canvas"
          style={{ display: 'none' }}
        />
        
        {/* 분석 상태 표시 */}
        {isAnalysisEnabled && (
          <div className="webcam-analysis-overlay">
            <div className={`analysis-status ${analysisStatus}`}>
              {analysisStatus === 'analyzing' && '분석 중...'}
              {analysisStatus === 'idle' && '분석 준비'}
              {analysisStatus === 'error' && '분석 오류'}
            </div>
            {lastAnalysisTime && (
              <div className="last-analysis-time">
                마지막 분석: {lastAnalysisTime.toLocaleTimeString()}
              </div>
            )}
            {analysisQuality > 0 && (
              <div className="analysis-quality">
                품질: {analysisQuality}%
              </div>
            )}
          </div>
        )}

        {/* 실시간 피드백 표시 */}
        {realtimeFeedback.length > 0 && (
          <div className="realtime-feedback">
            {realtimeFeedback.map((feedback, index) => (
              <div key={index} className={`feedback-item ${feedback.type}`}>
                <span className="feedback-icon">
                  {feedback.type === 'error' && '❌'}
                  {feedback.type === 'warning' && '⚠️'}
                  {feedback.type === 'info' && 'ℹ️'}
                </span>
                <span className="feedback-message">{feedback.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 컨트롤 버튼 */}
      {showControls && (
        <div className="webcam-controls">
          <button
            onClick={handleStopWebcam}
            className="webcam-stop-btn"
          >
            웹캠 중지
          </button>
          {isAnalysisEnabled && (
            <button
              onClick={startAnalysis}
              className="webcam-analyze-btn"
              disabled={analysisStatus === 'analyzing'}
            >
              {analysisStatus === 'analyzing' ? '분석 중...' : '분석 시작'}
            </button>
          )}
        </div>
      )}

      {/* 비디오 정보 */}
      <div className="webcam-info">
        {getVideoInfo() && (
          <div className="video-info">
            해상도: {getVideoInfo().width} x {getVideoInfo().height}
          </div>
        )}
      </div>
    </div>
  );
};

export default WebcamViewer;
