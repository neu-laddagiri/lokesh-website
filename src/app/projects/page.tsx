import { ProjectIndex } from "@/components/projects/project-index";
import { CASE_ENTRIES, CASE_FILTERS } from "@/lib/project-cases";

/**
 * Every project in src/lib/projects.ts, plus the two course studies that live
 * on their course pages (DS 3000 referees, CS 3200 Rate Shifts). The header
 * and footer come from the root layout.
 */
export default function ProjectsPage() {
  return (
    <main className="pj">
      <header className="wrap pj-head">
        <h1 className="pj-title">{CASE_ENTRIES.length} projects, each with its numbers and where they come from</h1>
        <p className="pj-lede">
          Analyses, consulting work, and apps. Each title says what the work found or what I built. The figure beside
          it shows the numbers, and the links go to the reports, the code, and the live apps.
        </p>
      </header>
      <div className="wrap pj-body">
        <ProjectIndex entries={CASE_ENTRIES} filters={CASE_FILTERS} />
      </div>
    </main>
  );
}
