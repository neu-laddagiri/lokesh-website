import { ProjectIndex } from "@/components/projects/project-index";
import { ChapterDeck } from "@/components/v4/chapters/deck/chapter-deck";
import { CASE_ENTRIES, CASE_FILTERS } from "@/lib/project-cases";

/**
 * Every project in src/lib/projects.ts, plus the two course studies that live
 * on their course pages (DS 3000 referees, CS 3200 Rate Shifts). The page opens
 * on the v4 deck (the same cards as the home page, with its headline as the
 * page title); the index under it has each project's figure and links. The
 * header and footer come from the root layout.
 */
export default function ProjectsPage() {
  return (
    <main className="pj">
      <ChapterDeck heading="h1" />
      <section className="wrap pj-body pj-detail" aria-labelledby="pj-detail-title">
        <header className="pj-head">
          <p className="pj-kicker">Projects / In detail</p>
          <h2 id="pj-detail-title" className="pj-title">
            Each one with its figure and its sources
          </h2>
          <p className="pj-lede">
            Each title says what the work found or what I built. The figure beside it shows the numbers, and the
            links go to the reports, the code, and the live apps.
          </p>
        </header>
        <ProjectIndex entries={CASE_ENTRIES} filters={CASE_FILTERS} />
      </section>
    </main>
  );
}
