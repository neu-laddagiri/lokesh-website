import "./key-figures.css";
import { CountUp } from "@/components/motion/count-up";

export type KeyFigure = { value: string | number; label: string; decimals?: number };

/** "About 2,633": the word stands small before its number. */
const WORD = /^(About|Over|Under) (.+)$/;

function Value({ figure: { value, decimals }, count }: { figure: KeyFigure; count: boolean }) {
  if (typeof value === "number") return count ? <CountUp value={value} decimals={decimals} /> : value.toLocaleString("en-US");
  const [, word, rest] = value.match(WORD) ?? [];
  if (rest)
    return (
      <>
        <small>{word}</small> {rest}
      </>
    );
  return count && /^\d[\d,]*$/.test(value) ? <CountUp value={Number(value.replace(/,/g, ""))} /> : value;
}

/** The numbers of a piece of work: the first one big, the others after it. `count` lets plain ones count up in view. */
export function KeyFigures({ items, count = false, className }: { items: readonly KeyFigure[]; count?: boolean; className?: string }) {
  return (
    <div className={className ? `kf-box ${className}` : "kf-box"}>
      <dl className="kf">
        {items.map((figure) => (
          <div key={figure.label}>
            <dt>{figure.label}</dt>
            <dd>
              <Value figure={figure} count={count} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
