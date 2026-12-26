import { ParthenonStory } from "@/components/v5/scenes/parthenon/parthenon-story";
import { BuiltToday } from "./built-today";
import { GreeceSectionHead } from "./section-label";

/** The Parthenon as a 1:200 model that goes up, comes down and is put back as the page scrolls. */
export function GreeceParthenon() {
  return (
    <section id="parthenon" className="scroll-mt-24" aria-labelledby="parthenon-title">
      <ParthenonStory>
        <GreeceSectionHead
          id="parthenon-title"
          title="The Parthenon, block by block"
          intro={<p>The temple over Athens as a model: how it went up, what 1687 did to it, and how I saw it.</p>}
        />
      </ParthenonStory>
      <BuiltToday />
    </section>
  );
}
