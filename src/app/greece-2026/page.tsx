import { GreeceAcademics } from "@/components/greece-2026/greece-academics";
import { GreeceGallery } from "@/components/greece-2026/greece-gallery";
import { GreecePlaces } from "@/components/greece-2026/greece-places";
import { GreeceRouteHero } from "@/components/greece-2026/greece-route-hero";
import { GreeceTimeline } from "@/components/greece-2026/greece-timeline";
import "@/components/greece-2026/greece-2026.css";

/** The global header and footer frame this page (root layout). */
export default function Greece2026Page() {
  return (
    <main className="gr-page">
      <GreeceRouteHero />
      <GreeceAcademics />
      <GreeceGallery />
      <GreeceTimeline />
      <GreecePlaces />
    </main>
  );
}
