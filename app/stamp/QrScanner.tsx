"use client";

import { useEffect, useRef, useState } from "react";
import type { Strings } from "@/lib/i18n";
import "./scan-qr.css";

type Detector = {
  detect: (source: CanvasImageSource) => Promise<Array<{ rawValue?: string }>>;
};
type DetectorCtor = new (options: { formats: string[] }) => Detector;
type JsQr = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
) => { data: string } | null;

/**
 * Full-screen camera QR scanner. Uses the phone's built-in BarcodeDetector
 * when it exists (Chrome on Android), otherwise jsQR (iPhone Safari etc.).
 */
export default function QrScanner({
  labels,
  onResult,
  onClose,
}: {
  labels: Pick<
    Strings,
    | "scanTitle"
    | "scanSub"
    | "scanCancel"
    | "scanInvalid"
    | "scanCameraError"
    | "scanSecure"
  >;
  /** Return true when the scanned text is accepted and the scanner can close. */
  onResult: (text: string) => boolean;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onResultRef = useRef(onResult);
  const onCloseRef = useRef(onClose);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    onResultRef.current = onResult;
    onCloseRef.current = onClose;
  }, [onResult, onClose]);

  useEffect(() => {
    let stopped = false;
    let timer = 0;
    let stream: MediaStream | null = null;

    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      if (stream) stream.getTracks().forEach((track) => track.stop());
      const video = videoRef.current;
      if (video) video.srcObject = null;
    };

    const start = async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError(labels.scanSecure);
        return;
      }

      let media: MediaStream;
      try {
        media = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
      } catch {
        if (!stopped) setError(labels.scanCameraError);
        return;
      }
      if (stopped) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = media;

      const video = videoRef.current;
      if (!video) return;
      video.srcObject = media;
      try {
        await video.play();
      } catch {
        /* muted inline video normally plays; the loop waits for frames anyway */
      }

      const Ctor = (
        window as unknown as { BarcodeDetector?: DetectorCtor }
      ).BarcodeDetector;
      let detector: Detector | null = null;
      if (Ctor) {
        try {
          detector = new Ctor({ formats: ["qr_code"] });
        } catch {
          detector = null;
        }
      }

      let jsQR: JsQr | null = null;
      if (!detector) {
        try {
          const mod = await import("jsqr");
          jsQR = mod.default;
        } catch {
          if (!stopped) setError(labels.scanCameraError);
          return;
        }
      }

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });

      const tick = async () => {
        if (stopped) return;
        if (video.readyState >= 2 && video.videoWidth > 0) {
          let text = "";
          try {
            if (detector) {
              const codes = await detector.detect(video);
              if (codes.length > 0) text = codes[0]?.rawValue ?? "";
            } else if (jsQR && ctx) {
              const scale = Math.min(
                1,
                640 / Math.max(video.videoWidth, video.videoHeight),
              );
              canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
              canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const found = jsQR(image.data, image.width, image.height);
              if (found?.data) text = found.data;
            }
          } catch {
            /* frame not ready yet */
          }

          if (text) {
            if (onResultRef.current(text)) {
              stop();
              return;
            }
            setInvalid(true);
            timer = window.setTimeout(() => {
              setInvalid(false);
              void tick();
            }, 1600);
            return;
          }
        }
        timer = window.setTimeout(() => void tick(), 160);
      };
      void tick();
    };

    void start();
    return stop;
  }, [labels.scanCameraError, labels.scanSecure]);

  return (
    <div
      className="vr-scanner"
      role="dialog"
      aria-modal="true"
      aria-label={labels.scanTitle}
    >
      <div className="vr-scanner__stage">
        {error ? (
          <div className="vr-scanner__msg">
            <p className="vr-scanner__sub">{error}</p>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              className="vr-scanner__video"
              muted
              playsInline
              autoPlay
            />
            <div className="vr-scanner__frame" aria-hidden="true">
              <span className="vr-scanner__line" />
            </div>
          </>
        )}
      </div>
      <div className="vr-scanner__bar">
        <p className="vr-scanner__title">{labels.scanTitle}</p>
        <p className="vr-scanner__sub" role={invalid ? "alert" : undefined}>
          {invalid ? labels.scanInvalid : labels.scanSub}
        </p>
        <button
          type="button"
          className="vr-scanner__cancel"
          onClick={onClose}
        >
          {labels.scanCancel}
        </button>
      </div>
    </div>
  );
}
