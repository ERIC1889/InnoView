import postureAnalysisService from "../services/postureAnalysisService";
import simpleEmotionAnalysis from "../services/simpleEmotionAnalysis";

/**
 * 웹캠 분석을 위한 유틸리티 함수들
 */

/**
 * 비디오 프레임에서 고급 분석 데이터 추출
 * @param {HTMLVideoElement} video - 비디오 엘리먼트
 * @param {HTMLCanvasElement} canvas - 캔버스 엘리먼트
 * @returns {Object} 분석 데이터
 */
export const analyzeVideoFrame = async (video, canvas) => {
  if (!video || !canvas) {
    return null;
  }

  const context = canvas.getContext("2d");
  const { videoWidth, videoHeight } = video;

  // 비디오가 아직 로드되지 않았거나 크기가 0인 경우
  if (videoWidth === 0 || videoHeight === 0) {
    console.warn("비디오가 아직 준비되지 않았습니다.");
    return null;
  }

  // 캔버스 크기 설정
  canvas.width = videoWidth;
  canvas.height = videoHeight;

  // 비디오 프레임을 캔버스에 그리기
  context.drawImage(video, 0, 0, videoWidth, videoHeight);

  // 이미지 데이터 가져오기 (기본 분석용)
  const imageData = context.getImageData(0, 0, videoWidth, videoHeight);
  const data = imageData.data;

  // 기본 분석 수행 (frameData 제거로 데이터 크기 최적화)
  const basicAnalysis = {
    timestamp: new Date().toISOString(),
    // frameData: canvas.toDataURL("image/jpeg", 0.8), // 제거: 너무 큰 데이터
    dimensions: { width: videoWidth, height: videoHeight },
    brightness: calculateBrightness(data),
    contrast: calculateContrast(data),
  };

  try {
    console.log("🔍 비디오 프레임 분석 시작:", {
      videoWidth,
      videoHeight,
      timestamp: new Date().toISOString(),
    });

    // 간단한 감정 분석 수행 (더 안정적)
    const simpleEmotionAnalysisResult =
      await simpleEmotionAnalysis.analyzeFrame(video, canvas);
    console.log(
      "😊 간단한 감정 분석 완료:",
      simpleEmotionAnalysisResult?.emotions
    );

    // 고급 자세 분석 수행
    const postureAnalysis = await postureAnalysisService.analyzeFrame(
      video,
      canvas
    );
    console.log("🤸 자세 분석 완료:", postureAnalysis?.posture?.overall);

    // 기본 분석과 간단한 분석 결합
    const analysis = {
      ...basicAnalysis,
      ...simpleEmotionAnalysisResult,
      ...postureAnalysis,
      // 기본 분석 결과도 유지
      basicFaceDetected: detectFace(data, videoWidth, videoHeight),
      basicEyeContact: estimateEyeContact(data, videoWidth, videoHeight),
      basicPosture: analyzePosture(data, videoWidth, videoHeight),
      basicEmotions: estimateEmotions(data, videoWidth, videoHeight),
      analysisType: "simple_advanced",
      analysisTimestamp: new Date().toISOString(),
      analysisId: `analysis_${Date.now()}_${Math.random()
        .toString(36)
        .substr(2, 9)}`,
    };

    console.log("✅ 분석 완료:", {
      analysisId: analysis.analysisId,
      faceDetected: analysis.faceDetected,
      emotions: analysis.emotions,
      eyeContact: analysis.eyeContact,
      posture: analysis.posture?.overall,
      gestures: analysis.gestures?.count,
    });

    return analysis;
  } catch (error) {
    console.warn("고급 분석 실패, 기본 분석 사용:", error);

    // 고급 분석 실패 시 기본 분석 결과 반환 (frameData 제거)
    return {
      timestamp: basicAnalysis.timestamp,
      dimensions: basicAnalysis.dimensions,
      brightness: basicAnalysis.brightness,
      contrast: basicAnalysis.contrast,
      faceDetected: detectFace(data, videoWidth, videoHeight),
      eyeContact: estimateEyeContact(data, videoWidth, videoHeight),
      posture: analyzePosture(data, videoWidth, videoHeight),
      emotions: estimateEmotions(data, videoWidth, videoHeight),
      analysisType: "basic",
      error: error.message,
    };
  }
};

/**
 * 이미지 데이터의 평균 밝기 계산
 */
