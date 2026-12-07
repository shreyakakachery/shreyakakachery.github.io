import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

interface BackdropProps {
  children?: ReactNode;
}

// Fixed night-time layer behind the timeline, with whatever is layered on it. It is clipped to the timeline section, so it never paints
// over the hero banner or the sections after it.
export default function Backdrop({ children }: BackdropProps) {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const section = layer?.parentElement;
    if (!layer || !section) return;

    let frame = 0;

    const clip = () => {
      frame = 0;
      const { top, bottom } = section.getBoundingClientRect();
      const height = window.innerHeight;
      const hiddenTop = Math.min(height, Math.max(0, top));
      const hiddenBottom = Math.min(height, Math.max(0, height - bottom));
      layer.style.clipPath = `inset(${hiddenTop}px 0 ${hiddenBottom}px 0)`;
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(clip);
    };

    clip();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div className="timeline__backdrop" ref={layerRef} aria-hidden="true">
      <div className="timeline__night" />
      {children}
    </div>
  );
}
