# lokeshaddagiri.com

Portfolio and academic archive for Lokesh Addagiri, a Data Science and Business Administration combined major at Northeastern University (expected May 2029), with concentrations in Supply Chain Management and International Business.

**Incoming Technology Services Group Co-op at Verisk**, January 6 to June 25, 2027. After that, looking for a summer internship starting in July 2027 in data, analytics, or operations.

Live site: [lokeshaddagiri.com](https://www.lokeshaddagiri.com)

## Routes

| Route | What it holds |
| --- | --- |
| `/` | The desk: real objects at true scale that open each part of the site, then chapters on the projects, the referee study, Rifflect, the co-op search and work, coursework, off the field, and contact |
| `/projects` | Every project with its numbers and sources; each has a case page under `/projects/[id]` |
| `/coursework` | Every course, by term, each with its own page under `/coursework/[code]` and its reports, presentations, models, and posters |
| `/fbc` | Consulting with Northeastern's Family Business Consulting Club: the Rifflect campus expansion strategy |
| `/greece-2026` | Study abroad in Athens: the trip map and flight log, the courses, photos, and places |

## Projects linked from the site

Titles as the site states them; the numbers come from the data files in `src/lib/`.

- **Banking Fraud and Corporate Misconduct** (DS 2500 capstone): over 82% of 35,000 bank complaints fell in just three products. A cross-sectional snapshot of CFPB complaints, 5,000 for each of seven banks.
- **Premier League Referee Study** (DS 3000): one season can't show Premier League referees favor the home team.
- **Rifflect Campus Expansion Strategy** (Family Business Consulting Club): 195 New England schools narrowed to 6 launch campuses.
- **Rate Shifts** (CS 3200): only 3 of 10 funds trimmed tech, real estate, and utilities before the 2026 hike.
- **SEC Football Spending vs. Performance** (MGSC 2301 final project): athletic spending is significant but explains under 9% of SEC standings.
- **Smart Health Monitoring System Rollout Plan** (MG 4057 capstone, American College of Greece): a 195-working-day rollout plan in five phases, with 3 of 10 risks rated high.
- **CardEdge** ([live](https://cardedge-five.vercel.app) · [source](https://github.com/neu-laddagiri/cardedge)): a poker and blackjack trainer that tests each move against a 95% interval.
- **IG Wrapped** ([live](https://ig-wrapped-snowy.vercel.app) · [source](https://github.com/neu-laddagiri/ig-wrapped)): an Instagram export analyzer where the raw export never leaves your device.
- **NFL Salary vs. Team Performance** ([source](https://github.com/bclynde/nfl-salary-performance)): DATA Club project, as project lead. At the midway check, quarterback spending tracked win percentage only weakly (about 0.13).
- **This site**: it publishes 29 documents, and every count on it comes from its data files.

## Stack

Next.js 16 (App Router, Turbopack), React 19 with the React Compiler, TypeScript, Tailwind 4, three.js with React Three Fiber and drei, Lenis, Framer Motion, and MapLibre GL, deployed on Vercel. The desk's models are built in Blender from scripts in `tools/blender/`. The design rules are in `DESIGN.md`.

## Source of truth for content

`src/lib/site-facts.ts` holds availability, education, and every count shown on the site. Course counts derive from `src/lib/coursework-archive.ts` and project copy lives in `src/lib/projects.ts`, so the pages cannot disagree. Update those files rather than editing numbers in components.

## Development

```
npm install
npm run dev
```

## Author

Lokesh Addagiri · Northeastern University · [Portfolio](https://www.lokeshaddagiri.com) · [LinkedIn](https://www.linkedin.com/in/lokeshaddagiri) · [GitHub](https://github.com/neu-laddagiri)
