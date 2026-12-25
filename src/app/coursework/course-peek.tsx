"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { mountPeek } from "./peek";

/** The archive's list, whose titles bring up the course's object beside a mouse (peek.ts). */
export function CoursePeek({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => mountPeek(boxRef.current!, cardRef.current!), []);
  return (
    <div ref={boxRef}>
      {children}
      <div ref={cardRef} className="cw-peek" aria-hidden="true" />
    </div>
  );
}
