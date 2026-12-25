import { GreeceAcademics } from "@/components/greece-2026/greece-academics";
import { GreeceGallery } from "@/components/greece-2026/greece-gallery";
import { GreeceParthenon } from "@/components/greece-2026/greece-parthenon";
import { GreecePlaces } from "@/components/greece-2026/greece-places";
import { GreeceWeeks } from "@/components/greece-2026/greece-weeks";
import { ChapterField } from "@/components/v4/chapters/field/chapter-field";
import "@/components/greece-2026/greece-2026.css";
import "@/components/greece-2026/greece-light.css";

/**
 * The global header and footer frame this page (root layout). The trip desk
 * from the home page opens it: the folded map, the pencil drawing all ten
 * flights as you scroll, and the flight log under it. After the Parthenon's last
 * evening the page goes on into the night: gold, low sun, dusk (greece-light.css).
 */
export default function Greece2026Page() {
  return (
    <main className="gr-page">
      <ChapterField variant="trip" />
      <GreeceAcademics />
      <GreeceParthenon />
      <div className="gr-hour" data-hour="gold">
        <GreeceGallery />
      </div>
      <div className="gr-hour" data-hour="low">
        <GreeceWeeks />
      </div>
      <div className="gr-hour" data-hour="dusk">
        <GreecePlaces />
      </div>
    </main>
  );
}
