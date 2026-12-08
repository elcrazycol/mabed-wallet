import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import jsQR from "jsqr";

import { IconBack, IconQR, IconWarning } from "../components/icons.tsx";
import { Button } from "../components/ui.tsx";
import { parsePaymentTarget, routeForTarget } from "../core/links.ts";
import { useI18n } from "../i18n/index.tsx";

type ScanStatus = "starting" | "scanning" | "error";

export function Scan() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | undefined>(undefined);
  const frameRef = useRef<number | undefined>(undefined);
  const doneRef = useRef(false);
  const [status, setStatus] = useState<ScanStatus>("starting");
  const [error, setError] = useState<string>();
  const [manual, setManual] = useState("");

  const open = (raw: string) => {
    const target = parsePaymentTarget(raw);
    if (!target || doneRef.current) return false;
    doneRef.current = true;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    navigate(routeForTarget(target), { replace: true });
    return true;
  };

  useEffect(() => {
    let cancelled = false;
    let metadataTimer: number | undefined;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");

    const fail = (message: string) => {
      if (cancelled) return;
      setStatus("error");
      setError(message);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = undefined;
    };

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("error");
        setError(t("scan.cameraMissing"));
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (!video) return;
        video.srcObject = stream;
        const play = video.play();
        if (play) {
          await play.catch(() => fail(t("scan.cameraError")));
        }
        metadataTimer = window.setTimeout(() => {
          if (!cancelled && video.videoWidth === 0) {
            fail(t("scan.cameraError"));
          }
        }, 6000);
        setStatus("scanning");

        const tick = () => {
          if (cancelled || doneRef.current || !video) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            if (metadataTimer) {
              window.clearTimeout(metadataTimer);
              metadataTimer = undefined;
            }
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(image.data, image.width, image.height, {
                inversionAttempts: "dontInvert",
              });
              if (code?.data && open(code.data)) return;
            }
          }
          frameRef.current = window.requestAnimationFrame(tick);
        };
        frameRef.current = window.requestAnimationFrame(tick);
      } catch (cause) {
        if (cancelled) return;
        setStatus("error");
        const name = cause instanceof DOMException ? cause.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") {
          setError(t("scan.cameraDenied"));
        } else if (name === "NotFoundError" || name === "OverconstrainedError") {
          setError(t("scan.cameraMissing"));
        } else {
          setError(t("scan.cameraError"));
        }
      }
    };

    void start();
    return () => {
      cancelled = true;
      if (metadataTimer) window.clearTimeout(metadataTimer);
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = undefined;
      if (video) video.srcObject = null;
    };
    // The scanner runs once when the screen mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitManual = () => {
    if (!manual.trim()) return;
    if (!open(manual)) setError(t("scan.invalid"));
  };

  return (
    <div className="scan-page">
      <header className="scan-top">
        <button
          className="back-arrow"
          type="button"
          aria-label={t("common.back")}
          onClick={() => navigate(-1)}
        >
          <IconBack size={22} />
        </button>
        <span>{t("scan.title")}</span>
        <span />
      </header>

      <div className="scan-stage">
        {status !== "error" ? (
          <video
            ref={videoRef}
            className="scan-video"
            autoPlay
            muted
            playsInline
            onError={() => {
              setStatus("error");
              setError(t("scan.cameraError"));
            }}
          />
        ) : (
          <div className="scan-error">
            <span className="scan-error__icon">
              <IconWarning size={26} />
            </span>
            <strong>{t("scan.cameraTitle")}</strong>
            <p>{error}</p>
          </div>
        )}
        {status === "scanning" ? (
          <div className="scan-frame" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
        ) : null}
      </div>

      <div className="scan-help">
        <span className="scan-help__icon">
          <IconQR size={18} />
        </span>
        <span>
          <strong>{t("scan.hintTitle")}</strong>
          <small>{t("scan.hint")}</small>
        </span>
      </div>

      <div className="scan-manual">
        <span className="scan-manual__label">{t("scan.manualTitle")}</span>
        <div className="scan-manual__row">
          <input
            className="input"
            value={manual}
            onChange={(event) => {
              setManual(event.target.value);
              setError(undefined);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") submitManual();
            }}
            placeholder={t("scan.manualPlaceholder")}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
          />
          <Button
            variant="primary"
            size="sm"
            onClick={submitManual}
            disabled={!manual.trim()}
          >
            {t("scan.open")}
          </Button>
        </div>
        {error ? <p className="scan-manual__error">{error}</p> : null}
      </div>
    </div>
  );
}
