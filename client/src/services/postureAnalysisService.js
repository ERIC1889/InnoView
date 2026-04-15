import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-backend-webgl";
import {
  createDetector,
  SupportedModels,
} from "@tensorflow-models/pose-detection";

/**
 * 고급 자세 분석 서비스
 * MediaPipe Pose를 활용한 전신 자세 감지 및 분석
 */
class PostureAnalysisService {
  constructor() {
    this.poseDetector = null;
    this.isInitialized = false;
    this.isInitializing = false;
    this.poseHistory = []; // 자세 히스토리 (움직임 분석용)
    this.maxHistoryLength = 10;
  }

  /**
   * 서비스 초기화
   */
  async initialize() {
    if (this.isInitialized || this.isInitializing) {
      return this.isInitialized;
    }

    this.isInitializing = true;

    try {
      console.log("자세 분석 서비스 초기화 중...");

      // TensorFlow.js 백엔드 설정
      await tf.ready();
      console.log("TensorFlow.js 백엔드 준비 완료");

      // BlazePose 모델 로드 (더 관대한 설정)
      this.poseDetector = await createDetector(SupportedModels.BlazePose, {
        runtime: "tfjs",
        modelType: "lite", // full 대신 lite 사용으로 성능 향상
        enableSmoothing: true,
        enableSegmentation: false,
        smoothSegmentation: false,
        minPoseScore: 0.1, // 더 낮은 임계값으로 변경
        multiPoseMaxDimension: 512, // 더 큰 이미지 크기 허용
        enableTracking: true,
        trackerType: "boundingBox",
        maxPoses: 1, // 최대 포즈 수 제한
      });

      this.isInitialized = true;
      this.isInitializing = false;
      console.log("자세 분석 서비스 초기화 완료");

      return true;
    } catch (error) {
      console.error("자세 분석 서비스 초기화 실패:", error);
      this.isInitializing = false;
      return false;
    }
  }

  /**
   * 비디오 프레임에서 자세 분석 수행
   * @param {HTMLVideoElement} video - 비디오 엘리먼트
   * @param {HTMLCanvasElement} canvas - 캔버스 엘리먼트
   * @returns {Object} 분석 결과
   */
  async analyzeFrame(video, canvas) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (!this.poseDetector) {
      throw new Error("자세 분석 서비스가 초기화되지 않았습니다.");
    }

