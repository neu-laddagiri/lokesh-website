import type { Ref } from "react";
import { SHEET } from "./plan-view";

/*
 * Every part's outline is its box in the model (tools/v5/glb-boxes.mjs), in cm from the laptop's middle, seen from
 * below as the build starts. Drawn in px: browsers drop strokes of a few hundredths of a unit from paths.
 */
const px = (cm: number) => Math.round(cm * SHEET.px * 100) / 100;
const path = (cm: string) => cm.replace(/-?\d*\.?\d+/g, (n) => String(px(+n)));
const box = (x: number, y: number, width: number, height: number, rx = 0) => ({ x: px(x), y: px(y), width: px(width), height: px(height), rx: px(rx) });

const FANS = [px(10.03), px(-10.08)] as const;

/** Four heat pipes, over the two chips and out to the fans. */
const PIPES = [0, 0.5, 1, 1.5].map((d) =>
  path(`M-13.4 ${-9.6 + d}H${-4.6 - d}C${-2.9 - d} ${-9.6 + d} ${-3.6 + d * 0.8} ${-2.2 - d} ${-1.4} ${-2.2 - d * 0.7}C${0.2 + d * 0.4} ${-2.2 - d * 0.7} ${0.6} ${-0.6 - d * 0.5} ${2.6} ${-0.6 - d * 0.5}C${5.4 + d * 0.5} ${-0.6 - d * 0.5} ${3.6 + d} ${-9.6 + d} ${6 + d} ${-9.6 + d}H13.4`),
).join("");

const CELLS = path("M-6.33 3.55V10.54M0 3.55V10.54M6.33 3.55V10.54");
const SCREWS = [[-14.5, -9.6], [0, -10.1], [14.5, -9.6], [-14.6, 2.4], [14.6, 2.4], [-14.5, 10.15], [14.5, 10.15]]
  .map(([x, y]) => path(`M${x - 0.28} ${y}H${x + 0.28}M${x} ${y - 0.28}V${y + 0.28}`))
  .join("");
const CENTRES = path("M0 -12.6V12M-16.4 0H16.6");
const WIDTH = path("M-15.55 11.7V13.1M15.55 11.7V13.1M-15.55 12.5H-2.4M2.4 12.5H15.55M-15.05 12.25L-15.55 12.5L-15.05 12.75M15.05 12.25L15.55 12.5L15.05 12.75");
const DEPTH = path("M-16.2 -10.99H-17.6M-16.2 11.01H-17.6M-17 -10.99V-1.7M-17 1.7V11.01M-17.25 -10.49L-17 -10.99L-16.75 -10.49M-17.25 10.51L-17 11.01L-16.75 10.51");

/**
 * The laptop's plan, drawn on the desk where the parts land: what the section opens on, before the first part comes
 * and until the 3D has loaded. Solid lines for what lies on top, dashed for what is under it.
 */
export function LaptopPlan({ ref }: { ref: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} className="lpc-plan" aria-hidden="true">
      <svg viewBox={[SHEET.left, SHEET.back, SHEET.w, SHEET.d].map(px).join(" ")} width={px(SHEET.w)} height={px(SHEET.d)}>
        <path className="lpc-plan__centre" d={CENTRES} />
        {/* The keyboard module and the touchpad, under the rest. */}
        <g className="lpc-plan__under">
          <rect {...box(-13.7, -9.44, 27.4, 12.6, 0.3)} />
          <rect {...box(-6.1, 2.58, 12.68, 8.16, 0.4)} />
        </g>
        {/* The top case. */}
        <rect className="lpc-plan__edge" {...box(-15.55, -10.99, 31.1, 22, 1.3)} />
        <rect {...box(-15.1, -10.5, 30.2, 21.05, 0.95)} />
        {FANS.map((x) => (
          <g key={x}>
            <circle cx={x} cy={px(-3.19)} r={px(3.93)} />
            <circle cx={x} cy={px(-3.19)} r={px(3.45)} />
            <circle cx={x} cy={px(-3.19)} r={px(1.25)} />
          </g>
        ))}
        {/* The processor and the graphics chip. */}
        <rect {...box(1.71, -2.53, 3, 3)} />
        <rect {...box(-4.35, -5.13, 4, 4)} />
        <path d={PIPES} />
        {/* The battery's four cells, the woofers beside it, the SSD and the Wi-Fi card. */}
        <rect {...box(-12.67, 3.55, 25.34, 6.99, 0.3)} />
        <path d={CELLS} />
        <rect {...box(-15, 4.1, 2.05, 5.87, 0.5)} />
        <rect {...box(12.95, 4.1, 2.05, 5.87, 0.5)} />
        <rect {...box(-14.04, 1.15, 8.14, 2.1, 0.15)} />
        <rect {...box(8.9, 1.15, 2.3, 2.1, 0.15)} />
        <path d={SCREWS} />
        <path d={WIDTH + DEPTH} />
        <g className="lpc-plan__words">
          <text x={0} y={px(12.72)}>
            31.1 cm
          </text>
          <text transform={`translate(${px(-16.78)} 0) rotate(-90)`}>22 cm</text>
          <text x={px(-9.5)} y={px(7.25)}>
            Battery
          </text>
          <text x={FANS[0]} y={px(0.05)}>
            Fan
          </text>
          <text x={FANS[1]} y={px(0.05)}>
            Fan
          </text>
          <text x={px(-9.97)} y={px(2.42)}>
            2 TB SSD
          </text>
        </g>
      </svg>
    </div>
  );
}
