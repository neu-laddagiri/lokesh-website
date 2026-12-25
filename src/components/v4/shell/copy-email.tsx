"use client";

import { useEffect, useRef, useState } from "react";
import { EMAIL } from "@/lib/site-facts";
import { Swap, Tick } from "./swap";

/** Copies the address, and says so on the button itself. Where the clipboard is closed, it opens a new email instead. */
export function CopyEmail({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
    }
  };

  return (
    <button type="button" className={className} onClick={copy}>
      <Swap
        on={copied}
        a="Copy email"
        b={
          <>
            <Tick /> Copied
          </>
        }
      />
      <span role="status" className="sr-only">
        {copied ? "Email address copied" : ""}
      </span>
    </button>
  );
}
