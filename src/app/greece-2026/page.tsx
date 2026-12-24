import { GreeceAcademics } from "@/components/greece-2026/greece-academics";
import { GreeceGallery } from "@/components/greece-2026/greece-gallery";
import { GreeceParthenon } from "@/components/greece-2026/greece-parthenon";
import { GreecePlaces } from "@/components/greece-2026/greece-places";
import { GreeceTimeline } from "@/components/greece-2026/greece-timeline";
import { ChapterField } from "@/components/v4/chapters/field/chapter-field";
import "@/components/greece-2026/greece-2026.css";

/**
 * The global header and footer frame this page (root layout). The trip desk
 * from the home page opens it: the folded map, the pencil drawing all ten
 * flights as you scroll, and the flight log under it.
 */
export default function Greece2026Page() {
  return (
    <main className="gr-page">
      <ChapterField variant="trip" />
      <GreeceAcademics />
      <GreeceParthenon />
      <GreeceGallery />
      <GreeceTimeline />
      <GreecePlaces />
    </main>
  );
}
