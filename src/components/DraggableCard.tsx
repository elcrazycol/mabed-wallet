import { useRef, type PointerEvent, type ReactNode } from "react";

/**
 * A balance card that can be pulled around with a finger and springs back.
 * Horizontal intent is captured; vertical swipes still scroll the page
 * because touch-action is pan-y.
 */
export function DraggableCard({
  label,
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef({
    active: false,
    startX: 0,
    startY: 0,
    pointerId: -1,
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
      pointerId: event.pointerId,
    };
    el.setPointerCapture(event.pointerId);
    el.classList.add("is-dragging");
    el.classList.remove("is-returning");
    el.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1.015)";
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const el = ref.current;
    const state = drag.current;
    if (!el || !state.active || event.pointerId !== state.pointerId) return;

    const rawX = event.clientX - state.startX;
    const rawY = event.clientY - state.startY;
    const maxX = el.offsetWidth * 0.42;
    const dx = Math.max(-maxX, Math.min(maxX, rawX));
    const dy = Math.max(-16, Math.min(16, rawY * 0.12));
    const rotate = Math.max(-7, Math.min(7, dx * 0.04));

    el.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rotate}deg) scale(1.015)`;
  };

  const release = (event: PointerEvent<HTMLElement>) => {
    const el = ref.current;
    const state = drag.current;
    if (!el || !state.active) return;
    state.active = false;
    try {
      el.releasePointerCapture(state.pointerId);
    } catch {
      // The pointer may already be gone.
    }
    el.classList.remove("is-dragging");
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
