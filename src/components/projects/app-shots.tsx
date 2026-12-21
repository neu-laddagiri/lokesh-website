import Image from "next/image";
import { FigureFrame } from "./figure-frame";

/**
 * Two phone screenshots of the public CardEdge app (cardedge-five.vercel.app),
 * captured at 390 px wide on one run of the demo's own spot: 5 and 4 of
 * hearts on a K, 7 of hearts and 2 of clubs flop, $10 to call into $30. The
 * app has no light theme, so these are its real dark screens. The numbers in
 * the caption are the ones on these two screens; another run differs.
 */
export function CardEdgeShots() {
  return (
    <FigureFrame
      title="In the live app, the same spot is a call"
      sub="Two screens from one run of CardEdge on a phone: a flush draw after the flop against one unknown hand, with $10 to call into a $30 pot."
      caption="Left, the hand screen: the pot, the estimated equity, and the move. Right, the odds screen behind it: this run estimated 46.6% equity, plus or minus 1.5 percentage points at 95%, which clears the 25.0% break-even, so the app recommends a call. Each run differs."
      source={
        <>
          Try it on your phone:{" "}
          <a href="https://cardedge-five.vercel.app" target="_blank" rel="noopener noreferrer">
            the live app<span className="sr-only"> (opens in a new tab)</span>
          </a>
          .
        </>
      }
    >
      <div className="pj-shots">
        <Image
          className="pj-shot"
          src="/images/projects/cardedge/cardedge-spot.webp"
          width={560}
          height={1212}
          sizes="(max-width: 640px) 46vw, 280px"
          alt="CardEdge's poker screen on a phone: pot $30 with $10 to call, equity 46.6%, move Call, and the flop of king of hearts, seven of hearts, and two of clubs on the table."
        />
        <Image
          className="pj-shot"
          src="/images/projects/cardedge/cardedge-decision.webp"
          width={560}
          height={1212}
          sizes="(max-width: 640px) 46vw, 280px"
          alt="CardEdge's odds screen: a Monte Carlo equity estimate of 46.6% with a 95% interval of plus or minus 1.5 percentage points, and the recommendation Call, because 46.6% clears the 25.0% break-even threshold."
        />
      </div>
    </FigureFrame>
  );
}
