import Link from "next/link";
import { PROFILE_LINKS } from "@/lib/profile-links";
import { EMAIL } from "@/lib/site-facts";
import { BostonTime } from "./boston-time";
import { CopyEmailButton } from "./copy-email-button";

const linkCls =
  "inline-flex min-h-11 items-center text-ink underline decoration-rule-strong decoration-1 underline-offset-4 transition-colors duration-150 hover:decoration-estimate";

export function SiteFooter() {
  return (
    <footer className="site-footer mt-auto border-t border-rule">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-5 pt-10 pb-12 sm:px-8 md:grid-cols-[1.2fr_1fr_1fr] lg:px-12">
        <div>
          <p className="text-[18px] font-bold tracking-[-0.01em] text-ink">Lokesh Addagiri</p>
          <p className="mt-2 max-w-[34ch] font-serif text-[17px] leading-relaxed text-graphite">
            Data science and business at Northeastern. Every project number links to its report.
          </p>
        </div>
        <nav aria-label="Elsewhere">
          <ul className="flex flex-col">
            <li>
              <a className={linkCls} href={`mailto:${EMAIL}`}>
                {EMAIL}
              </a>
            </li>
            <li>
              <CopyEmailButton email={EMAIL} className={`${linkCls} cursor-pointer`}>
                Copy email address
              </CopyEmailButton>
            </li>
            <li>
              <a className={linkCls} href={PROFILE_LINKS.linkedin} target="_blank" rel="noopener noreferrer">
                LinkedIn<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li>
              <a className={linkCls} href={PROFILE_LINKS.github} target="_blank" rel="noopener noreferrer">
                GitHub<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </nav>
        <div className="flex flex-col gap-3 text-[15px] text-graphite">
          <BostonTime />
          <p className="keyboard-only">
            Press <kbd className="rounded-md border border-rule px-1.5 py-px font-sans text-[13px] text-ink">Ctrl K</kbd>{" "}
            or <kbd className="rounded-md border border-rule px-1.5 py-px font-sans text-[13px] text-ink">/</kbd> to search
            everything.
          </p>
          <p>
            <Link className={linkCls} href="/coursework">
              The coursework archive
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
