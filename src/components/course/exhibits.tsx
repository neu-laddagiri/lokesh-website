import type {
  BarExhibit,
  Exhibit,
  IntervalExhibit,
  LineExhibit,
  ProportionExhibit,
  ScatterExhibit,
  TableExhibit,
} from "@/lib/course-schema";

/**
 * Charts as data, drawn on the server as SVG and HTML. Each figure carries
 * data-reveal, so the global RevealObserver marks it data-in on first view and
 * CSS (course.css) grows the bars, draws the lines, and lands the points.
 * Without scripts, or with reduced motion, the final chart is simply there.
 */

const MINUS = "\u2212";

function num(value: number, digits?: number): string {
  const d = digits ?? (Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : value % 1 === 0 ? 0 : 2);
  const text = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  return value < 0 ? `${MINUS}${text}` : text;
}

function decimalsOf(values: readonly number[]): number {
  return values.reduce((m, v) => {
    const s = String(v);
    const i = s.indexOf(".");
    return Math.max(m, i < 0 ? 0 : s.length - i - 1);
  }, 0);
}

function Frame({
  exhibit,
  children,
  wide = false,
}: {
  exhibit: Exhibit;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <figure className={`exb ${wide ? "exb-wide" : ""}`} data-reveal="" data-kind={exhibit.kind}>
      <h3 className="exb-title">{exhibit.title}</h3>
      {exhibit.unit ? <p className="exb-unit">{exhibit.unit}</p> : null}
      <div role="img" aria-label={exhibit.alt} className="exb-body">
        {children}
      </div>
      {exhibit.caption ? <figcaption className="exb-caption">{exhibit.caption}</figcaption> : null}
    </figure>
  );
}

