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
  sendingLabel,
  disabled = false,
  onConfirm,
}: {
  label: string;
  sendingLabel: string;
  disabled?: boolean;
  onConfirm(): Promise<void>;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const startRef = useRef(0);
  const triggeredRef = useRef(false);
  const [max, setMax] = useState(0);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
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
    if (!busy) setOffset(0);
  }, [busy]);

  const trigger = async () => {
    if (busy || disabled || triggeredRef.current) return;
    triggeredRef.current = true;
    setOffset(max);
    setBusy(true);
    try {
      navigator.vibrate?.(12);
    } catch {
      // Vibration is best-effort.
    }
    try {
      await onConfirm();
    } catch {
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
    setDragging(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging || busy) return;
    const next = Math.min(max, Math.max(0, event.clientX - startRef.current));
    setOffset(next);
    if (max > 0 && next >= max * 0.9) void trigger();
  };

  const onPointerUp = () => {
    setDragging(false);
    if (!triggeredRef.current) setOffset(0);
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
      const next = Math.min(max, offset + max * 0.2);
      setOffset(next);
      if (next >= max * 0.9) void trigger();
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setOffset(0);
    }
  };

  return (
    <div
      ref={trackRef}
      className={`slide ${dragging ? "is-dragging" : ""} ${busy ? "is-busy" : ""}`}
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
        style={{ width: `${Math.min(100, ((offset + 54) / Math.max(1, max + 54)) * 100)}%` }}
      />
      <span className="slide__label">{busy ? sendingLabel : label}</span>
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
