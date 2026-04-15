/**
 * 간단한 표정 분석 서비스
 * TensorFlow.js 없이 기본적인 이미지 분석을 통한 감정 추정
 */
class SimpleEmotionAnalysis {
  constructor() {
    this.isInitialized = true;
  }

  /**
   * 비디오 프레임에서 간단한 감정 분석 수행
   * @param {HTMLVideoElement} video - 비디오 엘리먼트
   * @param {HTMLCanvasElement} canvas - 캔버스 엘리먼트
   * @returns {Object} 분석 결과
   */
  async analyzeFrame(video, canvas) {
    try {
      // 비디오 프레임을 캔버스에 그리기
      const context = canvas.getContext("2d");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      // 이미지 데이터 분석
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // 기본적인 이미지 특성 분석
      const brightness = this.calculateBrightness(data);
      const contrast = this.calculateContrast(data);
      const colorDistribution = this.analyzeColorDistribution(data);

      // 간단한 감정 추정 (이미지 특성 기반)
      const emotions = this.estimateEmotions(
        brightness,
        contrast,
        colorDistribution
      );

      // 미소 강도 추정 (밝기와 대비 기반)
      const smile = this.estimateSmile(brightness, contrast);

      // 시선 접촉 추정 (이미지 중앙 영역 분석)
      const eyeContact = this.estimateEyeContact(
        data,
        canvas.width,
        canvas.height
      );

      // 자세 추정 (이미지 전체 분석)
      const posture = this.estimatePosture(data, canvas.width, canvas.height);

      const analysisResult = {
        faceDetected: true,
        timestamp: new Date().toISOString(),
        emotions,
        smile,
        eyeContact,
        posture,
        confidence: 0.7, // 기본 신뢰도
        analysisType: "simple",
        brightness,
        contrast,
        colorDistribution,
        analysisId: `simple_${Date.now()}_${Math.random()
          .toString(36)
          .substr(2, 9)}`,
      };

      console.log("😊 간단한 감정 분석 결과:", {
        analysisId: analysisResult.analysisId,
        dominantEmotion: Object.entries(emotions).reduce((a, b) =>
          emotions[a[0]] > emotions[b[0]] ? a : b
        )[0],
        eyeContact: eyeContact,
        smileIntensity: smile.intensity,
        posture: posture,
        brightness: brightness,
        contrast: contrast,
      });

      return analysisResult;
    } catch (error) {
      console.error("간단한 감정 분석 중 오류:", error);
      return {
        faceDetected: false,
        timestamp: new Date().toISOString(),
        error: error.message,
        analysisType: "simple",
      };
    }
  }

