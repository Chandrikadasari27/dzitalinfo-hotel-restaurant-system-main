import { useEffect, useRef, useState } from "react";
import * as faceapi from "@vladmandic/face-api";
import { API_BASE } from "../api/config";

// CRA. Vite aithe: `${import.meta.env.BASE_URL}models`
const MODEL_URL = `${process.env.PUBLIC_URL}/models`;

function FaceVerifyModal({ username, password, clientCode, onSuccess, onCancel }) {
  const videoRef = useRef(null);
  const activeRef = useRef(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [needRegister, setNeedRegister] = useState(false);
  const [message, setMessage] = useState("Starting camera...");
  useEffect(() => {
    let stream = null;
    let cancelled = false;
    activeRef.current = true;

    (async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
      } catch (err) {
        console.error(err);
        if (!cancelled) setMessage("Face models could not be loaded. Check the public/models folder.");
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        if (!cancelled) {
          setReady(true);
          setMessage("Look at the camera and click Verify Face.");
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setMessage("Could not open the camera. Check camera permission and shutter.");
      }
    })();

    return () => {
      cancelled = true;
      activeRef.current = false;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const getDescriptor = async () => {
    const faces = await faceapi
      .detectAllFaces(videoRef.current, new faceapi.TinyFaceDetectorOptions({ inputSize: 416 }))
      .withFaceLandmarks()
      .withFaceDescriptors();

    if (faces.length === 0) throw new Error("No face detected. Face the camera in good light.");
    if (faces.length > 1) throw new Error("Only one face should be visible.");
    return Array.from(faces[0].descriptor);
  };

  const callApi = async (transac, descriptor) => {
    const url = `${API_BASE}?key=dzital_key&pswd=Hibujji@123&transac=${transac}&client_code=${encodeURIComponent(clientCode)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        login_name: username,
        login_password: password,
        face_descriptor: descriptor,
      }),
    });
    return res.json();
  };

  const handleVerify = async () => {
    setBusy(true);
    setMessage("Scanning face...");
    try {
      const result = await callApi("verify_face", await getDescriptor());
      if (!activeRef.current) return; // Cancel chesthe login avvakudadu

      // matched === true aithe matrame dashboard
      if (result.status === "ok" && result.matched === true) {
        onSuccess();
        return;
      }
    
      setMessage(result.message || "Face did not match.");
    } catch (err) {
      setMessage(err.message || "Verification failed.");
    }
    setBusy(false);
  };

  const handleRegister = async () => {
    setBusy(true);
    setMessage("Registering face...");
    try {
      const result = await callApi("save_face", await getDescriptor());
      if (!activeRef.current) return;
      if (result.status === "ok") {
        setNeedRegister(false);
        setMessage("Face registered successfully. Now click Verify Face.");
      } else {
         setMessage(result.message || "Face registration failed.");
      }
    } catch (err) {
         setMessage(err.message || "Face registration failed.");
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md text-center">
        <h2 className="text-xl font-bold text-blue-900 mb-2">🙂 Face Recognition</h2>
        <p className="text-sm text-gray-600 mb-4">{message}</p>

        <div className="w-full h-60 bg-gray-900 rounded-xl overflow-hidden mb-5">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover scale-x-[-1]"
          />
        </div>

        <div className="flex gap-3 justify-center">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!ready || busy}
            onClick={needRegister ? handleRegister : handleVerify}
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-700 to-orange-500 text-white font-semibold disabled:opacity-50"
          >
            {busy ? "Please wait..." : needRegister ? "Register Face" : "Verify Face"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default FaceVerifyModal;