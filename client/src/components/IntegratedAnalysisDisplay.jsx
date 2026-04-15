import React, { useState } from 'react';
import './IntegratedAnalysisDisplay.css';

const IntegratedAnalysisDisplay = ({ 
  emotions, 
  smile, 
  eyeContact, 
  posture, 
  gestures, 
  movement, 
  confidence 
}) => {
  const [showDetails, setShowDetails] = useState(false);
  // 주요 감정 찾기
  const getDominantEmotion = () => {
    if (!emotions) return { emotion: 'neutral', score: 0 };
    const emotionEntries = Object.entries(emotions);
    const dominant = emotionEntries.reduce((max, current) => 
      current[1] > max[1] ? current : max
    );
    return { emotion: dominant[0], score: dominant[1] };
  };

  // 감정별 아이콘과 색상
  const getEmotionInfo = (emotion) => {
    const emotionMap = {
      happy: { icon: '😊', label: '기쁨', color: '#4CAF50', bgColor: '#E8F5E8' },
      sad: { icon: '😢', label: '슬픔', color: '#2196F3', bgColor: '#E3F2FD' },
      angry: { icon: '😠', label: '화남', color: '#F44336', bgColor: '#FFEBEE' },
      surprised: { icon: '😲', label: '놀람', color: '#FF9800', bgColor: '#FFF3E0' },
      neutral: { icon: '😐', label: '중립', color: '#9E9E9E', bgColor: '#F5F5F5' }
    };
    return emotionMap[emotion] || { icon: '❓', label: '알 수 없음', color: '#9E9E9E', bgColor: '#F5F5F5' };
  };

  // 자세 점수 계산
  const getPostureScore = () => {
    if (!posture) return 0;
    if (typeof posture === 'string') {
      switch (posture) {
        case 'good': return 85;
        case 'fair': return 65;
        case 'poor': return 35;
        default: return 50;
      }
    }
    if (posture.overall && posture.overall.score) {
      return Math.round(posture.overall.score);
    }
    return 50;
  };

  // 종합 점수 계산 (더 정교하게)
  const getOverallScore = () => {
    const emotionScore = getDominantEmotion().score * 100;
    const smileScore = smile ? smile.intensity * 100 : 50;
    const eyeContactScore = eyeContact || 50;
    const postureScore = getPostureScore();
    
    // 가중 평균 (감정 25%, 미소 20%, 시선 25%, 자세 30%)
    const weighted = (emotionScore * 0.25 + smileScore * 0.2 + eyeContactScore * 0.25 + postureScore * 0.3);
    return Math.min(100, Math.max(0, Math.round(weighted)));
  };

  // 움직임 점수 계산
  const getMovementScore = () => {
    if (!movement) return 50;
    if (movement.stability) return Math.round(movement.stability * 100);
    return 50;
  };

  // 제스처 점수 계산
  const getGestureScore = () => {
    if (!gestures || !gestures.detected) return 50;
    const gestureCount = gestures.detected.length;
    // 적절한 제스처 수 (1-3개)가 좋음
    if (gestureCount >= 1 && gestureCount <= 3) return 85;
    if (gestureCount === 0) return 40;
    return Math.max(30, 85 - (gestureCount - 3) * 10);
  };

  const dominantEmotion = getDominantEmotion();
  const emotionInfo = getEmotionInfo(dominantEmotion.emotion);
  const overallScore = getOverallScore();
  const postureScore = getPostureScore();

  // 점수에 따른 색상
  const getScoreColor = (score) => {
    if (score >= 80) return '#4CAF50';
    if (score >= 60) return '#FF9800';
    return '#F44336';
  };

  const movementScore = getMovementScore();
  const gestureScore = getGestureScore();

  return (
    <div className="integrated-analysis-display">
      {/* 헤더 */}
      <div className="analysis-header">
        <div className="header-left">
          <h3>🎯 실시간 분석</h3>
          <p className="analysis-subtitle">면접 성과를 실시간으로 분석합니다</p>
        </div>
        <div className="overall-score">
          <div className="score-circle" style={{ borderColor: getScoreColor(overallScore) }}>
            <span className="score-number">{overallScore}</span>
            <span className="score-label">점</span>
          </div>
          <div className="score-status">
            {overallScore >= 80 ? '우수' : overallScore >= 60 ? '보통' : '개선필요'}
          </div>
        </div>
      </div>

      {/* 메인 분석 카드들 */}
      <div className="analysis-cards">
        {/* 표정 분석 카드 */}
        <div className="analysis-card emotion-card" style={{ backgroundColor: emotionInfo.bgColor }}>
          <div className="card-header">
            <div className="card-icon" style={{ color: emotionInfo.color }}>
              {emotionInfo.icon}
            </div>
            <div className="card-title">표정</div>
          </div>
          <div className="card-content">
            <div className="main-value">{emotionInfo.label}</div>
            <div className="sub-value">{Math.round(dominantEmotion.score * 100)}%</div>
            {smile && (
              <div className="detail-item">
                <span className="detail-label">미소:</span>
                <span className="detail-value">{Math.round(smile.intensity * 100)}%</span>
              </div>
            )}
          </div>
        </div>

        {/* 시선 접촉 카드 */}
        <div className="analysis-card eye-contact-card">
          <div className="card-header">
            <div className="card-icon">👁️</div>
            <div className="card-title">시선</div>
          </div>
          <div className="card-content">
            <div className="main-value">{Math.round(eyeContact || 0)}%</div>
            <div className="sub-value">접촉도</div>
            <div className="progress-bar">
              <div 
                className="progress-fill eye-contact-fill"
                style={{ width: `${eyeContact || 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* 자세 분석 카드 */}
        <div className="analysis-card posture-card">
          <div className="card-header">
            <div className="card-icon">🧍</div>
            <div className="card-title">자세</div>
          </div>
          <div className="card-content">
            <div className="main-value">{postureScore}점</div>
            <div className="sub-value">
              {postureScore >= 80 ? '우수' : postureScore >= 60 ? '보통' : '개선필요'}
            </div>
            <div className="progress-bar">
              <div 
                className="progress-fill posture-fill"
                style={{ 
                  width: `${postureScore}%`,
                  backgroundColor: getScoreColor(postureScore)
                }}
              />
            </div>
          </div>
        </div>

        {/* 제스처 분석 카드 */}
        <div className="analysis-card gesture-card">
          <div className="card-header">
            <div className="card-icon">✋</div>
            <div className="card-title">제스처</div>
          </div>
          <div className="card-content">
            <div className="main-value">{gestureScore}점</div>
            <div className="sub-value">
              {gestures && gestures.detected ? `${gestures.detected.length}개 감지` : '분석 중...'}
            </div>
            <div className="progress-bar">
              <div 
                className="progress-fill gesture-fill"
                style={{ 
                  width: `${gestureScore}%`,
                  backgroundColor: getScoreColor(gestureScore)
                }}
              />
            </div>
            {gestures && gestures.detected && gestures.detected.length > 0 && (
              <div className="gesture-list">
                {gestures.detected.slice(0, 3).map((gesture, index) => (
                  <div key={index} className="gesture-item">
                    {gesture.type === 'hand_raise' && '✋'}
                    {gesture.type === 'hand_gesture' && '👋'}
                    {gesture.type === 'arms_crossed' && '🤝'}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 움직임 분석 카드 */}
        <div className="analysis-card movement-card">
          <div className="card-header">
            <div className="card-icon">🏃</div>
            <div className="card-title">움직임</div>
          </div>
          <div className="card-content">
            <div className="main-value">{movementScore}점</div>
            <div className="sub-value">안정성</div>
            <div className="progress-bar">
              <div 
                className="progress-fill movement-fill"
                style={{ 
                  width: `${movementScore}%`,
                  backgroundColor: getScoreColor(movementScore)
                }}
              />
            </div>
            {movement && (
              <div className="detail-item">
                <span className="detail-label">강도:</span>
                <span className="detail-value">
                  {movement.intensity ? Math.round(movement.intensity * 100) + '%' : '측정 중'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 상세 분석 토글 버튼 */}
      <div className="details-toggle-container">
        <button 
          className="details-toggle-btn"
          onClick={() => setShowDetails(!showDetails)}
        >
          <span className="toggle-icon">{showDetails ? '📊' : '📈'}</span>
          <span>{showDetails ? '상세 분석 숨기기' : '상세 분석 보기'}</span>
          <span className="toggle-arrow">{showDetails ? '▲' : '▼'}</span>
        </button>
      </div>

      {/* 상세 분석 내용 */}
      {showDetails && (
        <div className="details-content">
          {/* 감정 분포 */}
          {emotions && (
            <div className="detail-section">
              <h4>감정 분포</h4>
              <div className="emotion-bars">
                {Object.entries(emotions).map(([emotion, score]) => {
                  const info = getEmotionInfo(emotion);
                  return (
                    <div key={emotion} className="emotion-bar">
                      <div className="bar-label">
                        <span className="bar-icon">{info.icon}</span>
                        <span>{info.label}</span>
                      </div>
                      <div className="bar-container">
                        <div 
                          className="bar-fill"
                          style={{ 
                            width: `${score * 100}%`,
                            backgroundColor: info.color
                          }}
                        />
                        <span className="bar-score">{Math.round(score * 100)}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 자세 상세 정보 */}
          {posture && typeof posture === 'object' && (
            <div className="detail-section">
              <h4>자세 상세</h4>
              <div className="posture-details">
                {posture.shoulders && (
                  <div className="posture-item">
                    <span>어깨:</span>
                    <span className={`status ${posture.shoulders.alignment}`}>
                      {posture.shoulders.alignment === 'good' ? '정렬됨' : '기울어짐'}
                    </span>
                  </div>
                )}
                {posture.head && (
                  <div className="posture-item">
                    <span>머리:</span>
                    <span className={`status ${posture.head.position}`}>
                      {posture.head.position === 'good' ? '바른 자세' : '기울어짐'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 신뢰도 */}
          <div className="detail-section">
            <h4>분석 신뢰도</h4>
            <div className="confidence-meter">
              <div 
                className="confidence-bar"
                style={{ width: `${(confidence || 0.7) * 100}%` }}
              />
              <span className="confidence-text">
                {Math.round((confidence || 0.7) * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IntegratedAnalysisDisplay;
