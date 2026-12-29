import { ProjectIndex } from "@/components/projects/project-index";
import { LaptopDesk } from "@/components/v5/laptop/laptop-desk";
import { CASE_ENTRIES, CASE_FILTERS } from "@/lib/project-cases";
import { JsonLd } from "@/components/json-ld";
import { pageData } from "@/lib/structured-data";

/**
 * Every project in src/lib/projects.ts, plus the two course studies that live
 * on their course pages (DS 3000 referees, CS 3200 Rate Shifts). The page opens
 * on his laptop (v5): the projects are on its screen, and its function keys
 * filter them by skill; the index under it has each project's figure and
 * links. The header and footer come from the root layout.
 */
export default function ProjectsPage() {
  return (
    <main className="pj">
      <LaptopDesk />
      <section className="wrap pj-body pj-detail" aria-labelledby="pj-detail-title">
        <header className="pj-head">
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
      <JsonLd data={pageData({ name: "Projects", path: "/projects" })} />
    </main>
  );
}
