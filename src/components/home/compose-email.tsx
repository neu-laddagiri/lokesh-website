"use client";

import { LayoutGroup, motion } from "framer-motion";
import { useId, useState } from "react";
import { Magnetic } from "@/components/motion/magnetic";

/**
 * A two-click email: pick the role you're hiring for and the button opens
 * your mail app with the subject already written. No form, no backend.
 */
export function ComposeEmail({ email, roles, season }: { email: string; roles: readonly string[]; season: string }) {
  const options = [...roles, "Something else"];
  const [role, setRole] = useState(options[1] ?? options[0]);
  const name = useId();
  const subject =
    role === "Something else" ? "Hello from your website" : `${season} ${role} internship`;
  const href = `mailto:${email}?subject=${encodeURIComponent(subject)}`;

  return (
    <div className="compose">
      <fieldset className="compose-set">
        <legend className="compose-legend">What role are you hiring for?</legend>
        <LayoutGroup id="compose">
          <div className="compose-options">
            {options.map((option) => {
              const checked = option === role;
              return (
                <label key={option} className="compose-option" data-checked={checked || undefined}>
                  <input
                    type="radio"
                    name={name}
                    value={option}
                    checked={checked}
                    onChange={() => setRole(option)}
                    className="sr-only"
                  />
                  {checked ? (
                    <motion.span
                      layoutId="compose-pill"
                      className="compose-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  ) : null}
                  <span className="relative">{option}</span>
                </label>
              );
            })}
          </div>
        </LayoutGroup>
      </fieldset>
      <p className="compose-subject" aria-live="polite">
        <span className="text-graphite">Subject:</span> {subject}
      </p>
      <div className="hero-actions">
        <Magnetic>
          <a className="btn-primary press" href={href}>
            Write the email
          </a>
        </Magnetic>
      </div>
    </div>
  );
}
