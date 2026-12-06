import { useEffect, useRef, useState } from "react";

interface Bar {
  top: number;
  height: number;
  right: number;
}

export function ScrollIndicator() {
  const [bar, setBar] = useState<Bar>();
  const [visible, setVisible] = useState(false);
  const frameRef = useRef<number | undefined>(undefined);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const measure = (target: EventTarget | null) => {
      const element =
        target instanceof Element ? target : document.scrollingElement;
      if (!(element instanceof HTMLElement)) return;

      const isRoot = element === document.scrollingElement;
      const clientHeight = isRoot ? window.innerHeight : element.clientHeight;
      if (clientHeight < 40 || element.scrollHeight <= clientHeight + 1) {
        setVisible(false);
        return;
      }

      const rect = isRoot
        ? {
            top: 0,
            bottom: window.innerHeight,
            right: window.innerWidth,
          }
        : element.getBoundingClientRect();
      const top = Math.max(2, rect.top + 2);
      let bottom = Math.min(window.innerHeight - 2, rect.bottom - 2);
      if (isRoot) {
        const nav = document.querySelector<HTMLElement>(".bottom-nav");
        if (nav && getComputedStyle(nav).display !== "none") {
          bottom = Math.min(bottom, nav.getBoundingClientRect().top - 4);
        }
      }
      const track = bottom - top;
      if (track < 40) {
        setVisible(false);
        return;
      }

      const thumb = Math.max(
        28,
        (clientHeight / element.scrollHeight) * track,
      );
      const scrollTop = isRoot ? window.scrollY : element.scrollTop;
      const maxScroll = element.scrollHeight - clientHeight;
      const progress =
        maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;

      setBar({
        top: top + progress * (track - thumb),
        height: thumb,
        right: Math.max(3, window.innerWidth - rect.right + 3),
      });
      setVisible(true);
    };

    const onScroll = (event: Event) => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = window.requestAnimationFrame(() => {
        measure(event.target);
      });
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setVisible(false), 950);
    };

    const onResize = () => setVisible(false);

    document.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!bar) return null;

  return (
    <div
      className={`scroll-indicator ${visible ? "is-visible" : ""}`}
      style={{ top: bar.top, height: bar.height, right: bar.right }}
      aria-hidden="true"
    />
  );
}
