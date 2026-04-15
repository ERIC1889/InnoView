import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-backend-webgl";
import {
  createDetector,
  SupportedModels as FaceDetectionModels,
} from "@tensorflow-models/face-detection";
import {
  createDetector as createLandmarksDetector,
  SupportedModels as LandmarksModels,
} from "@tensorflow-models/face-landmarks-detection";

/**
 * 고급 얼굴 분석 서비스
 * TensorFlow.js를 활용한 얼굴 감지, 랜드마크 감지, 감정 인식
 */
class FaceAnalysisService {
  constructor() {
    this.faceDetector = null;
    this.landmarksDetector = null;
    this.isInitialized = false;
    this.isInitializing = false;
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
      console.log("얼굴 분석 서비스 초기화 중...");

      // TensorFlow.js 백엔드 설정
      await tf.ready();
      console.log("TensorFlow.js 백엔드 준비 완료");

      // 얼굴 감지 모델 로드
      this.faceDetector = await createDetector(
        FaceDetectionModels.MediaPipeFaceDetector,
        {
          runtime: "tfjs",
          modelType: "short",
          maxFaces: 1,
        }
      );

      // 얼굴 랜드마크 감지 모델 로드 (더 안정적인 설정)
      this.landmarksDetector = await createLandmarksDetector(
        LandmarksModels.MediaPipeFaceMesh,
        {
          runtime: "tfjs",
          refineLandmarks: false, // 더 안정적으로 변경
          modelType: "short", // full 대신 short 사용
          maxFaces: 1, // 최대 얼굴 수 제한
          shouldLoadIrisModel: false, // 아이리스 모델 비활성화로 성능 향상
        }
      );

      this.isInitialized = true;
      this.isInitializing = false;
      console.log("얼굴 분석 서비스 초기화 완료");

      return true;
    } catch (error) {
      console.error("얼굴 분석 서비스 초기화 실패:", error);
      this.isInitializing = false;
      return false;
    }
  }

  /**
   * 비디오 프레임에서 얼굴 분석 수행
   * @param {HTMLVideoElement} video - 비디오 엘리먼트
   * @param {HTMLCanvasElement} canvas - 캔버스 엘리먼트
   * @returns {Object} 분석 결과
   */
  async analyzeFrame(video, canvas) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (!this.faceDetector || !this.landmarksDetector) {
      throw new Error("얼굴 분석 서비스가 초기화되지 않았습니다.");
    }

    try {
      // 비디오 프레임을 캔버스에 그리기
      const context = canvas.getContext("2d");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      // 얼굴 감지
      const faces = await this.faceDetector.estimateFaces(canvas);

      if (faces.length === 0) {
        return {
          faceDetected: false,
          timestamp: new Date().toISOString(),
          error: "얼굴이 감지되지 않았습니다.",
        };
      }

      const face = faces[0]; // 첫 번째 얼굴만 분석

      // 얼굴 랜드마크 감지
      const landmarks = await this.landmarksDetector.estimateFaces(canvas);

      // 감정 분석
      const emotions = this.analyzeEmotions(landmarks, face);

      // 시선 접촉 분석
      const eyeContact = this.analyzeEyeContact(landmarks, face);

      // 자세 분석
      const posture = this.analyzePosture(landmarks, face);

      // 미소 분석
      const smile = this.analyzeSmile(landmarks, face);

      return {
        faceDetected: true,
        timestamp: new Date().toISOString(),
        confidence: face.score,
        boundingBox: face.boundingBox,
        landmarks: landmarks[0]?.scaledMesh || [],
        emotions,
        eyeContact,
        posture,
        smile,
        faceAngle: this.calculateFaceAngle(landmarks),
        headMovement: this.analyzeHeadMovement(landmarks),
      };
    } catch (error) {
      console.error("얼굴 분석 중 오류:", error);
      return {
        faceDetected: false,
        timestamp: new Date().toISOString(),
        error: error.message,
      };
    }
  }

  /**
   * 얼굴 랜드마크를 기반으로 감정 분석
   */
  analyzeEmotions(landmarks, face) {
    if (!landmarks || landmarks.length === 0) {
      return {
        happy: 0,
        sad: 0,
        angry: 0,
        surprised: 0,
        neutral: 1,
      };
    }

    const keypoints = landmarks[0].scaledMesh;
    if (!keypoints || keypoints.length === 0) {
      return {
        happy: 0,
        sad: 0,
        angry: 0,
        surprised: 0,
        neutral: 1,
      };
    }

    // 주요 얼굴 특징점 인덱스 (MediaPipe 468 포인트 모델 기준)
    const FACE_INDICES = {
      // 눈
      LEFT_EYE: [
        33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161,
        246,
      ],
      RIGHT_EYE: [
        362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385,
        384, 398,
      ],

      // 입
      MOUTH: [61, 84, 17, 314, 405, 320, 307, 375, 321, 308, 324, 318],

      // 눈썹
      LEFT_EYEBROW: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
      RIGHT_EYEBROW: [296, 334, 293, 300, 276, 283, 282, 295, 285, 336],

      // 코
      NOSE: [
        1, 2, 5, 4, 6, 19, 20, 94, 125, 141, 235, 236, 3, 51, 48, 115, 131, 134,
        102, 49, 220, 305, 281, 360, 279, 331, 294, 327, 326, 2, 97, 98, 99,
        100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113,
        114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127,
        128, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 141,
        142, 143, 144, 145, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155,
        156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169,
        170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183,
        184, 185, 186, 187, 188, 189, 190, 191, 192, 193, 194, 195, 196, 197,
        198, 199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211,
        212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225,
        226, 227, 228, 229, 230, 231, 232, 233, 234, 235, 236, 237, 238, 239,
        240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 251, 252, 253,
        254, 255, 256, 257, 258, 259, 260, 261, 262, 263, 264, 265, 266, 267,
        268, 269, 270, 271, 272, 273, 274, 275, 276, 277, 278, 279, 280, 281,
        282, 283, 284, 285, 286, 287, 288, 289, 290, 291, 292, 293, 294, 295,
        296, 297, 298, 299, 300, 301, 302, 303, 304, 305, 306, 307, 308, 309,
        310, 311, 312, 313, 314, 315, 316, 317, 318, 319, 320, 321, 322, 323,
        324, 325, 326, 327, 328, 329, 330, 331, 332, 333, 334, 335, 336, 337,
        338, 339, 340, 341, 342, 343, 344, 345, 346, 347, 348, 349, 350, 351,
        352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363, 364, 365,
        366, 367, 368, 369, 370, 371, 372, 373, 374, 375, 376, 377, 378, 379,
        380, 381, 382, 383, 384, 385, 386, 387, 388, 389, 390, 391, 392, 393,
        394, 395, 396, 397, 398, 399, 400, 401, 402, 403, 404, 405, 406, 407,
        408, 409, 410, 411, 412, 413, 414, 415, 416, 417, 418, 419, 420, 421,
        422, 423, 424, 425, 426, 427, 428, 429, 430, 431, 432, 433, 434, 435,
        436, 437, 438, 439, 440, 441, 442, 443, 444, 445, 446, 447, 448, 449,
        450, 451, 452, 453, 454, 455, 456, 457, 458, 459, 460, 461, 462, 463,
        464, 465, 466, 467,
      ],
    };

    // 입꼬리 분석 (미소 감지)
    const mouthPoints = FACE_INDICES.MOUTH.map((i) => keypoints[i]);
    const mouthWidth = this.calculateDistance(mouthPoints[0], mouthPoints[6]);
    const mouthHeight = this.calculateDistance(mouthPoints[3], mouthPoints[9]);
    const smileRatio = mouthHeight / mouthWidth;

    // 눈 분석 (눈 크기)
    const leftEyePoints = FACE_INDICES.LEFT_EYE.map((i) => keypoints[i]);
    const rightEyePoints = FACE_INDICES.RIGHT_EYE.map((i) => keypoints[i]);
    const leftEyeOpenness = this.calculateEyeOpenness(leftEyePoints);
    const rightEyeOpenness = this.calculateEyeOpenness(rightEyePoints);
    const eyeOpenness = (leftEyeOpenness + rightEyeOpenness) / 2;

    // 눈썹 분석
    const leftEyebrowPoints = FACE_INDICES.LEFT_EYEBROW.map(
      (i) => keypoints[i]
    );
    const rightEyebrowPoints = FACE_INDICES.RIGHT_EYEBROW.map(
      (i) => keypoints[i]
    );
    const eyebrowHeight = this.calculateEyebrowHeight(
      leftEyebrowPoints,
      rightEyebrowPoints
    );

    // 감정 추정 (휴리스틱 기반)
    const emotions = {
      happy: Math.max(0, Math.min(1, smileRatio - 0.1)),
      sad: Math.max(
        0,
        Math.min(1, (1 - smileRatio) * 0.5 + (1 - eyeOpenness) * 0.3)
      ),
      angry: Math.max(0, Math.min(1, (1 - eyebrowHeight) * 0.4)),
      surprised: Math.max(0, Math.min(1, (eyeOpenness - 0.8) * 2)),
      neutral: Math.max(0, Math.min(1, 1 - Math.abs(smileRatio - 0.5) * 2)),
    };

    // 정규화
    const total = Object.values(emotions).reduce((sum, val) => sum + val, 0);
    Object.keys(emotions).forEach((key) => {
      emotions[key] = total > 0 ? emotions[key] / total : 0.2;
    });

    return emotions;
  }

  /**
   * 시선 접촉 분석
   */
  analyzeEyeContact(landmarks, face) {
    if (!landmarks || landmarks.length === 0) return 0;

    const keypoints = landmarks[0].scaledMesh;
    if (!keypoints || keypoints.length === 0) return 0;

    // 눈의 중심점 계산
    const leftEyeCenter = this.calculateCenter([
      keypoints[33],
      keypoints[7],
      keypoints[163],
      keypoints[144],
      keypoints[145],
      keypoints[153],
    ]);
    const rightEyeCenter = this.calculateCenter([
      keypoints[362],
      keypoints[382],
      keypoints[381],
      keypoints[380],
      keypoints[374],
      keypoints[373],
    ]);

    // 얼굴 중심점
    const faceCenter = {
      x: face.boundingBox.xCenter,
      y: face.boundingBox.yCenter,
    };

    // 눈과 얼굴 중심의 거리 계산
    const leftEyeDistance = this.calculateDistance(leftEyeCenter, faceCenter);
    const rightEyeDistance = this.calculateDistance(rightEyeCenter, faceCenter);
    const avgDistance = (leftEyeDistance + rightEyeDistance) / 2;

    // 시선 접촉 점수 (거리가 가까울수록 높은 점수)
    const maxDistance = Math.sqrt(
      face.boundingBox.width * face.boundingBox.width +
        face.boundingBox.height * face.boundingBox.height
    );
    const eyeContactScore = Math.max(
      0,
      Math.min(100, (1 - avgDistance / maxDistance) * 100)
    );

    return eyeContactScore;
  }

  /**
   * 자세 분석
   */
  analyzePosture(landmarks, face) {
    if (!landmarks || landmarks.length === 0) return "unknown";

    const keypoints = landmarks[0].scaledMesh;
    if (!keypoints || keypoints.length === 0) return "unknown";

    // 얼굴 각도 계산
    const faceAngle = this.calculateFaceAngle(landmarks);

    // 자세 평가
    if (Math.abs(faceAngle.yaw) > 30) {
      return "turned_away";
    } else if (Math.abs(faceAngle.pitch) > 20) {
      return "looking_up_down";
    } else if (Math.abs(faceAngle.roll) > 15) {
      return "tilted";
    } else {
      return "good";
    }
  }

  /**
   * 미소 분석
   */
  analyzeSmile(landmarks, face) {
    if (!landmarks || landmarks.length === 0)
      return { intensity: 0, confidence: 0 };

    const keypoints = landmarks[0].scaledMesh;
    if (!keypoints || keypoints.length === 0)
      return { intensity: 0, confidence: 0 };

    // 입꼬리 포인트들
    const mouthPoints = [
      61, 84, 17, 314, 405, 320, 307, 375, 321, 308, 324, 318,
    ];
    const mouthKeypoints = mouthPoints.map((i) => keypoints[i]);

    // 입의 너비와 높이 계산
    const mouthWidth = this.calculateDistance(
      mouthKeypoints[0],
      mouthKeypoints[6]
    );
    const mouthHeight = this.calculateDistance(
      mouthKeypoints[3],
      mouthKeypoints[9]
    );

    // 미소 강도 계산
    const smileIntensity = Math.max(
      0,
      Math.min(1, mouthHeight / mouthWidth - 0.3)
    );

    return {
      intensity: smileIntensity,
      confidence: face.score,
    };
  }

  /**
   * 얼굴 각도 계산
   */
  calculateFaceAngle(landmarks) {
    if (!landmarks || landmarks.length === 0) {
      return { yaw: 0, pitch: 0, roll: 0 };
    }

    const keypoints = landmarks[0].scaledMesh;
    if (!keypoints || keypoints.length === 0) {
      return { yaw: 0, pitch: 0, roll: 0 };
    }

    // 간단한 얼굴 각도 추정 (실제로는 더 복잡한 계산이 필요)
    const noseTip = keypoints[1];
    const leftEye = keypoints[33];
    const rightEye = keypoints[362];

    // Yaw (좌우 회전)
    const eyeDistance = this.calculateDistance(leftEye, rightEye);
    const noseOffset = noseTip.x - (leftEye.x + rightEye.x) / 2;
    const yaw = Math.atan2(noseOffset, eyeDistance) * (180 / Math.PI);

    // Pitch (상하 회전) - 간단한 추정
    const pitch = Math.sin(noseTip.y) * 30;

    // Roll (기울기) - 간단한 추정
    const roll =
      Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) *
      (180 / Math.PI);

    return { yaw, pitch, roll };
  }

  /**
   * 머리 움직임 분석
   */
  analyzeHeadMovement(landmarks) {
    // 이전 프레임과의 비교를 위한 히스토리 저장이 필요
    // 현재는 기본값 반환
    return {
      isMoving: false,
      movementIntensity: 0,
      direction: "stable",
    };
  }

  // 유틸리티 함수들
  calculateDistance(point1, point2) {
    const dx = point1.x - point2.x;
    const dy = point1.y - point2.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  calculateCenter(points) {
    const sum = points.reduce(
      (acc, point) => ({
        x: acc.x + point.x,
        y: acc.y + point.y,
      }),
      { x: 0, y: 0 }
    );

    return {
      x: sum.x / points.length,
      y: sum.y / points.length,
    };
  }

  calculateEyeOpenness(eyePoints) {
    if (eyePoints.length < 4) return 0;

    const topPoint = eyePoints[1];
    const bottomPoint = eyePoints[4];
    const distance = this.calculateDistance(topPoint, bottomPoint);

    return Math.min(1, distance * 10); // 정규화
  }

  calculateEyebrowHeight(leftEyebrow, rightEyebrow) {
    const leftCenter = this.calculateCenter(leftEyebrow);
    const rightCenter = this.calculateCenter(rightEyebrow);
    const avgHeight = (leftCenter.y + rightCenter.y) / 2;

    return Math.min(1, avgHeight); // 정규화
  }

  /**
   * 서비스 정리
   */
  dispose() {
    if (this.faceDetector) {
      this.faceDetector.dispose();
      this.faceDetector = null;
    }

    if (this.landmarksDetector) {
      this.landmarksDetector.dispose();
      this.landmarksDetector = null;
    }

    this.isInitialized = false;
  }
}

// 싱글톤 인스턴스 생성
const faceAnalysisService = new FaceAnalysisService();

export default faceAnalysisService;
