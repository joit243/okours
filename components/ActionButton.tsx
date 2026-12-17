"use client";

import { useState } from "react";

type Props = { idle: string; done: string; className?: string };

// Bouton à deux états. L'état reste local tant que la persistance n'est pas branchée.
export function ActionButton({ idle, done, className = "btn primary" }: Props) {
  const [on, setOn] = useState(false);
  return (
    <button type="button" className={on ? "btn on" : className} aria-pressed={on} onClick={() => setOn(!on)}>
      {on ? done : idle}
    </button>
  );
}
