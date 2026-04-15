import { useState, useEffect, useRef, useCallback } from "react";

/**
 * 웹캠 접근 및 스트림 관리를 위한 커스텀 훅
 */
const useWebcam = () => {
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [isWebcamSupported, setIsWebcamSupported] = useState(false);
  const [webcamError, setWebcamError] = useState(null);
  const [webcamPermission, setWebcamPermission] = useState("prompt"); // 'granted', 'denied', 'prompt'

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);

  // 웹캠 지원 여부 확인
  useEffect(() => {
    const checkWebcamSupport = () => {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        setIsWebcamSupported(true);
      } else {
        setIsWebcamSupported(false);
        setWebcamError("이 브라우저는 웹캠을 지원하지 않습니다.");
      }
    };

    checkWebcamSupport();
  }, []);

  // 권한 상태 확인
  useEffect(() => {
    if (navigator.permissions) {
      navigator.permissions
        .query({ name: "camera" })
        .then((result) => {
          setWebcamPermission(result.state);
          result.onchange = () => {
            setWebcamPermission(result.state);
          };
        })
        .catch(() => {
          // 일부 브라우저에서는 지원하지 않을 수 있음
          setWebcamPermission("prompt");
        });
    }
  }, []);

  // 웹캠 시작
  const startWebcam = useCallback(async (constraints = {}) => {
    try {
      setWebcamError(null);

      // 기본 제약 조건 설정
      const defaultConstraints = {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user", // 전면 카메라 우선
        },
        audio: false, // 오디오는 별도로 처리
      };

      const finalConstraints = { ...defaultConstraints, ...constraints };

      // 기존 스트림이 있다면 정리
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      // 웹캠 스트림 가져오기
      const stream = await navigator.mediaDevices.getUserMedia(
        finalConstraints
      );
      streamRef.current = stream;

      // 비디오 엘리먼트에 스트림 연결
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }

      setIsWebcamActive(true);
      setWebcamPermission("granted");

      return stream;
    } catch (error) {
      console.error("웹캠 시작 오류:", error);

      let errorMessage = "웹캠을 시작할 수 없습니다.";

      if (error.name === "NotAllowedError") {
        errorMessage =
          "웹캠 접근 권한이 거부되었습니다. 브라우저 설정에서 카메라 권한을 허용해주세요.";
        setWebcamPermission("denied");
      } else if (error.name === "NotFoundError") {
        errorMessage =
          "웹캠을 찾을 수 없습니다. 카메라가 연결되어 있는지 확인해주세요.";
      } else if (error.name === "NotReadableError") {
        errorMessage = "웹캠이 다른 애플리케이션에서 사용 중입니다.";
      } else if (error.name === "OverconstrainedError") {
        errorMessage = "요청한 웹캠 설정을 지원하지 않습니다.";
      }

      setWebcamError(errorMessage);
      setIsWebcamActive(false);
      throw error;
    }
  }, []);

  // 웹캠 중지
  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsWebcamActive(false);
  }, []);

  // 현재 비디오 프레임을 캔버스에 그리기
  const captureFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) {
      return null;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");

    // 캔버스 크기를 비디오 크기에 맞춤
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // 현재 비디오 프레임을 캔버스에 그리기
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // 이미지 데이터 반환
    return canvas.toDataURL("image/jpeg", 0.8);
  }, []);

  // 비디오 스트림 정보 가져오기
  const getVideoInfo = useCallback(() => {
    if (!videoRef.current || !isWebcamActive) {
      return null;
    }

    return {
      width: videoRef.current.videoWidth,
      height: videoRef.current.videoHeight,
      aspectRatio: videoRef.current.videoWidth / videoRef.current.videoHeight,
    };
  }, [isWebcamActive]);

  // 컴포넌트 언마운트 시 정리
  useEffect(() => {
    return () => {
      stopWebcam();
    };
  }, [stopWebcam]);

  return {
    // 상태
    isWebcamActive,
    isWebcamSupported,
    webcamError,
    webcamPermission,

    // Refs
    videoRef,
    canvasRef,
    streamRef,

    // 함수
    startWebcam,
    stopWebcam,
    captureFrame,
    getVideoInfo,
  };
};

export default useWebcam;