function Bars({ exhibit }: { exhibit: BarExhibit }) {
  const max = Math.max(...exhibit.series.map((s) => s.value), 0) || 1;
  const d = decimalsOf(exhibit.series.map((s) => s.value));
  return (
    <Frame exhibit={exhibit}>
      <ul className="exb-bars" aria-hidden>
        {exhibit.series.map((s, i) => (
          <li key={s.label} style={{ "--i": i } as React.CSSProperties}>
            <span className="exb-bar-label">{s.label}</span>
            <span className="exb-bar-track">
              <span className="exb-bar-fill" style={{ width: `${(s.value / max) * 100}%` }} />
            </span>
            <span className="exb-bar-value pnum">{num(s.value, d)}</span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

function Intervals({ exhibit }: { exhibit: IntervalExhibit }) {
  const ref = exhibit.reference;
  const lows = exhibit.rows.map((r) => r.low);
  const highs = exhibit.rows.map((r) => r.high);
  let lo = Math.min(...lows, ref ?? Infinity);
  let hi = Math.max(...highs, ref ?? -Infinity);
  const pad = (hi - lo) * 0.18 || 0.1;
  lo -= pad;
  hi += pad;
  const W = 560;
  const rowH = 64;
  const top = 28;
  const H = top + exhibit.rows.length * rowH + 30;
  const x = (v: number) => 20 + ((v - lo) / (hi - lo)) * (W - 40);
  const d = decimalsOf([...lows, ...highs, ...exhibit.rows.map((r) => r.estimate)]);
  return (
    <Frame exhibit={exhibit}>
      <svg viewBox={`0 0 ${W} ${H}`} className="exb-svg" aria-hidden focusable="false">
        <line x1={20} x2={W - 20} y1={H - 24} y2={H - 24} className="exb-axis" />
        {ref !== undefined ? (
          <>
            <line x1={x(ref)} x2={x(ref)} y1={10} y2={H - 24} className="exb-ref" />
            <text x={x(ref)} y={H - 6} textAnchor="middle" className="exb-text">
              {num(ref, d)}
            </text>
          </>
        ) : null}
        {exhibit.rows.map((r, i) => {
          const y = top + i * rowH + rowH / 2;
          const crosses = ref !== undefined && r.low < ref && r.high > ref;
          return (
            <g key={r.label} style={{ "--i": i } as React.CSSProperties}>
              {exhibit.rows.length > 1 ? (
                <text x={20} y={y - 18} className="exb-text">
                  {r.label}
                </text>
              ) : null}
              <g className="exb-ci" style={{ transformOrigin: `${x(r.estimate)}px ${y}px` }}>
                <line x1={x(r.low)} x2={x(r.high)} y1={y} y2={y} />
                <line x1={x(r.low)} x2={x(r.low)} y1={y - 9} y2={y + 9} />
                <line x1={x(r.high)} x2={x(r.high)} y1={y - 9} y2={y + 9} />
              </g>
              <circle cx={x(r.estimate)} cy={y} r={7} className="exb-pt" />
              <text x={x(r.estimate)} y={y - 16} textAnchor="middle" className="exb-est">
                {num(r.estimate, d)}
              </text>
              <text x={x(r.low)} y={y + 26} textAnchor="middle" className="exb-text">
                {num(r.low, d)}
              </text>
              <text x={x(r.high)} y={y + 26} textAnchor="middle" className="exb-text">
                {num(r.high, d)}
              </text>
              {crosses ? (
                <text x={W - 20} y={y - 18} textAnchor="end" className="exb-flag">
                  includes {Number.isInteger(ref) ? String(ref) : num(ref!, d)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

function Proportions({ exhibit }: { exhibit: ProportionExhibit }) {
  return (
    <Frame exhibit={exhibit}>
      <ul className="exb-props" aria-hidden>
        {exhibit.rows.map((r) => (
          <li key={r.label}>
            <p className="exb-prop-head">
              <span className="exb-prop-n pnum">
                {r.count} of {r.of}
              </span>{" "}
              {r.label}
            </p>
            <span className="exb-squares">
              {Array.from({ length: r.of }, (_, i) => (
                <span
                  key={i}
                  className={i < r.count ? "is-on" : undefined}
                  style={{ "--i": i } as React.CSSProperties}
                />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

function Lines({ exhibit }: { exhibit: LineExhibit }) {
  const W = 560;
  const H = 240;
  const pad = { l: 44, r: 16, t: 16, b: 36 };
  const all = exhibit.series.flatMap((s) => s.points);
  const xs = all.map((p, i) => (typeof p.x === "number" ? p.x : i));
  const categorical = all.some((p) => typeof p.x === "string");
  const labels = categorical ? exhibit.series[0]?.points.map((p) => String(p.x)) ?? [] : [];
  const xmin = categorical ? 0 : Math.min(...xs);
  const xmax = categorical ? Math.max(1, labels.length - 1) : Math.max(...xs);
  const ys = all.map((p) => p.y);
  const ymin = Math.min(0, ...ys);
  const ymax = Math.max(...ys) * 1.08 || 1;
  const X = (v: number) => pad.l + ((v - xmin) / (xmax - xmin || 1)) * (W - pad.l - pad.r);
  const Y = (v: number) => H - pad.b - ((v - ymin) / (ymax - ymin)) * (H - pad.t - pad.b);
  return (
    <Frame exhibit={exhibit} wide>
      <svg viewBox={`0 0 ${W} ${H}`} className="exb-svg" aria-hidden focusable="false">
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} className="exb-axis" />
        {exhibit.series.map((s, si) => {
          const d = s.points
            .map((p, i) => `${i === 0 ? "M" : "L"}${X(typeof p.x === "number" ? p.x : i).toFixed(1)},${Y(p.y).toFixed(1)}`)
            .join(" ");
          return <path key={s.label} d={d} pathLength={1} className={`exb-line exb-line-${si}`} />;
        })}
        {labels.map((label, i) => (
          <text key={label} x={X(i)} y={H - 12} textAnchor="middle" className="exb-text">
            {label}
          </text>
        ))}
      </svg>
      {exhibit.series.length > 1 ? (
        <ul className="exb-legend" aria-hidden>
          {exhibit.series.map((s, si) => (
            <li key={s.label}>
              <span className={`exb-swatch exb-line-${si}`} />
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
    </Frame>
  );
}

function Scatter({ exhibit }: { exhibit: ScatterExhibit }) {
  const W = 560;
  const H = 300;
  const pad = { l: 48, r: 16, t: 16, b: 40 };
  const xs = exhibit.points.map((p) => p.x);
  const ys = exhibit.points.map((p) => p.y);
  const xmin = Math.min(...xs);
  const xmax = Math.max(...xs);
  const ymin = Math.min(...ys);
  const ymax = Math.max(...ys);
  const X = (v: number) => pad.l + ((v - xmin) / (xmax - xmin || 1)) * (W - pad.l - pad.r);
  const Y = (v: number) => H - pad.b - ((v - ymin) / (ymax - ymin || 1)) * (H - pad.t - pad.b);
  const fit = exhibit.fit;
  return (
    <Frame exhibit={exhibit} wide>
      <svg viewBox={`0 0 ${W} ${H}`} className="exb-svg" aria-hidden focusable="false">
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} className="exb-axis" />
        <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} className="exb-axis" />
        {exhibit.points.map((p, i) => (
          <circle
            key={`${p.x}-${p.y}-${i}`}
            cx={X(p.x)}
            cy={Y(p.y)}
            r={4.5}
            className="exb-dot"
            style={{ "--i": i % 24 } as React.CSSProperties}
          />
        ))}
        {fit ? (
          <line
            x1={X(xmin)}
            y1={Y(fit.intercept + fit.slope * xmin)}
            x2={X(xmax)}
            y2={Y(fit.intercept + fit.slope * xmax)}
            pathLength={1}
            className="exb-fit"
          />
        ) : null}
        <text x={W - pad.r} y={H - 8} textAnchor="end" className="exb-text">
          {exhibit.xLabel}
        </text>
        <text x={pad.l} y={pad.t - 2} className="exb-text">
          {exhibit.yLabel}
        </text>
      </svg>
    </Frame>
  );
}

function Table({ exhibit }: { exhibit: TableExhibit }) {
  return (
    <figure className="exb exb-wide" data-reveal="" data-kind="table">
      <h3 className="exb-title">{exhibit.title}</h3>
      <div className="exb-table-wrap">
        <table className="exb-table">
          <caption className="sr-only">{exhibit.alt}</caption>
          <thead>
            <tr>
              {exhibit.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {exhibit.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j} className={typeof cell === "number" ? "tnum" : undefined}>
                    {typeof cell === "number" ? num(cell) : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {exhibit.caption ? <figcaption className="exb-caption">{exhibit.caption}</figcaption> : null}
    </figure>
  );
}

export function ExhibitFigure({ exhibit }: { exhibit: Exhibit }) {
  switch (exhibit.kind) {
    case "bar":
      return <Bars exhibit={exhibit} />;
    case "interval":
      return <Intervals exhibit={exhibit} />;
    case "proportion":
      return <Proportions exhibit={exhibit} />;
    case "line":
      return <Lines exhibit={exhibit} />;
    case "scatter":
      return <Scatter exhibit={exhibit} />;
    case "table":
      return <Table exhibit={exhibit} />;
  }
}
