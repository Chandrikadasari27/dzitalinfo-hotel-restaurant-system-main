import { useEffect, useRef, useState } from "react";
import * as faceapi from "@vladmandic/face-api";

const MODEL_URL = `${process.env.PUBLIC_URL}/models`;

function FaceCapture({ onCapture }) {
  const videoRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    let stream = null;
    let cancelled = false;
    setReady(false);
    setMessage("Starting camera...");

    (async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        if (!cancelled) {
          setReady(true);
          setMessage("Look straight at the camera and click Capture.");
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setMessage("Could not start the camera or load face models.");
      }
    })();

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open]);

  const capture = async () => {
    setBusy(true);
    try {
      const faces = await faceapi
        .detectAllFaces(videoRef.current, new faceapi.TinyFaceDetectorOptions({ inputSize: 416 }))
        .withFaceLandmarks()
        .withFaceDescriptors();
      if (faces.length !== 1) {
        setMessage(faces.length ? "Only one face should be visible." : "No face detected. Try again.");
      } else {
        onCapture(Array.from(faces[0].descriptor));
        setOpen(false);
        setMessage("Face captured. Click Save to store it.");
      }
    } catch (err) {
      console.error(err);
      setMessage("Face capture failed. Try again.");
    }
    setBusy(false);
  };

  return (
    <div className="my-3">
      <button
        type="button"
        onClick={() => {
          if (open) setMessage("");
          setOpen(!open);
        }}
        className="w-full py-2 rounded-lg border border-orange-400 bg-orange-50 text-blue-800 font-semibold"
      >
        {open ? "Close Camera" : "Register Face"}
      </button>

      {open && (
        <div className="mt-2">
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-40 bg-gray-900 rounded-lg object-cover scale-x-[-1]" />
          <button
            type="button"
            disabled={!ready || busy}
            onClick={capture}
            className="mt-2 w-full py-2 rounded-lg bg-blue-600 text-white font-semibold disabled:opacity-50"
          >
            {busy ? "Please wait..." : "Capture"}
          </button>
        </div>
      )}

      {message && <p className="text-sm text-gray-600 mt-1">{message}</p>}
    </div>
  );
}

export default FaceCapture;