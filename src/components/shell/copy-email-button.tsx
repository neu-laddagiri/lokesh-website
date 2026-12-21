"use client";

import { copyEmail } from "./toast";

export function CopyEmailButton({
  email,
  className = "",
  children,
}: {
  email: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <button type="button" onClick={() => void copyEmail(email)} className={className}>
      {children ?? "Copy email"}
    </button>
  );
}
