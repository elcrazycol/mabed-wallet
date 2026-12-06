import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { IconChevron } from "./icons.tsx";
import { Spinner } from "./ui.tsx";

export function SlideToConfirm({
  label,
  releaseLabel,
  sendingLabel,
  tone = "brand",
  disabled = false,
  onConfirm,
}: {
  label: string;
  releaseLabel: string;
  sendingLabel: string;
  tone?: "brand" | "danger";
  disabled?: boolean;
  onConfirm(): Promise<void>;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const startRef = useRef(0);
  const offsetRef = useRef(0);
  const triggeredRef = useRef(false);
  const [max, setMax] = useState(0);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const update = () => setMax(Math.max(0, track.clientWidth - 62));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!busy) {
      offsetRef.current = 0;
      setOffset(0);
      setReady(false);
    }
  }, [busy]);

  const trigger = async () => {
    if (busy || disabled || triggeredRef.current) return;
    triggeredRef.current = true;
    offsetRef.current = max;
    setOffset(max);
    setReady(false);
    setBusy(true);
    try {
      navigator.vibrate?.(12);
    } catch {
      // Vibration is best-effort.
    }
    try {
      await onConfirm();
    } catch {
      offsetRef.current = 0;
      setOffset(0);
      triggeredRef.current = false;
    } finally {
      setBusy(false);
    }
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (busy || disabled) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort; synthetic events may not support it.
    }
    startRef.current = event.clientX - offset;
    offsetRef.current = offset;
    setDragging(true);
    setReady(false);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging || busy) return;
    const next = Math.min(max, Math.max(0, event.clientX - startRef.current));
    offsetRef.current = next;
    setOffset(next);
    setReady(max > 0 && next >= max * 0.9);
  };

  const onPointerUp = () => {
    setDragging(false);
    setReady(false);
    if (triggeredRef.current) return;
    if (max > 0 && offsetRef.current >= max * 0.9) {
      void trigger();
      return;
    }
    offsetRef.current = 0;
    setOffset(0);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled || busy) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void trigger();
      return;
    }
    if (event.key === "ArrowRight" && max > 0) {
      event.preventDefault();
      const next = Math.min(max, offsetRef.current + max * 0.2);
      offsetRef.current = next;
      setOffset(next);
      setReady(next >= max * 0.9);
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      offsetRef.current = 0;
      setOffset(0);
      setReady(false);
    }
  };

  return (
    <div
      ref={trackRef}
      className={`slide slide--${tone} ${
        dragging ? "is-dragging" : ""
      } ${ready ? "is-ready" : ""} ${busy ? "is-busy" : ""}`}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={busy ? 100 : max > 0 ? Math.round((offset / max) * 100) : 0}
      aria-disabled={disabled || busy}
      onKeyDown={onKeyDown}
    >
      <span
        className="slide__fill"
        style={{ width: offset === 0 ? 0 : offset + 4 }}
      />
      <span
        className={`slide__label ${!dragging && !ready && !busy ? "is-visible" : ""}`}
      >
        {label}
      </span>
      <span
        className={`slide__label slide__label--release ${
          ready && !busy ? "is-visible" : ""
        }`}
      >
        {releaseLabel}
      </span>
      <span
        className={`slide__label slide__label--busy ${busy ? "is-visible" : ""}`}
      >
        {sendingLabel}
      </span>
      <div
        className="slide__knob"
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {busy ? <Spinner size={18} /> : <IconChevron size={22} />}
      </div>
    </div>
  );
}
