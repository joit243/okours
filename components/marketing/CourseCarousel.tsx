"use client";

import { useRef, type ReactNode } from "react";

/** Défilement horizontal avec boutons précédent / suivant. */
export function Carousel({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="ok-carousel" aria-label={label}>
      <div className="ok-carousel-nav">
        <button className="ok-round" onClick={() => move(-1)} aria-label="Précédent">←</button>
        <button className="ok-round" onClick={() => move(1)} aria-label="Suivant">→</button>
      </div>
      <div className="ok-carousel-track" ref={ref}>{children}</div>
    </div>
  );
}
