import { greecePlaces } from "@/lib/greece-2026";
import { PlacesTable } from "./places-table";
import { GreeceSectionHead } from "./section-label";
import "./greece-places.css";

/** Nine places on four card reliefs: pick one and the camera flies there. Without scripts it is a list with its notes. */
export function GreecePlaces() {
  return (
    <section id="places" className="wrap section-pad scroll-mt-24" aria-labelledby="places-title">
      <GreeceSectionHead id="places-title" title="Places worth the trip" intro="Athens, Santorini, Crete and Rome in layers of card, cut from real elevation data. Pick a place to go there." />
      <PlacesTable places={greecePlaces} />
      <p className="pl-credit">Elevation: EU-DEM, produced using Copernicus data and information funded by the European Union.</p>
    </section>
  );
}