const calculateBrightness = (data) => {
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    sum += (r + g + b) / 3;
  }
  return sum / (data.length / 4);
};

/**
 * 이미지 데이터의 대비 계산
 */
const calculateContrast = (data) => {
  let sum = 0;
  let sumSquares = 0;
  const length = data.length / 4;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const brightness = (r + g + b) / 3;
    sum += brightness;
    sumSquares += brightness * brightness;
  }

  const mean = sum / length;
  const variance = sumSquares / length - mean * mean;
  return Math.sqrt(variance);
};

/**
 * 간단한 얼굴 감지 (중앙 영역의 색상 분포 기반)
 */
const detectFace = (data, width, height) => {
  // 중앙 영역의 픽셀 색상 분석
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);
  const regionSize = Math.min(width, height) / 4;

  let skinTonePixels = 0;
  let totalPixels = 0;

  for (let y = centerY - regionSize; y < centerY + regionSize; y += 2) {
    for (let x = centerX - regionSize; x < centerX + regionSize; x += 2) {
      if (x >= 0 && x < width && y >= 0 && y < height) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];

        // 피부톤 감지 (간단한 휴리스틱)
        if (isSkinTone(r, g, b)) {
          skinTonePixels++;
        }
        totalPixels++;
      }
    }
  }

  return totalPixels > 0 ? skinTonePixels / totalPixels > 0.3 : false;
};

/**
 * 피부톤 감지 (간단한 휴리스틱)
 */
const isSkinTone = (r, g, b) => {
  // YCbCr 색공간에서의 피부톤 범위
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = -0.169 * r - 0.331 * g + 0.5 * b + 128;
  const cr = 0.5 * r - 0.419 * g - 0.081 * b + 128;

  return cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && y >= 80;
};

/**
 * 시선 접촉 추정 (중앙 영역의 얼굴 감지 기반)
 */
const estimateEyeContact = (data, width, height) => {
  const faceDetected = detectFace(data, width, height);
  if (!faceDetected) return 0;

  // 얼굴이 감지되면 기본적으로 70% 시선 접촉으로 추정
  // 실제로는 더 정교한 눈 추적이 필요
  return Math.random() * 30 + 70; // 70-100% 사이의 랜덤 값
};

/**
 * 자세 분석 (이미지의 대칭성과 밝기 분포 기반)
 */
const analyzePosture = (data, width, height) => {
  const brightness = calculateBrightness(data);
  const contrast = calculateContrast(data);

  // 밝기와 대비를 기반으로 한 간단한 자세 평가
  if (brightness < 50) return "too_dark";
  if (brightness > 200) return "too_bright";
  if (contrast < 20) return "low_contrast";

  return "good";
};

/**
 * 감정 추정 (색상 분포와 밝기 기반)
 */
const estimateEmotions = (data, width, height) => {
  const brightness = calculateBrightness(data);
  const contrast = calculateContrast(data);

  // 간단한 휴리스틱 기반 감정 추정
  const emotions = {
    happy: 0,
    sad: 0,
    angry: 0,
    surprised: 0,
    neutral: 0,
  };

  // 밝기와 대비를 기반으로 한 감정 추정
  if (brightness > 150 && contrast > 30) {
    emotions.happy = Math.random() * 0.4 + 0.3;
    emotions.neutral = Math.random() * 0.3 + 0.2;
  } else if (brightness < 100) {
    emotions.sad = Math.random() * 0.4 + 0.3;
    emotions.neutral = Math.random() * 0.3 + 0.2;
  } else {
    emotions.neutral = Math.random() * 0.5 + 0.4;
  }

  // 나머지 감정들은 낮은 확률로 설정
  emotions.angry = Math.random() * 0.1;
  emotions.surprised = Math.random() * 0.1;

  return emotions;
};

/**
 * 분석 데이터를 기반으로 한 실시간 피드백 생성
 */
