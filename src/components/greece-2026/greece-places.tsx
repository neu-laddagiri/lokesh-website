import { greecePlaces } from "@/lib/greece-2026";
import { GreeceSectionHead } from "./section-label";

/** Places as a list under hairlines, not a grid of cards. */
export function GreecePlaces() {
  return (
    <section id="places" className="wrap section-pad scroll-mt-24" aria-labelledby="places-title">
      <GreeceSectionHead id="places-title" title="Where the time actually went" />

      <ul className="gr-places">
        {greecePlaces.map((place) => (
          <li key={place.id} className="gr-place">
            <h3 className="gr-place__name">{place.name}</h3>
            <p className="gr-place__region">{place.region}</p>
            <p className="gr-place__note">{place.note}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
