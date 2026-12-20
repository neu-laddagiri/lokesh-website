import { MiniInterval, MiniShare } from "@/components/lab/interval-chart";
import { REFEREE, REFEREE_AXIS, SEC } from "@/lib/lab/findings";

/**
 * STUB (helper C replaces this file): a small animated figure per finding,
 * shown in the floating preview on the home page and inline on phones.
 * ids: "cfpb" | "referee" | "rifflect" | "rate-shifts" | "sec"
 */
export function ExhibitPreview({ id }: { id: string }) {
  if (id === "referee")
    return <MiniInterval estimate={REFEREE.estimate} lo={REFEREE.lo} hi={REFEREE.hi} domain={REFEREE_AXIS} />;
  if (id === "sec") return <MiniShare share={SEC.r2} />;
  return <div className="h-[34px] w-[190px] rounded bg-paper-2" aria-hidden />;
}
