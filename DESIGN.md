# DESIGN.md: lokeshaddagiri.com, "Living figures"

The site reports results the way a careful analyst does: point estimates, intervals, sample sizes, annotated figures. This edition makes those figures move. Motion on this site always does one of three jobs:

1. **Explains data.** A chart draws, filters, or tightens so the reader sees how a result was reached.
2. **Answers the visitor.** Hover, drag, scroll, and keyboard input get an immediate, physical response.
3. **Keeps place.** Route changes, theme changes, and overlays show where things came from and where they went.

If an effect does none of these, it doesn't ship.

## Audience and job

- Recruiters and hiring managers for data, analytics, operations, and BI roles. First look about 5 seconds, full look under 2 minutes.
- In 5 seconds: who he is, what he does, where he is. In 30 seconds: proof of rigorous data work, explained plainly. Then: verify everything (reports, code, numbers) and reach him.

## Tokens

### Color

| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#F6F7F5` | `#121417` | Page background. Cool off-white, never cream. |
| `--paper-2` | `#ECEEEB` | `#1A1D21` | Raised surface: palette, popovers, table stripes. |
| `--ink` | `#16191D` | `#ECEFF1` | Text, axes, figures. |
| `--graphite` | `#555C63` | `#A5ACB3` | Secondary text. At least 4.5:1 on paper and paper-2. |
| `--rule` | `#D8DCDF` | `#2D3236` | Hairlines and chart gridlines. |
| `--estimate` | `#C8102E` | `#FF5C70` | Northeastern red. Point estimates, intervals, focus, the one primary action. Under 5% of any screen. |
| `--card-yellow` | `#F2C200` | `#F2C200` | Only on the referee card object. |

Per-project colors (course colors, Rifflect pink) appear only as large fields or chart marks, never as small text.

### Type

- **Schibsted Grotesk** 500 and 700: headings, UI, figures, numbers.
- **Source Serif 4** 400 and italic: ledes, captions, long reading.
- Body 17 px, line height 1.6, measure 66ch. Scale ratio 1.25.
- Display: `clamp(2.5rem, 1rem + 5vw, 5.5rem)`, tracking -0.025em, `text-wrap: balance`.
- Numbers that are compared use `tabular-nums`. Labels are sentence case and untracked. Nothing under 12 px.

### Space and shape

- 4 px scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 144.
- Radius: 8 px on controls, 12 px on overlays, 0 on figures and rules.
- Grouping comes from space and single hairlines, not card grids.

## Motion system

### Tokens

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Default for everything |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Things that move across the screen and stop |
| `--dur-press` | 120 ms | `:active` scale to 0.97 |
| `--dur-hover` | 160 ms | Color, underline, small lifts |
| `--dur-ui` | 220 ms | Menus, palette, toggles |
| `--dur-figure` | 700 to 1,400 ms | A chart drawing or a dot funnel moving |
| Springs | stiffness 300 to 400, damping 30 to 40 | Drags, magnetic pull, cursor followers |

No bounce. No ease-in on UI. Exits run at 60 to 70% of the entrance. Staggers 30 to 60 ms, capped so a group finishes inside 600 ms.

### The catalogue (and where each lives)

| Effect | Job | Where |
|---|---|---|
| Living interval: the hero interval tightens as n grows from 20 to 380, then rests on the real result; a scrubber lets the visitor drag n | Explains data | Home hero |
| Count-up `n` badges in tabular figures | Explains data | Findings rows, stats |
| Floating exhibit preview that follows the cursor over a findings row | Answers the visitor | Home findings (pointer devices only) |
| Dot funnel: 195 dots filter to the shortlist and then the launch set as you scroll | Explains data | Home exhibit, /fbc |
| Scroll-drawn timeline line with nodes that light as you pass | Keeps place | Work |
| Transcript grid with FLIP filtering and a sortable table view | Answers the visitor | Courses |
| Yellow card that flips; route arc that draws, with a plane riding the path | Explains data (personal) | Off the field |
| Shared-element morphs between a list item and its page | Keeps place | Findings to case pages, course chips to course pages |
| Directional page slides with the header anchored | Keeps place | Every route change |
| Theme change as a circular wipe from the toggle | Answers the visitor | Header |
| Command palette, Ctrl or Cmd + K | Answers the visitor | Everywhere |
| Scroll progress hairline, shrinking header, section name roll | Keeps place | Header |
| Rolling-text hover on nav links, magnetic primary buttons, press scale | Answers the visitor | Header, calls to action |
| Data marquee of sample sizes, paused on hover | Explains data | Under the hero |

### Rules

- **Content is visible without JavaScript.** Server HTML holds every word and every final number. Scripts only animate from a state the visitor would never mistake for the result.
- **The hero headline never waits on JavaScript.** LCP should equal FCP.
- **Scroll choreography runs once per visit and never on body text.**
- **Hover changes color or reveals; it doesn't move layout.**
- **CSS first** (transitions, `animation-timeline: view()` inside `@supports`), then framer-motion, then canvas for many-mark scenes. No second animation library without a reason written here.
- **Illustrations are labeled.** Any figure state that isn't the real result (for example, the interval at a smaller n) says so in its caption.

### Reduced motion

- One policy: `MotionConfig reducedMotion="user"` plus the CSS block in `globals.css`.
- Figures render their final, real state. Scrubbers and toggles still work, without tweening.
- Nothing loops. The marquee stops. Page transitions become instant.

## Performance budget

| Metric | Limit |
|---|---|
| Mobile LCP | Equal to FCP |
| TBT | Under 200 ms on every route |
| JS | Under 200 KB compressed per content page; under 350 KB on Greece |
| CLS | 0 |
| First load | No PDF or map bytes; heavy scenes load when near the viewport |

Canvas scenes pause when offscreen. The command palette loads on first use.

## Accessibility

- Text 4.5:1, large text and UI 3:1, in both themes. axe: zero serious issues at 390 and 1440 px.
- 2 px focus ring in `--estimate` with a 3 px offset, and a skip link.
- Every figure has a text equivalent: a heading, a caption that states the result, and `role="img"` with an `aria-label` that matches.
- Drag controls are native range inputs, so keyboard and screen readers work.

## Copy

- No em dashes. Evidence over adjectives. Every project line carries a number or a decision.
- Headlines state the conclusion (action titles). No eyebrow labels.
- First person, plain words.
- Facts come from the data files in `src/lib/`. Nothing is invented.

## Anti-tells (never)

Purple or indigo gradients and blobs; glass and blur as decoration; glows; one neon accent on near-black; three identical icon cards; emoji icons; tracked uppercase eyebrows; fade-and-rise on every section; bounce easing; hype copy; invented stats; middle-dot meta strings; trailing arrows glued to every button; default scrollbars.
