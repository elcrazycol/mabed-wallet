import { useRef, type PointerEvent, type ReactNode } from "react";

type SwipeIntent = "up" | "down" | null;

const HIGHLIGHT_THRESHOLD = 56;
const TRIGGER_THRESHOLD = 92;
const MAX_Y = 112;

function vibrate(pattern: number) {
  const api = navigator as Navigator & {
    vibrate?: (pattern: number | number[]) => boolean;
  };
  api.vibrate?.(pattern);
}

/**
 * A balance card that follows the finger. Horizontal movement is a playful
 * spring-return drag; vertical movement is a swipe gesture. Crossing the
 * highlight threshold lights up the target action and gives a short haptic
 * tick; releasing past the trigger threshold commits the action.
 */
export function DraggableCard({
  label,
  children,
  onIntentChange,
  onSwipeUp,
  onSwipeDown,
}: {
  label?: string;
  children: ReactNode;
  onIntentChange?: (intent: SwipeIntent) => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    pointerId: -1,
    intent: null as SwipeIntent,
  });
  const resetTimer = useRef<number | undefined>(undefined);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    if (resetTimer.current) window.clearTimeout(resetTimer.current);
    drag.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      pointerId: event.pointerId,
      intent: null,
    };
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events have no active pointer to capture.
    }
    el.classList.add("is-dragging");
    el.classList.remove("is-returning");
    el.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1.015)";
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const el = ref.current;
    const state = drag.current;
    if (!el || !state.active || event.pointerId !== state.pointerId) return;

    state.lastX = event.clientX;
    state.lastY = event.clientY;
    const rawX = event.clientX - state.startX;
    const rawY = event.clientY - state.startY;
    const vertical = Math.abs(rawY) > Math.abs(rawX) * 1.05;

    let intent: SwipeIntent = null;
    if (vertical && rawY <= -HIGHLIGHT_THRESHOLD) intent = "up";
    if (vertical && rawY >= HIGHLIGHT_THRESHOLD) intent = "down";
    if (intent !== state.intent) {
      state.intent = intent;
      onIntentChange?.(intent);
      if (intent) vibrate(8);
    }

    const maxX = el.offsetWidth * 0.42;
    const dx = vertical ? rawX * 0.12 : Math.max(-maxX, Math.min(maxX, rawX));
    const dy = vertical
      ? Math.max(-MAX_Y, Math.min(MAX_Y, rawY))
      : Math.max(-16, Math.min(16, rawY * 0.12));
    const rotate = vertical ? 0 : Math.max(-7, Math.min(7, dx * 0.04));

    el.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rotate}deg) scale(1.015)`;
  };

  const release = () => {
    const el = ref.current;
    const state = drag.current;
    if (!el || !state.active) return;
    state.active = false;
    try {
      el.releasePointerCapture(state.pointerId);
    } catch {
      // The pointer may already be gone.
    }

    const rawY = state.lastY - state.startY;
    const triggered =
      state.intent === "up" && rawY <= -TRIGGER_THRESHOLD
        ? "up"
        : state.intent === "down" && rawY >= TRIGGER_THRESHOLD
          ? "down"
          : null;

    state.intent = null;
    onIntentChange?.(null);
    el.classList.remove("is-dragging");

    if (triggered) {
      vibrate(18);
      if (triggered === "up") onSwipeUp?.();
      else onSwipeDown?.();
      return;
    }

    el.classList.add("is-returning");
    // Flush the transition before changing the transform, otherwise the
    // browser applies the return in the same frame and it snaps.
    void el.offsetWidth;
    el.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1)";
    resetTimer.current = window.setTimeout(() => {
      el.classList.remove("is-returning");
      el.style.transform = "";
    }, 560);
  };

  return (
    <section
      ref={ref}
      className="hero draggable-card"
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
    >
      {children}
    </section>
  );
}