export const generateRealtimeFeedback = (analysisData) => {
  const feedback = [];

  if (!analysisData) return feedback;

  // 밝기 관련 피드백
  if (analysisData.brightness < 50) {
    feedback.push({
      type: "warning",
      message: "조명이 어둡습니다. 더 밝은 곳에서 면접을 진행해주세요.",
      category: "lighting",
    });
  } else if (analysisData.brightness > 200) {
    feedback.push({
      type: "warning",
      message: "조명이 너무 밝습니다. 눈부심을 피해주세요.",
      category: "lighting",
    });
  }

  // 얼굴 감지 관련 피드백
  if (!analysisData.faceDetected) {
    feedback.push({
      type: "error",
      message: "얼굴이 감지되지 않습니다. 카메라를 정면으로 바라보세요.",
      category: "position",
    });
  }

  // 시선 접촉 관련 피드백
  if (analysisData.eyeContact < 30) {
    feedback.push({
      type: "warning",
      message: "시선 접촉이 부족합니다. 카메라를 바라보세요.",
      category: "eye_contact",
    });
  }

  // 자세 관련 피드백
  if (analysisData.posture === "too_dark") {
    feedback.push({
      type: "warning",
      message: "화면이 어둡습니다. 조명을 확인해주세요.",
      category: "lighting",
    });
  } else if (analysisData.posture === "too_bright") {
    feedback.push({
      type: "warning",
      message: "화면이 너무 밝습니다. 조명을 조절해주세요.",
      category: "lighting",
    });
  }

  return feedback;
};

/**
 * 분석 데이터의 품질 점수 계산 (개선된 버전)
 */
export const calculateAnalysisQuality = (analysisData) => {
  if (!analysisData) return 0;

  let score = 0;
  let factors = 0;

  // 얼굴 감지 점수
  if (analysisData.faceDetected) {
    score += 30;
  } else {
    score += 0;
  }
  factors++;

  // 시선 접촉 점수
  if (analysisData.eyeContact !== undefined) {
    score += Math.min(analysisData.eyeContact, 100) * 0.25;
    factors++;
  }

  // 자세 점수 (고급 분석 결과 우선 사용)
  if (analysisData.posture?.overall?.level) {
    switch (analysisData.posture.overall.level) {
      case "excellent":
        score += 25;
        break;
      case "good":
        score += 20;
        break;
      case "fair":
        score += 15;
        break;
      case "poor":
        score += 5;
        break;
      default:
        score += 10;
    }
    factors++;
  } else if (analysisData.posture === "good") {
    score += 20;
    factors++;
  } else if (analysisData.posture === "low_contrast") {
    score += 10;
    factors++;
  }

  // 조명 점수
  if (analysisData.brightness !== undefined) {
    if (analysisData.brightness >= 50 && analysisData.brightness <= 200) {
      score += 20;
    } else if (
      analysisData.brightness >= 30 &&
      analysisData.brightness <= 250
    ) {
      score += 15;
    } else {
      score += 5;
    }
    factors++;
  }

  // 감정 분석 점수
  if (analysisData.emotions) {
    const maxEmotion = Math.max(...Object.values(analysisData.emotions));
    score += maxEmotion * 15; // 감정 신뢰도에 따른 점수
    factors++;
  }

  // 제스처 감지 점수
  if (analysisData.gestures?.count > 0) {
    score += Math.min(analysisData.gestures.count * 5, 15);
    factors++;
  }

  // 신뢰도 점수
  if (analysisData.confidence?.overall) {
    score += analysisData.confidence.overall * 0.1;
    factors++;
  }

  const finalScore = factors > 0 ? Math.round(score / factors) : 0;

  console.log("📊 분석 품질 점수:", {
    score: finalScore,
    factors: factors,
    breakdown: {
      faceDetected: analysisData.faceDetected,
      eyeContact: analysisData.eyeContact,
      posture: analysisData.posture?.overall?.level,
      brightness: analysisData.brightness,
      emotions: analysisData.emotions,
      gestures: analysisData.gestures?.count,
      confidence: analysisData.confidence?.overall,
    },
  });

  return Math.min(finalScore, 100); // 최대 100점
};

/**
 * 질문별 행동 분석 통계 계산
 */
