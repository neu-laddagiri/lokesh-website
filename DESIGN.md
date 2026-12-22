# DESIGN.md: lokeshaddagiri.com, "The desk"

The site is a cutting-mat desk seen from above. Real objects from his work and life lie on it, drawn in three.js at true scale, and each one opens its part of the site. Every chapter of the home page is a new arrangement of objects in which the objects are the data: a deck of project cards, piles of yellow cards, counters swept into a tray, tickets sorted into trays, an index box, a folded map.

Motion on this site always does one of three jobs:

1. **Explains data.** Counters sweep, cards pile, a pencil draws each flight, so the reader sees how a result was reached.
2. **Answers the visitor.** Hover lifts an object, drag and throw move it, buttons and keys reach every state.
3. **Keeps place.** Route changes, the header's section label, and the scroll line show where things are.

If an effect does none of these, it doesn't ship.

## Audience and job

- Recruiters and hiring managers for data, analytics, operations, and BI roles. First look about 5 seconds, full look under 2 minutes.
- In 5 seconds: who he is, what he does, where he is. In 30 seconds: proof of careful data work, explained plainly. Then: verify everything (reports, code, numbers) and reach him.

## Tokens

### Color (`src/app/v4-tokens.css`)

| Token | Light | Dark | Role |
|---|---|---|---|
| `--mat` | `#e8e6df` | `#111214` | The desk: page background, with a centimetre grid (`.dk-mat`). |
| `--ink` | `#131313` | `#efece5` | Text, rules, buttons. |
| `--muted` | `#55534d` | `#a3a19b` | Secondary text, mono labels. |
| `--yellow` | `#ffd21f` | `#ffd21f` | The referee-card accent: highlights, the selected row, the footer name. Never small text on the light mat. |
| `--red` | `#e2302a` | `#e2302a` | The red card; sparing. |
| `--focus` | `#131313` | `#ffd21f` | Focus rings on the mat (yellow on the light mat is about 1.2:1). |
| `--line`, `--line-strong` | ink at 4.5% and 9% | white at 3.5% and 7% | The mat's grid and hairlines. |

### Type (`src/components/v4/fonts.ts`)

- **Archivo** (variable width 62 to 125): display titles at width 66, weight 900, in capitals, line height about 0.9; body at normal width.
- **Geist Mono**: kickers, labels, FIG captions, key hints, in capitals with 0.09em tracking at 10.5 to 11 px.
- Inner pages take the same treatment from `src/app/v4-pages.css`.

### The centimetre

`--cm` is one centimetre of desk in CSS pixels: `clamp(8px, 100vw / 76, 26px)` on wide screens, `100vw / 33.5` on phones. Objects, mats and chapter layouts are sized in `--cm`, so a card is the size of a card. A chapter may take a closer look (the contact desk at 1.35x, case cards at 1.6x on wide screens); then its caption doesn't say "to scale".

## The desk kit (`src/components/v4/desk/kit/`)

- `DeskCanvas`: a transparent, on-demand canvas over the printed page. Shadows fall on the HTML underneath. Its `CompileGate` holds frames until the scene has compiled off the main thread.
- `DeskLights`: a low sun that leans with the pointer, a lamp in dark mode, a shadow catcher, and contact shadows (desktop only).
- `BakedEnvironment`: the studio light, baked by `tools/v4/env-bake` into `public/v4/env/desk-env.bin`. Don't add drei `<Environment>` or Lightformers; they rebuild a PMREM on every canvas.
- `materials.ts`, `geometry.ts`, `text-fit.ts`, `hooks.ts` (`useWebGL`, `useReducedMotion`, `useDarkTheme`, `useNarrow`, `useAfterIdle`, `useDeskFonts`).
- Blender models come from `tools/blender/` as GLB with baked ambient occlusion and WebP textures.

## Chapters

- Order, FIG numbers and section labels live in `src/components/v4/chapters/order.ts`. Use `fig(id)` and `sectionLabel(id)`; never hard-code a number.
- Each chapter has its facts in a `*-data.ts` file that reads `src/lib`. Nothing is typed in by hand.
- Anything illustrative (positions, which token is which school, the order of a pile) says so in the caption.
- Each chapter works three ways: live 3D; reduced motion (final real state, no tweens, buttons still switch states); no WebGL (stills, flat figures, or plain lists, never an empty box).

## Motion rules

- **Content is visible without JavaScript.** Server HTML holds every word and every final number.
- **A page's title never waits on JavaScript.** It is plain text at first paint, and is the largest paint. Don't split a page title into a span per letter.
- **Text animation never changes layout.** Letters rise with transforms. A width or weight change runs on a glyph laid over a hidden copy that holds the layout (the hero name and footer), or as a `scaleX` stretch. Animating `font-variation-settings` on laid-out text re-wraps it.
- **Scroll-driven chapters pin with `position: sticky`** and map scroll to state; numbered buttons reach every state without scrolling.
- **CSS first** (`animation-timeline` inside `@supports`, with a script fallback), then the 3D scene.
- **No per-frame writes to `<html>` or `<body>`.** Custom properties set there restyle the whole page.