  /**
   * 이미지 밝기 계산
   */
  calculateBrightness(data) {
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      sum += (r + g + b) / 3;
    }
    return sum / (data.length / 4);
  }

  /**
   * 이미지 대비 계산
   */
  calculateContrast(data) {
    let sum = 0;
    let sumSquares = 0;
    const pixelCount = data.length / 4;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const brightness = (r + g + b) / 3;
      sum += brightness;
      sumSquares += brightness * brightness;
    }

    const mean = sum / pixelCount;
    const variance = sumSquares / pixelCount - mean * mean;
    return Math.sqrt(variance);
  }

  /**
   * 색상 분포 분석
   */
  analyzeColorDistribution(data) {
    let warmColors = 0; // 따뜻한 색상 (빨강, 주황, 노랑)
    let coolColors = 0; // 차가운 색상 (파랑, 초록)
    let neutralColors = 0; // 중성 색상

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      if (r > g && r > b) {
        warmColors++;
      } else if (b > r && b > g) {
        coolColors++;
      } else {
        neutralColors++;
      }
    }

    const total = warmColors + coolColors + neutralColors;
    return {
      warm: warmColors / total,
      cool: coolColors / total,
      neutral: neutralColors / total,
    };
  }

  /**
   * 감정 추정 (이미지 특성 기반)
   */
  estimateEmotions(brightness, contrast, colorDistribution) {
    // 밝기 기반 감정 추정
    const brightnessEmotion = this.brightnessToEmotion(brightness);

    // 대비 기반 감정 추정
    const contrastEmotion = this.contrastToEmotion(contrast);

    // 색상 분포 기반 감정 추정
    const colorEmotion = this.colorToEmotion(colorDistribution);

    // 가중 평균으로 최종 감정 계산
    const emotions = {
      happy:
        (brightnessEmotion.happy + contrastEmotion.happy + colorEmotion.happy) /
        3,
      sad: (brightnessEmotion.sad + contrastEmotion.sad + colorEmotion.sad) / 3,
      angry:
        (brightnessEmotion.angry + contrastEmotion.angry + colorEmotion.angry) /
        3,
      surprised:
        (brightnessEmotion.surprised +
          contrastEmotion.surprised +
          colorEmotion.surprised) /
        3,
      neutral:
        (brightnessEmotion.neutral +
          contrastEmotion.neutral +
          colorEmotion.neutral) /
        3,
    };

    // 정규화 (합이 1이 되도록)
    const sum = Object.values(emotions).reduce((a, b) => a + b, 0);
    Object.keys(emotions).forEach((key) => {
      emotions[key] = emotions[key] / sum;
    });

    return emotions;
  }

  /**
   * 밝기를 감정으로 변환
   */
  brightnessToEmotion(brightness) {
    if (brightness > 180) {
      return { happy: 0.6, sad: 0.1, angry: 0.1, surprised: 0.1, neutral: 0.1 };
    } else if (brightness > 120) {
      return { happy: 0.4, sad: 0.2, angry: 0.1, surprised: 0.1, neutral: 0.2 };
    } else if (brightness > 80) {
      return { happy: 0.2, sad: 0.3, angry: 0.2, surprised: 0.1, neutral: 0.2 };
    } else {
      return { happy: 0.1, sad: 0.4, angry: 0.3, surprised: 0.1, neutral: 0.1 };
    }
  }

  /**
   * 대비를 감정으로 변환
   */
  contrastToEmotion(contrast) {
    if (contrast > 60) {
      return { happy: 0.3, sad: 0.2, angry: 0.3, surprised: 0.2, neutral: 0.0 };
    } else if (contrast > 30) {
      return { happy: 0.4, sad: 0.2, angry: 0.1, surprised: 0.2, neutral: 0.1 };
    } else {
      return { happy: 0.2, sad: 0.3, angry: 0.1, surprised: 0.1, neutral: 0.3 };
    }
  }

  /**
   * 색상을 감정으로 변환
   */
  colorToEmotion(colorDistribution) {
    const { warm, cool, neutral } = colorDistribution;

    return {
      happy: warm * 0.6 + neutral * 0.2,
      sad: cool * 0.5 + neutral * 0.3,
      angry: warm * 0.4 + cool * 0.1,
      surprised: neutral * 0.4 + warm * 0.3,
      neutral: neutral * 0.5 + warm * 0.2 + cool * 0.3,
    };
  }

  /**
   * 미소 강도 추정
   */
  estimateSmile(brightness, contrast) {
    // 밝고 대비가 좋으면 미소 가능성 높음
    const brightnessScore = Math.min(brightness / 200, 1);
    const contrastScore = Math.min(contrast / 80, 1);
    const intensity = (brightnessScore + contrastScore) / 2;

    return {
      intensity: Math.max(0, Math.min(1, intensity)),
      confidence: 0.6,
    };
  }

  /**
   * 시선 접촉 추정
   */
  estimateEyeContact(data, width, height) {
    // 이미지 중앙 영역의 밝기와 대비 분석
    const centerX = Math.floor(width / 2);
    const centerY = Math.floor(height / 2);
    const centerSize = Math.min(width, height) / 4;

    let centerBrightness = 0;
    let pixelCount = 0;

    for (let y = centerY - centerSize; y < centerY + centerSize; y++) {
      for (let x = centerX - centerSize; x < centerX + centerSize; x++) {
        if (x >= 0 && x < width && y >= 0 && y < height) {
          const index = (y * width + x) * 4;
          const r = data[index];
          const g = data[index + 1];
          const b = data[index + 2];
          centerBrightness += (r + g + b) / 3;
          pixelCount++;
        }
      }
    }

    centerBrightness = centerBrightness / pixelCount;

    // 중앙이 밝으면 시선 접촉 가능성 높음
    const eyeContactScore = Math.min(centerBrightness / 150, 1);
    return Math.max(0, Math.min(100, eyeContactScore * 100));
  }

  /**
   * 자세 추정
   */
  estimatePosture(data, width, height) {
    // 이미지 전체의 대칭성과 균형 분석
    const leftHalf = this.analyzeImageRegion(data, 0, 0, width / 2, height);
    const rightHalf = this.analyzeImageRegion(
      data,
      width / 2,
      0,
      width / 2,
      height
    );

    const symmetry =
      1 - Math.abs(leftHalf.brightness - rightHalf.brightness) / 255;

    if (symmetry > 0.8) {
      return "good";
    } else if (symmetry > 0.6) {
      return "fair";
    } else {
      return "poor";
    }
  }

  /**
   * 이미지 영역 분석
   */
  analyzeImageRegion(data, startX, startY, regionWidth, regionHeight) {
    let brightness = 0;
    let pixelCount = 0;

    for (let y = startY; y < startY + regionHeight; y++) {
      for (let x = startX; x < startX + regionWidth; x++) {
        const index = ((y * data.length) / 4 / regionHeight + x) * 4;
        if (index < data.length - 3) {
          const r = data[index];
          const g = data[index + 1];
          const b = data[index + 2];
          brightness += (r + g + b) / 3;
          pixelCount++;
        }
      }
    }

    return {
      brightness: brightness / pixelCount,
    };
  }
}

// 싱글톤 인스턴스 생성
const simpleEmotionAnalysis = new SimpleEmotionAnalysis();

export default simpleEmotionAnalysis;