    try {
      // 비디오 프레임을 캔버스에 그리기
      const context = canvas.getContext("2d");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      // 자세 감지
      const poses = await this.poseDetector.estimatePoses(canvas);

      if (poses.length === 0) {
        console.warn("자세가 감지되지 않음 - 카메라 위치나 조명을 확인하세요");
        return {
          poseDetected: false,
          timestamp: new Date().toISOString(),
          error:
            "자세가 감지되지 않았습니다. 카메라에 전신이 보이도록 조정해주세요.",
        };
      }

      const pose = poses[0]; // 첫 번째 자세만 분석

      // 자세 히스토리에 추가
      this.addToHistory(pose);

      // 자세 분석 수행
      const postureAnalysis = this.analyzePosture(pose);
      const gestureAnalysis = this.analyzeGestures(pose);
      const movementAnalysis = this.analyzeMovement();
      const confidenceAnalysis = this.analyzeConfidence(pose);

      console.log("🤸 자세 분석 결과:", {
        overall: postureAnalysis.overall,
        shoulders: postureAnalysis.shoulders,
        head: postureAnalysis.head,
        arms: postureAnalysis.arms,
        gestures: gestureAnalysis,
        movement: movementAnalysis,
        confidence: confidenceAnalysis,
      });

      const analysisResult = {
        poseDetected: true,
        timestamp: new Date().toISOString(),
        poseScore: pose.score,
        keypoints: pose.keypoints,
        landmarks: pose.keypoints3D || [],
        posture: postureAnalysis,
        gestures: gestureAnalysis,
        movement: movementAnalysis,
        confidence: confidenceAnalysis,
        boundingBox: pose.boundingBox,
        analysisId: `posture_${Date.now()}_${Math.random()
          .toString(36)
          .substr(2, 9)}`,
      };

      console.log("✅ 자세 분석 완료:", {
        analysisId: analysisResult.analysisId,
        poseScore: analysisResult.poseScore,
        postureLevel: analysisResult.posture.overall?.level,
        gestureCount: analysisResult.gestures.count,
        isMoving: analysisResult.movement.isMoving,
        confidence: analysisResult.confidence.overall,
      });

      return analysisResult;
    } catch (error) {
      console.error("자세 분석 중 오류:", error);
      return {
        poseDetected: false,
        timestamp: new Date().toISOString(),
        error: error.message,
      };
    }
  }

  /**
   * 자세 분석
   */
  analyzePosture(pose) {
    const keypoints = pose.keypoints;

    // 주요 관절 포인트 인덱스 (MediaPipe Pose 33 포인트 모델 기준)
    const POSE_INDICES = {
      NOSE: 0,
      LEFT_EYE_INNER: 1,
      LEFT_EYE: 2,
      LEFT_EYE_OUTER: 3,
      RIGHT_EYE_INNER: 4,
      RIGHT_EYE: 5,
      RIGHT_EYE_OUTER: 6,
      LEFT_EAR: 7,
      RIGHT_EAR: 8,
      MOUTH_LEFT: 9,
      MOUTH_RIGHT: 10,
      LEFT_SHOULDER: 11,
      RIGHT_SHOULDER: 12,
      LEFT_ELBOW: 13,
      RIGHT_ELBOW: 14,
      LEFT_WRIST: 15,
      RIGHT_WRIST: 16,
      LEFT_PINKY: 17,
      RIGHT_PINKY: 18,
      LEFT_INDEX: 19,
      RIGHT_INDEX: 20,
      LEFT_THUMB: 21,
      RIGHT_THUMB: 22,
      LEFT_HIP: 23,
      RIGHT_HIP: 24,
      LEFT_KNEE: 25,
      RIGHT_KNEE: 26,
      LEFT_ANKLE: 27,
      RIGHT_ANKLE: 28,
      LEFT_HEEL: 29,
      RIGHT_HEEL: 30,
      LEFT_FOOT_INDEX: 31,
      RIGHT_FOOT_INDEX: 32,
    };

    // 어깨와 엉덩이 정렬 분석
    const shoulderAlignment = this.analyzeShoulderAlignment(
      keypoints,
      POSE_INDICES
    );
    const hipAlignment = this.analyzeHipAlignment(keypoints, POSE_INDICES);

    // 머리 자세 분석
    const headPosture = this.analyzeHeadPosture(keypoints, POSE_INDICES);

    // 팔 자세 분석
    const armPosture = this.analyzeArmPosture(keypoints, POSE_INDICES);

    // 전체 자세 점수 계산
    const overallScore = this.calculatePostureScore(
      shoulderAlignment,
      hipAlignment,
      headPosture,
      armPosture
    );

    return {
      overall: {
        score: overallScore,
        level: this.getPostureLevel(overallScore),
      },
      shoulders: shoulderAlignment,
      hips: hipAlignment,
      head: headPosture,
      arms: armPosture,
      recommendations: this.generatePostureRecommendations(
        shoulderAlignment,
        hipAlignment,
        headPosture,
        armPosture
      ),
    };
  }

  /**
   * 어깨 정렬 분석
   */
  analyzeShoulderAlignment(keypoints, indices) {
    const leftShoulder = keypoints[indices.LEFT_SHOULDER];
    const rightShoulder = keypoints[indices.RIGHT_SHOULDER];

    if (
      !leftShoulder ||
      !rightShoulder ||
      leftShoulder.score < 0.3 ||
      rightShoulder.score < 0.3
    ) {
      return { level: "unknown", angle: 0, score: 0 };
    }

    const shoulderAngle =
      Math.atan2(
        rightShoulder.y - leftShoulder.y,
        rightShoulder.x - leftShoulder.x
      ) *
      (180 / Math.PI);

    const level =
      Math.abs(shoulderAngle) < 5
        ? "good"
        : Math.abs(shoulderAngle) < 15
        ? "fair"
        : "poor";

    return {
      level,
      angle: Math.abs(shoulderAngle),
      score: Math.max(0, 100 - Math.abs(shoulderAngle) * 2),
    };
  }

  /**
   * 엉덩이 정렬 분석
   */
  analyzeHipAlignment(keypoints, indices) {
    const leftHip = keypoints[indices.LEFT_HIP];
    const rightHip = keypoints[indices.RIGHT_HIP];

    if (!leftHip || !rightHip || leftHip.score < 0.3 || rightHip.score < 0.3) {
      return { level: "unknown", angle: 0, score: 0 };
    }

    const hipAngle =
      Math.atan2(rightHip.y - leftHip.y, rightHip.x - leftHip.x) *
      (180 / Math.PI);

    const level =
      Math.abs(hipAngle) < 5
        ? "good"
        : Math.abs(hipAngle) < 15
        ? "fair"
        : "poor";

    return {
      level,
      angle: Math.abs(hipAngle),
      score: Math.max(0, 100 - Math.abs(hipAngle) * 2),
    };
  }

  /**
   * 머리 자세 분석
   */
  analyzeHeadPosture(keypoints, indices) {
    const nose = keypoints[indices.NOSE];
    const leftEar = keypoints[indices.LEFT_EAR];
    const rightEar = keypoints[indices.RIGHT_EAR];

    if (!nose || nose.score < 0.3) {
      return { level: "unknown", tilt: 0, forward: 0, score: 0 };
    }

    let tilt = 0;
    let forward = 0;

    if (leftEar && rightEar && leftEar.score > 0.3 && rightEar.score > 0.3) {
      // 머리 기울기 계산
      tilt =
        Math.atan2(rightEar.y - leftEar.y, rightEar.x - leftEar.x) *
        (180 / Math.PI);
    }

    // 머리 앞으로 기울기 (간단한 추정)
    forward = Math.sin(nose.y) * 30;

    const tiltLevel =
      Math.abs(tilt) < 5 ? "good" : Math.abs(tilt) < 15 ? "fair" : "poor";
    const forwardLevel =
      Math.abs(forward) < 10
        ? "good"
        : Math.abs(forward) < 20
        ? "fair"
        : "poor";

    return {
      level:
        tiltLevel === "good" && forwardLevel === "good"
          ? "good"
          : tiltLevel === "poor" || forwardLevel === "poor"
          ? "poor"
          : "fair",
      tilt: Math.abs(tilt),
      forward: Math.abs(forward),
      score: Math.max(0, 100 - Math.abs(tilt) - Math.abs(forward)),
    };
  }

  /**
   * 팔 자세 분석
   */
  analyzeArmPosture(keypoints, indices) {
    const leftShoulder = keypoints[indices.LEFT_SHOULDER];
    const rightShoulder = keypoints[indices.RIGHT_SHOULDER];
    const leftElbow = keypoints[indices.LEFT_ELBOW];
    const rightElbow = keypoints[indices.RIGHT_ELBOW];
    const leftWrist = keypoints[indices.LEFT_WRIST];
    const rightWrist = keypoints[indices.RIGHT_WRIST];

    const leftArmScore = this.analyzeArmPosition(
      leftShoulder,
      leftElbow,
      leftWrist
    );
    const rightArmScore = this.analyzeArmPosition(
      rightShoulder,
      rightElbow,
      rightWrist
    );

    const avgScore = (leftArmScore + rightArmScore) / 2;
    const level = avgScore > 80 ? "good" : avgScore > 60 ? "fair" : "poor";

    return {
      level,
      leftArm: leftArmScore,
      rightArm: rightArmScore,
      score: avgScore,
    };
  }

  /**
   * 개별 팔 자세 분석
   */
  analyzeArmPosition(shoulder, elbow, wrist) {
    if (
      !shoulder ||
      !elbow ||
      !wrist ||
      shoulder.score < 0.3 ||
      elbow.score < 0.3 ||
      wrist.score < 0.3
    ) {
      return 0;
    }

    // 팔이 자연스럽게 내려와 있는지 확인
    const armAngle =
      Math.atan2(wrist.y - shoulder.y, wrist.x - shoulder.x) * (180 / Math.PI);

    // 팔이 너무 높거나 낮지 않은지 확인
    const heightRatio = (wrist.y - shoulder.y) / (elbow.y - shoulder.y);

    let score = 100;

    // 팔이 너무 높으면 감점
    if (armAngle < -45 || armAngle > 45) {
      score -= 30;
    }

    // 팔이 너무 낮으면 감점
    if (heightRatio > 2) {
      score -= 20;
    }

    return Math.max(0, score);
  }

  /**
   * 제스처 분석
   */
  analyzeGestures(pose) {
    const keypoints = pose.keypoints;
    const gestures = [];

    // 손 들기 감지
    if (this.detectHandRaise(keypoints)) {
      gestures.push({ type: "hand_raise", confidence: 0.8 });
    }

    // 손짓 감지
    if (this.detectHandGesture(keypoints)) {
      gestures.push({ type: "hand_gesture", confidence: 0.7 });
    }

    // 팔짱 감지
    if (this.detectArmsCrossed(keypoints)) {
      gestures.push({ type: "arms_crossed", confidence: 0.9 });
    }

    return {
      detected: gestures,
      count: gestures.length,
      dominant: gestures.length > 0 ? gestures[0].type : "none",
    };
  }

  /**
   * 손 들기 감지
   */
  detectHandRaise(keypoints) {
    const leftWrist = keypoints[15]; // LEFT_WRIST
    const rightWrist = keypoints[16]; // RIGHT_WRIST
    const leftShoulder = keypoints[11]; // LEFT_SHOULDER
    const rightShoulder = keypoints[12]; // RIGHT_SHOULDER

    if (!leftWrist || !rightWrist || !leftShoulder || !rightShoulder) {
      return false;
    }

    const leftRaised = leftWrist.y < leftShoulder.y - 50;
    const rightRaised = rightWrist.y < rightShoulder.y - 50;

    return leftRaised || rightRaised;
  }

  /**
   * 손짓 감지
   */
  detectHandGesture(keypoints) {
    const leftWrist = keypoints[15];
    const rightWrist = keypoints[16];
    const leftElbow = keypoints[13];
    const rightElbow = keypoints[14];

    if (!leftWrist || !rightWrist || !leftElbow || !rightElbow) {
      return false;
    }

    // 손목이 팔꿈치보다 앞으로 나와있으면 손짓으로 판단
    const leftGesture = Math.abs(leftWrist.x - leftElbow.x) > 50;
    const rightGesture = Math.abs(rightWrist.x - rightElbow.x) > 50;

    return leftGesture || rightGesture;
  }

  /**
   * 팔짱 감지
   */
  detectArmsCrossed(keypoints) {
    const leftWrist = keypoints[15];
    const rightWrist = keypoints[16];
    const leftShoulder = keypoints[11];
    const rightShoulder = keypoints[12];

    if (!leftWrist || !rightWrist || !leftShoulder || !rightShoulder) {
      return false;
    }

    // 양손이 몸의 중앙선을 넘어가면 팔짱으로 판단
    const bodyCenter = (leftShoulder.x + rightShoulder.x) / 2;
    const leftCrossed = leftWrist.x > bodyCenter;
    const rightCrossed = rightWrist.x < bodyCenter;

    return leftCrossed && rightCrossed;
  }

  /**
   * 움직임 분석
   */
  analyzeMovement() {
    if (this.poseHistory.length < 2) {
      return {
        isMoving: false,
        intensity: 0,
        direction: "stable",
        stability: 100,
      };
    }

    const currentPose = this.poseHistory[this.poseHistory.length - 1];
    const previousPose = this.poseHistory[this.poseHistory.length - 2];

    // 주요 관절들의 움직임 계산
    const movement = this.calculateMovement(currentPose, previousPose);

    return {
      isMoving: movement.intensity > 10,
      intensity: movement.intensity,
      direction: movement.direction,
      stability: Math.max(0, 100 - movement.intensity),
    };
  }

  /**
   * 움직임 계산
   */
  calculateMovement(currentPose, previousPose) {
    const keypoints = currentPose.keypoints;
    const prevKeypoints = previousPose.keypoints;

    let totalMovement = 0;
    let validPoints = 0;

    // 주요 관절들의 움직임 계산
    const importantPoints = [0, 11, 12, 15, 16, 23, 24]; // nose, shoulders, wrists, hips

    for (const pointIndex of importantPoints) {
      const current = keypoints[pointIndex];
      const previous = prevKeypoints[pointIndex];

      if (current && previous && current.score > 0.3 && previous.score > 0.3) {
        const dx = current.x - previous.x;
        const dy = current.y - previous.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        totalMovement += distance;
        validPoints++;
      }
    }

    const avgMovement = validPoints > 0 ? totalMovement / validPoints : 0;

    return {
      intensity: avgMovement,
      direction: avgMovement > 20 ? "active" : "stable",
    };
  }

  /**
   * 신뢰도 분석
   */
  analyzeConfidence(pose) {
    const keypoints = pose.keypoints;
    const validKeypoints = keypoints.filter((kp) => kp.score > 0.3);
    const confidence = (validKeypoints.length / keypoints.length) * 100;

    return {
      overall: confidence,
      level: confidence > 80 ? "high" : confidence > 60 ? "medium" : "low",
      keypoints: validKeypoints.length,
      total: keypoints.length,
    };
  }

  /**
   * 자세 히스토리에 추가
   */
  addToHistory(pose) {
    this.poseHistory.push({
      timestamp: Date.now(),
      keypoints: pose.keypoints,
      score: pose.score,
    });

    // 히스토리 길이 제한
    if (this.poseHistory.length > this.maxHistoryLength) {
      this.poseHistory.shift();
    }
  }

  /**
   * 전체 자세 점수 계산
   */
  calculatePostureScore(
    shoulderAlignment,
    hipAlignment,
    headPosture,
    armPosture
  ) {
    const weights = {
      shoulders: 0.3,
      hips: 0.2,
      head: 0.3,
      arms: 0.2,
    };

    const score =
      shoulderAlignment.score * weights.shoulders +
      hipAlignment.score * weights.hips +
      headPosture.score * weights.head +
      armPosture.score * weights.arms;

    return Math.round(score);
  }

  /**
   * 자세 레벨 결정
   */
  getPostureLevel(score) {
    if (score >= 85) return "excellent";
    if (score >= 70) return "good";
    if (score >= 55) return "fair";
    return "poor";
  }

  /**
   * 자세 개선 권장사항 생성
   */
  generatePostureRecommendations(
    shoulderAlignment,
    hipAlignment,
    headPosture,
    armPosture
  ) {
    const recommendations = [];

    if (shoulderAlignment.level === "poor") {
      recommendations.push({
        type: "shoulder",
        message: "어깨를 균형있게 펴세요.",
        priority: "high",
      });
    }

    if (hipAlignment.level === "poor") {
      recommendations.push({
        type: "hip",
        message: "엉덩이를 균형있게 유지하세요.",
        priority: "medium",
      });
    }

    if (headPosture.level === "poor") {
      recommendations.push({
        type: "head",
        message: "머리를 곧게 세우고 카메라를 바라보세요.",
        priority: "high",
      });
    }

    if (armPosture.level === "poor") {
      recommendations.push({
        type: "arm",
        message: "팔을 자연스럽게 내려놓으세요.",
        priority: "low",
      });
    }

    return recommendations;
  }

  /**
   * 서비스 정리
   */
  dispose() {
    if (this.poseDetector) {
      this.poseDetector.dispose();
      this.poseDetector = null;
    }

    this.poseHistory = [];
    this.isInitialized = false;
  }
}

// 싱글톤 인스턴스 생성
const postureAnalysisService = new PostureAnalysisService();

export default postureAnalysisService;