## Performance

| Metric | Target |
|---|---|
| LCP | Equal to FCP: the page's title, at first paint (phone stills are canvases, so they never take it) |
| CLS | Under 0.01 |
| TBT (desktop) | Under 200 ms |
| Frames | Zero while nothing moves (on-demand rendering) |

- Never probe WebGL by creating a throwaway context; the first context costs about 300 ms of main thread. `useWebGL()` assumes support and `DeskCanvas` reports failure.
- A scene that opens a page mounts after `useAfterIdle()`; other scenes mount when near the viewport and unmount when far.
- **On phones a page's opening scene is a still until the first scroll, touch or key**: the hero (`useDeskWake` in `desk-hero.tsx`), the index box on /coursework and the trip desk on /greece-2026 (`usePhoneWake` in `kit/canvas-still.tsx`); the deck under the home hero waits too. Each still is a capture of the scene's opening state (`public/v4/*-still*.webp`, a small copy for ordinary screens), drawn into a canvas by `CanvasStill` (an inline script draws it before the page's scripts run; a canvas, so the title stays the largest paint), preloaded in the system's scheme, and faded out on the live scene's first frame. The index box still is scaled by the camera's own fit with container units (`.ix-still`). three.js is not fetched before the first touch. Re-capture a still when its scene's opening state changes: a transparent screenshot of the scene's area in its opening state with the page's own text and mat hidden (for the index box, also its 3D mat grid), at 2x or 3x, saved as WebP with alpha.
- **Long builds run in steps.** Every scene makes its prints and shapes one per task and suspends until they are ready: `useStepped(key, build)` in `kit/stepped.ts` (the deck and case cards, the index box and course cards, the field's three desks), `prepareDesk` for the hero. Every scene also uploads its textures one per task before its first frame (`useCompiled`). On a phone at 4x CPU these were single tasks of half a second to a second.
- **Prints at the density the screen needs.** Painters draw in their full-size coordinates; `make(w, h, k)` stores them at density `k`. The hero and the Greece map use 0.5 on phones (a quarter of the pixels, still more than the screen shows); desktop, the deck and the case and course cards stay at 1.
- **No per-pixel loops in script.** Paper grain is two noise tiles drawn with "lighter" and "difference" (`kit/grain.ts`), not a read-back loop over every pixel (the Greece map alone was 3.6 million). It needs an opaque print.
- **Nothing runs every frame at rest.** Lenis is loaded only for mouse wheels, with `autoRaf` (its loop runs only while a scroll animates); phones never fetch it. Count-ups take their position from the observer entry, not from a layout read.
- **Below-the-fold images wait for their section,** not for the browser's lazy distance: on a slow connection it starts them at the top of the page (the Greece gallery loads within a screen of view).
- **A layout that scripts switch on load keeps its `display`.** A `display` change rebuilds every box inside, and a title rebuilt that way counts as painted only after the switch, so the page's LCP waits on its scripts (about 4 s on /greece-2026 in phone Lighthouse). The field's stacked layout is its track's flexbox turned to a column.
- **No style writes that change nothing.** Scroll handlers set their properties with `writeStyle`, which skips a value already in place (or the stylesheet default). On load every chapter reads the layout in the same frame, and a write between two reads lays the whole page out again.
- Repeated objects with the same geometry and materials are one `InstancedMesh`.
- Don't preload models at module scope unless every scene that imports the module draws them.
- Phones skip the contact-shadow pass and use 1024 px shadow maps.
- Lighthouse on this machine drifts by 10 to 20 points over a long session. Compare builds by alternating runs, not against numbers from earlier in the day.

## Accessibility

- Text 4.5:1, large text and UI 3:1, in both themes. axe: zero issues at 390 and 1440 px, light and dark.
- Focus rings use `--focus`, 3 px with an offset.
- 3D canvases are `aria-hidden`. Their facts are in the HTML: headings, captions, lists.
- Every pointer interaction has a keyboard path: the hero has a link per object that lifts it and shows its tip on focus; the deck's list lifts its cards; chapters have numbered step buttons.
- An accessible name contains the visible label.

## Copy

- No em dashes. Evidence over adjectives. Every project line carries a number or a decision.
- Headlines state the conclusion.
- First person, plain words.
- Facts come from the data files in `src/lib/`. Nothing is invented.

## Anti-tells (never)

Purple or indigo gradients and blobs; glass and blur as decoration; glows; three identical icon cards; emoji icons; fade-and-rise on every section; hype copy; invented stats; objects that aren't drawn to a real size; a 3D scene that carries information the HTML doesn't.
