import { signed } from "@/lib/lab/findings";

/**
 * An interval chart drawn as inline SVG from data: one point estimate, its
 * interval, a dashed zero line, and a linear labeled axis. A server component:
 * the chart is in the HTML before any JavaScript runs. The one authored motion
 * (the interval drawing in) is CSS, in lab.css, with a reduced-motion path.
 *
 * Two layouts share the data. The wide one is for desktop; the narrow one has
 * fewer ticks and shorter labels so the text stays readable on a phone.
 */

type Domain = { min: number; max: number };

export type IntervalLabels = {
  /** Words above the zero line. */
  zero: string;
  /** Below the axis, left and right ends. */
  low: string;
  high: string;
};

type Variant = {
  key: "wide" | "narrow";
  width: number;
  /** Axis start and end, in viewBox units. */
  x0: number;
  x1: number;
  tickStep: number;
  zeroAnchor: "middle" | "end";
  labels: IntervalLabels;
};

const HEIGHT = 330;
const AXIS_Y = 210;
const CI_Y = 120;

const r1 = (value: number) => Math.round(value * 10) / 10;

function ticks(domain: Domain, step: number): number[] {
  const out: number[] = [];
  const count = Math.round((domain.max - domain.min) / step);
  for (let i = 0; i <= count; i += 1) {
    out.push(Math.round((domain.min + i * step) * 100) / 100);
  }
  return out;
}

type Props = {
  estimate: number;
  lo: number;
  hi: number;
  domain: Domain;
  level: number;
  /** "Home minus away, yellow cards per match" */
  axisTitle: string;
  /** Accessible name: what is measured. */
  title: string;
  /** Unit in the description, e.g. "cards per match". */
  unit: string;
  wide: IntervalLabels;
  narrow: IntervalLabels;
};

export function IntervalChart({
  estimate,
  lo,
  hi,
  domain,
  level,
  axisTitle,
  title,
  unit,
  wide,
  narrow,
}: Props) {
  const variants: Variant[] = [
    { key: "wide", width: 600, x0: 34, x1: 566, tickStep: 0.1, zeroAnchor: "middle", labels: wide },
    { key: "narrow", width: 342, x0: 24, x1: 318, tickStep: 0.2, zeroAnchor: "end", labels: narrow },
  ];
  const crosses = lo < 0 && hi > 0;
  const desc = `Point estimate ${signed(estimate)} ${unit} with a ${level} percent interval from ${signed(lo)} to ${signed(hi)}. ${
    crosses
      ? "The interval crosses zero, so the data cannot rule out no difference."
      : "The interval does not include zero."
  }`;

  return (
    <>
      {variants.map((v) => {
        const x = (value: number) =>
          r1(v.x0 + ((value - domain.min) / (domain.max - domain.min)) * (v.x1 - v.x0));
        const xe = x(estimate);
        const xl = x(lo);
        const xh = x(hi);
        const xz = x(0);
        const mid = r1((xl + xh) / 2);
        const id = `fig-${v.key}`;
        return (
          <svg
            key={v.key}
            className={`chart chart-${v.key}`}
            viewBox={`0 0 ${v.width} ${HEIGHT}`}
            role="img"
            aria-labelledby={`${id}-t ${id}-d`}
            focusable="false"
          >
            <title id={`${id}-t`}>{title}</title>
            <desc id={`${id}-d`}>{desc}</desc>
            <line x1={v.x0} x2={v.x1} y1={AXIS_Y} y2={AXIS_Y} className="axis" />
            {ticks(domain, v.tickStep).map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={AXIS_Y} y2={AXIS_Y + 6} className="tick" />
                <text x={x(t)} y={AXIS_Y + 24} textAnchor="middle" className="num">
                  {signed(t)}
                </text>
              </g>
            ))}
            <line x1={xz} x2={xz} y1={40} y2={AXIS_Y} className="zero" />
            <text x={xz} y={34} textAnchor={v.zeroAnchor} className="note">
              {v.labels.zero}
            </text>
            <g className="ci" style={{ transformOrigin: `${xe}px ${CI_Y}px` }}>
              <line x1={xl} x2={xh} y1={CI_Y} y2={CI_Y} className="ci-line" />
              <line x1={xl} x2={xl} y1={CI_Y - 12} y2={CI_Y + 12} className="ci-line" />
              <line x1={xh} x2={xh} y1={CI_Y - 12} y2={CI_Y + 12} className="ci-line" />
            </g>
            <circle
              cx={xe}
              cy={CI_Y}
              r={9.5}
              className="pt"
              style={{ transformOrigin: `${xe}px ${CI_Y}px` }}
            />
            <g className="lbl">
              <text x={xe} y={96} textAnchor="middle" className="est">
                {signed(estimate)}
              </text>
              <text x={xl} y={152} textAnchor="middle" className="num">
                {signed(lo)}
              </text>
              <text x={xh} y={152} textAnchor="middle" className="num">
                {signed(hi)}
              </text>
              <text x={mid} y={174} textAnchor="middle" className="note">
                {level}% interval
              </text>
            </g>
            <text x={v.x0} y={260} className="note">
              {v.labels.low}
            </text>
            <text x={v.x1} y={260} textAnchor="end" className="note">
              {v.labels.high}
            </text>
            <text x={r1((v.x0 + v.x1) / 2)} y={288} textAnchor="middle" className="axtitle">
              {axisTitle}
            </text>
          </svg>
        );
      })}
    </>
  );
}

/** The 190 by 34 interval sketch beside a finding. Decorative: the text beside it says the same. */
export function MiniInterval({
  estimate,
  lo,
  hi,
  domain,
}: {
  estimate: number;
  lo: number;
  hi: number;
  domain: Domain;
}) {
  const w = 190;
  const x = (value: number) => r1(((value - domain.min) / (domain.max - domain.min)) * w);
  return (
    <svg className="mini" viewBox={`0 0 ${w} 34`} aria-hidden="true" focusable="false">
      <line x1={0} x2={w} y1={22} y2={22} className="m-axis" />
      <line x1={x(0)} x2={x(0)} y1={6} y2={28} className="m-zero" />
      <line x1={x(lo)} x2={x(hi)} y1={14} y2={14} className="m-ci" />
      <circle cx={x(estimate)} cy={14} r={4} className="m-pt" />
      <text x={x(0)} y={33} textAnchor="middle" className="m-t">
        0
      </text>
    </svg>
  );
}

/** A 0 to 100 percent bar, for a share. The track is the whole scale. */
export function MiniShare({ share }: { share: number }) {
  const w = 190;
  return (
    <svg className="mini" viewBox={`0 0 ${w} 34`} aria-hidden="true" focusable="false">
      <line x1={0} x2={w} y1={22} y2={22} className="m-axis" />
      <rect x={0} y={10} width={w} height={8} className="m-track" />
      <rect x={0} y={10} width={r1(share * w)} height={8} className="m-fill" />
    </svg>
  );
}