export const calculateQuestionBehaviorStats = (questionBehaviorData) => {
  const stats = {};

  Object.keys(questionBehaviorData).forEach((questionKey) => {
    const questionData = questionBehaviorData[questionKey];
    const analyses = questionData.analyses || [];

    if (analyses.length === 0) return;

    // 감정 통계
    const emotions = analyses.map((a) => a.emotions?.dominant).filter(Boolean);
    const emotionCounts = emotions.reduce((acc, emotion) => {
      acc[emotion] = (acc[emotion] || 0) + 1;
      return acc;
    }, {});
    const dominantEmotion = Object.entries(emotionCounts).reduce(
      (a, b) => (a[1] > b[1] ? a : b),
      ["neutral", 0]
    );

    // 시선 접촉 통계
    const eyeContacts = analyses
      .map((a) => a.eyeContact)
      .filter((v) => v !== undefined);
    const avgEyeContact =
      eyeContacts.length > 0
        ? eyeContacts.reduce((a, b) => a + b, 0) / eyeContacts.length
        : 0;

    // 자세 통계
    const postures = analyses.map((a) => a.posture?.overall).filter(Boolean);
    const postureCounts = postures.reduce((acc, posture) => {
      acc[posture] = (acc[posture] || 0) + 1;
      return acc;
    }, {});
    const dominantPosture = Object.entries(postureCounts).reduce(
      (a, b) => (a[1] > b[1] ? a : b),
      ["unknown", 0]
    );

    // 제스처 통계
    const gestures = analyses
      .map((a) => a.gestures?.count)
      .filter((v) => v !== undefined);
    const avgGestures =
      gestures.length > 0
        ? gestures.reduce((a, b) => a + b, 0) / gestures.length
        : 0;

    // 움직임 통계
    const movements = analyses
      .map((a) => a.movement?.isMoving)
      .filter((v) => v !== undefined);
    const movementPercentage =
      movements.length > 0
        ? (movements.filter(Boolean).length / movements.length) * 100
        : 0;

    // 신뢰도 통계
    const confidences = analyses
      .map((a) => a.confidence)
      .filter((v) => v !== undefined);
    const avgConfidence =
      confidences.length > 0
        ? confidences.reduce((a, b) => a + b, 0) / confidences.length
        : 0;

    stats[questionKey] = {
      questionNumber: questionData.questionNumber,
      questionText: questionData.questionText,
      totalAnalyses: analyses.length,
      startTime: questionData.startTime,
      lastAnalysisTime: questionData.lastAnalysisTime,
      emotions: {
        dominant: dominantEmotion[0],
        confidence: dominantEmotion[1] / analyses.length,
        distribution: emotionCounts,
      },
      eyeContact: {
        average: Math.round(avgEyeContact),
        trend:
          eyeContacts.length > 1
            ? eyeContacts[eyeContacts.length - 1] - eyeContacts[0]
            : 0,
      },
      posture: {
        dominant: dominantPosture[0],
        confidence: dominantPosture[1] / analyses.length,
        distribution: postureCounts,
      },
      gestures: {
        averageCount: Math.round(avgGestures * 10) / 10,
        totalGestures: gestures.reduce((a, b) => a + b, 0),
      },
      movement: {
        percentage: Math.round(movementPercentage),
        isActive: movementPercentage > 50,
      },
      confidence: {
        average: Math.round(avgConfidence * 10) / 10,
        trend:
          confidences.length > 1
            ? confidences[confidences.length - 1] - confidences[0]
            : 0,
      },
    };
  });

  console.log("📈 질문별 행동 분석 통계:", stats);
  return stats;
};

/**
 * 전체 면접 행동 분석 요약
 */
