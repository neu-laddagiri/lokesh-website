"use client";

import { useSyncExternalStore } from "react";
import type { Role } from "./badge-data";
import { Arrow } from "@/components/v4/shell/arrow";

const NARROW = "(max-width: 760px)";

/** Phones lay the rule down the page, newest at the top, the way the resume reads. */
export function useNarrow() {
  return useSyncExternalStore(
    (cb) => {
      const q = matchMedia(NARROW);
      q.addEventListener("change", cb);
      return () => q.removeEventListener("change", cb);
    },
    () => matchMedia(NARROW).matches,
    () => false,
  );
}

/** What I did in a role: its band, period, place and points, and a link where there is one. */
export function RoleDetail({ role, id, off = false }: { role: Role; id?: string; /** Not the one shown: it only keeps its room. */ off?: boolean }) {
  return (
    <div className="bdg-detail" id={id} data-off={off || undefined}>
      <p className="bdg-detail__kicker">
        {role.band} / {role.period}
      </p>
      <p className="bdg-detail__role">{role.role}</p>
      <p className="bdg-detail__org">
        {role.org}, {role.location}
      </p>
      <ul className="bdg-detail__points">
        {role.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {role.href ? (
        <a className="bdg-detail__link" href={role.href}>
          {role.linkLabel ?? "Read more"} <Arrow to="out" />
        </a>
      ) : null}
    </div>
  );
}
