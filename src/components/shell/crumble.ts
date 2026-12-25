/** How long a grain is in the air, how long the wind takes along the words, and a grain's size, in CSS pixels. */
const FLIGHT = 540;
const SWEEP = 260;
const GRAIN = 1.5;
/** Room around the field for the dust. */
const ROOM = 34;

type Grain = { x: number; y: number; at: number; dx: number; dy: number; turn: number };

/**
 * The words in a field turn to dust where they stand and blow off to the right. It draws a copy: the field itself can be
 * emptied and typed in at once. Nothing happens for a reader who asked for less motion.
 */
export function crumble(input: HTMLInputElement) {
  const host = input.parentElement;
  const words = input.value;
  if (!host || !words.trim() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const style = getComputedStyle(input);
  const width = input.clientWidth;
  const height = input.clientHeight;
  const scale = Math.min(2, devicePixelRatio || 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((width + 2 * ROOM) * scale);
  canvas.height = Math.ceil((height + 2 * ROOM) * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "palette__dust";
  canvas.style.cssText = `left:${input.offsetLeft - ROOM}px;top:${input.offsetTop - ROOM}px;width:${width + 2 * ROOM}px;height:${height + 2 * ROOM}px`;

  ctx.scale(scale, scale);
  ctx.save();
  ctx.beginPath();
  ctx.rect(ROOM, 0, width, height + 2 * ROOM);
  ctx.clip();
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = style.letterSpacing;
  ctx.textBaseline = "middle";
  ctx.fillStyle = style.color;
  ctx.fillText(words, ROOM + parseFloat(style.paddingLeft) - input.scrollLeft, ROOM + height / 2 + 1);
  const long = Math.min(width, ctx.measureText(words).width);
  ctx.restore();

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const grains: Grain[] = [];
  for (let y = 0; y < height + 2 * ROOM - GRAIN; y += GRAIN) {
    for (let x = 0; x < width + 2 * ROOM - GRAIN; x += GRAIN) {
      const px = (Math.floor((y + GRAIN / 2) * scale) * canvas.width + Math.floor((x + GRAIN / 2) * scale)) * 4 + 3;
      if (data[px] < 110) continue;
      grains.push({
        x,
        y,
        at: (Math.max(0, x - ROOM) / long) * SWEEP + Math.random() * 110,
        dx: 10 + Math.random() * 54,
        dy: -4 - Math.random() * 26 + (Math.random() < 0.25 ? 26 : 0),
        turn: Math.random() * 6.3,
      });
    }
  }

  host.append(canvas);
  input.dataset.dust = "";
  const start = performance.now();
  const frame = (now: number) => {
    const t = now - start;
    ctx.clearRect(0, 0, width + 2 * ROOM, height + 2 * ROOM);
    let left = false;
    for (const g of grains) {
      const p = Math.max(0, (t - g.at) / FLIGHT);
      if (p >= 1) continue;
      left = true;
      const far = p * (2 - p);
      const size = GRAIN * (1 - 0.45 * p);
      ctx.globalAlpha = 1 - p * p;
      ctx.fillStyle = style.color;
      ctx.fillRect(g.x + g.dx * far + Math.sin(g.turn + p * 5) * 5 * p, g.y + g.dy * far + Math.cos(g.turn + p * 4) * 4 * p, size, size);
    }
    if (left && canvas.isConnected) return void requestAnimationFrame(frame);
    canvas.remove();
    delete input.dataset.dust;
  };
  requestAnimationFrame(frame);
}
