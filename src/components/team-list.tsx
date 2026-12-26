import { Arrow } from "@/components/v4/shell/arrow";
import { linkedinUrl, type Teammate } from "@/lib/teams";
import "./team-list.css";

/** The people on a project. A name with a public page links to it and says where it goes. */
export function TeamList({ members }: { members: readonly Teammate[] }) {
  return (
    <ul className="team">
      {members.map((m) => {
        const page = m.linkedin ? { href: linkedinUrl(m.linkedin), label: "LinkedIn" } : m.link;
        return (
          <li key={m.name}>
            {page ? (
              <a href={page.href} target="_blank" rel="noopener noreferrer">
                <b>{m.name}</b>
                <span>
                  {page.label} <Arrow to="out" />
                </span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <b>{m.name}</b>
            )}
          </li>
        );
      })}
    </ul>
  );
}