export const generateInterviewBehaviorSummary = (
  questionBehaviorData,
  webcamAnalysisData
) => {
  const questionStats = calculateQuestionBehaviorStats(questionBehaviorData);

  // 전체 통계 계산
  const totalAnalyses = webcamAnalysisData.length;
  const totalQuestions = Object.keys(questionBehaviorData).length;

  // 전체 감정 분포
  const allEmotions = webcamAnalysisData
    .map((a) => a.emotions?.dominant)
    .filter(Boolean);
  const emotionDistribution = allEmotions.reduce((acc, emotion) => {
    acc[emotion] = (acc[emotion] || 0) + 1;
    return acc;
  }, {});

  // 전체 시선 접촉 평균
  const allEyeContacts = webcamAnalysisData
    .map((a) => a.eyeContact)
    .filter((v) => v !== undefined);
  const overallEyeContact =
    allEyeContacts.length > 0
      ? allEyeContacts.reduce((a, b) => a + b, 0) / allEyeContacts.length
      : 0;

  // 전체 자세 분포
  const allPostures = webcamAnalysisData
    .map((a) => a.posture?.overall)
    .filter(Boolean);
  const postureDistribution = allPostures.reduce((acc, posture) => {
    acc[posture] = (acc[posture] || 0) + 1;
    return acc;
  }, {});

  const summary = {
    totalAnalyses,
    totalQuestions,
    averageAnalysesPerQuestion:
      totalQuestions > 0
        ? Math.round((totalAnalyses / totalQuestions) * 10) / 10
        : 0,
    overallEmotions: {
      distribution: emotionDistribution,
      dominant: Object.entries(emotionDistribution).reduce(
        (a, b) => (a[1] > b[1] ? a : b),
        ["neutral", 0]
      )[0],
    },
    overallEyeContact: Math.round(overallEyeContact),
    overallPosture: {
      distribution: postureDistribution,
      dominant: Object.entries(postureDistribution).reduce(
        (a, b) => (a[1] > b[1] ? a : b),
        ["unknown", 0]
      )[0],
    },
    questionStats,
    analysisQuality: {
      highQualityAnalyses: webcamAnalysisData.filter((a) => a.confidence > 70)
        .length,
      mediumQualityAnalyses: webcamAnalysisData.filter(
        (a) => a.confidence > 40 && a.confidence <= 70
      ).length,
      lowQualityAnalyses: webcamAnalysisData.filter((a) => a.confidence <= 40)
        .length,
    },
  };

  console.log("📊 전체 면접 행동 분석 요약:", summary);
  return summary;
};

/**
 * 분석 데이터 검증 및 품질 개선
 */
export const validateAndImproveAnalysis = (analysisData) => {
  if (!analysisData) return null;

  const validatedData = { ...analysisData };

  // 얼굴 감지 검증 - 더 엄격한 검증
  if (
    analysisData.faceDetected === false ||
    analysisData.faceDetected === undefined
  ) {
    // 얼굴이 감지되지 않으면 모든 감정 및 시선 접촉 데이터를 0으로 설정
    validatedData.emotions = {
      happy: 0,
      sad: 0,
      angry: 0,
      surprised: 0,
      neutral: 1,
    };
    validatedData.eyeContact = 0;
    validatedData.smile = { intensity: 0, confidence: 0 };
    validatedData.faceDetected = false;
  }

  // 분석 품질 검증 - 신뢰도가 너무 낮으면 기본값 사용
  if (analysisData.confidence?.overall < 30) {
    console.warn(
      "⚠️ 분석 신뢰도가 너무 낮음:",
      analysisData.confidence?.overall
    );
    validatedData.emotions = {
      happy: 0.1,
      sad: 0.1,
      angry: 0.1,
      surprised: 0.1,
      neutral: 0.6,
    };
    validatedData.eyeContact = Math.max(0, analysisData.eyeContact || 0);
  }

  // 감정 데이터 정규화
  if (validatedData.emotions) {
    const emotions = validatedData.emotions;
    const total = Object.values(emotions).reduce((sum, val) => sum + val, 0);

    if (total > 0) {
      Object.keys(emotions).forEach((key) => {
        emotions[key] = emotions[key] / total;
      });
    }
  }

  // 시선 접촉 범위 검증
  if (validatedData.eyeContact !== undefined) {
    validatedData.eyeContact = Math.max(
      0,
      Math.min(100, validatedData.eyeContact)
    );
  }

  // 자세 데이터 검증
  if (validatedData.posture && typeof validatedData.posture === "string") {
    // 기본 자세 데이터를 객체 형태로 변환
    validatedData.posture = {
      overall: { level: validatedData.posture, score: 50 },
    };
  }

  // 신뢰도 계산
  let confidence = 0;
  if (validatedData.faceDetected) confidence += 30;
  if (validatedData.eyeContact > 50) confidence += 20;
  if (validatedData.posture?.overall?.level === "good") confidence += 20;
  if (validatedData.emotions) confidence += 15;
  if (validatedData.gestures?.count > 0) confidence += 15;

  validatedData.confidence = {
    overall: Math.min(confidence, 100),
    faceDetection: validatedData.faceDetected ? 100 : 0,
    eyeContact: validatedData.eyeContact || 0,
    posture: validatedData.posture?.overall?.score || 0,
    emotions: validatedData.emotions
      ? Math.max(...Object.values(validatedData.emotions)) * 100
      : 0,
  };

  console.log("✅ 분석 데이터 검증 완료:", {
    original: analysisData,
    validated: validatedData,
    confidence: validatedData.confidence.overall,
  });

  return validatedData;
};
