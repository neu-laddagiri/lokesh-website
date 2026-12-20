import { SplitWords } from "@/components/motion/split-words";

/**
 * A Greece section head in the site's pattern (globals.css .section-head):
 * an ink rule, the title on the section scale, and an optional intro beside
 * it. The title's words rise once, like the home page's.
 */
export function GreeceSectionHead({
  id,
  title,
  intro,
}: {
  id: string;
  title: string;
  intro?: React.ReactNode;
}) {
  return (
    <header className="section-head">
      <SplitWords as="h2" id={id} text={title} className="section-title" />
      {intro ? <div className="section-intro">{intro}</div> : null}
    </header>
  );
}
