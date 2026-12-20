# Course page template: data schema

Status: groundwork only. Nothing here is wired into a route, and no existing page changed.

Today each of the 19 course pages is a hand-built `src/app/coursework/<slug>/page.tsx`, 550 to 1,355 lines, with its content, layout and animation tangled together. The plan is one template that renders a `CourseData` object, so a visual remodel touches the template and never the 19 content files.

## Files

| File | Role |
| --- | --- |
| `src/lib/course-schema.ts` | The types, plus default section copy and `defaultTeamHeading`. |
| `src/lib/courses/<slug>.ts` | One course's content. Drafted: `ds3000`, `cs3200`, `mktg2201`. |
| `src/lib/courses/index.ts` | Typed map `courses`. A type-level check fails `tsc` if a key and its `slug` disagree. |
| `scripts/check-course-data.ts` | `npm run check:courses`. Run it before every commit that touches course data. |
| `scripts/alias-loader.mjs`, `scripts/register-alias.mjs` | Let plain Node run the TypeScript with the `@/` alias, so no new dependency. |

## What the schema holds, and what it refuses to hold

Reused by reference, never copied: accent colours (`course-colors.ts`), instructors and catalog (`course-links.ts`, via `refs.instructors`), teammates (`teams.ts`, via `refs.team`). The archive card on `/coursework` still owns code, title and term for the index page. A course file repeats those three, and the check script fails if they drift.

| Field | Holds |
| --- | --- |
| `slug`, `code`, `title`, `term`, `institution?`, `transferNote?`, `school?`, `credits?`, `kicker?` | Identity. `term` is a semester id from the archive. |
| `summary`, `tags?`, `about?`, `topics?`, `skills`, `stats?` | The hero line, chips, About prose, titled modules covered, skill list, course-level figures. |
| `featured?` | `title`, `badge`, `headline?`, `question?`, `actionTitle?`, `situation[]`, `role[]`, `result?`, `findings[]`, `keyNumbers[]` (each `{value, label, n?}`), `exhibits[]`, `facets[]`, `links[]`. |
| `exhibits` | Charts as data: `bar`, `line`, `scatter`, `interval`, `proportion`, `table`. Each has a required plain-language `alt`. |
| `work?` | Homeworks, cases, a simulation and its milestones. `parent` and `phase` nest milestones under a timeline. |
| `deliverables` | `{id, title, description?, href, kind, authorship, pages?, sizeBytes?}`. `authorship` is `mine` or `instructor`. |
| `gallery?`, `embeds?` | Images with required `alt`. Embeds are `pdf` (by deliverable id), `storymap`, `frame`. |
| `reflection?`, `headings?`, `extras?` | Closing prose, per-page section wording, and the narrow escape hatch. |

Decisions worth a second look:

- **`actionTitle` is optional.** Only `cs3200` has a sentence on its page that is already a conclusion. `ds3000` condenses its closing paragraph. `mktg2201` has none (Spotify Match is an exam pitch), so it is left out, not invented.
- **Two kinds beyond the brief:** `script` and `case`. MKTG 2201 has a defense script and an instructor case handout that fit neither `report` nor `prompt`.
- **`sizeBytes` and `pages` are checked against the real files.** They are new facts the pages do not print today, but they come from the PDFs and stay honest because the script compares them. Page count is read without a PDF library, so it can be unverifiable (the CS 3200 poster).
- **Deliverable kind comes from the file.** The MKTG 2201 PDFs are landscape decks, so they are `slides`. The two portrait ones are the instructor case and the script.
- **Exhibits are derived from prose.** The `ds3000` and `cs3200` exhibits restate figures the page already prints. They add no number.
- **`stats[].derive`** lets a count be checked. The MKTG 2201 "11 Course Deliverables" equals the 11 deliverables Lokesh authored. The other three strip numbers ("5", "1", "30+") cannot be derived and stay as written. Per the site-facts rule these deserve a source before launch.

## How a page component renders it

One server component, `src/app/coursework/[slug]/page.tsx`. In this Next version `params` is a Promise, so `const { slug } = await params`, with `generateStaticParams` returning the keys of `courses` and `dynamicParams = false`.

1. Look up `courses[slug]`, the accent from `courseColors[slug]`, `courseLinks[refs.instructors]`, `courseTeams[refs.team]`.
2. Render sections in a fixed order, skipping any whose field is absent: hero, about, skills, featured, team, topics, work, gallery, embeds, documents, reflection.
3. Section wording is `{...DEFAULT_SECTION_COPY[key], ...course.headings?.[key]}`. The team heading falls back to `defaultTeamHeading(members.length)`.
4. Featured project order: badge, title, `actionTitle` if present (else `headline`), `question`, `situation`, `role` as "My role" bullets, `keyNumbers`, `exhibits`, `findings`, `result`, `links`.
5. Deliverables become cards. Icon and verb come from `kind`. Show `pages` and a formatted `sizeBytes` when present, and a quiet "course material" label when `authorship` is `instructor`.
6. A `work` item with `parent` renders inside its parent, ordered by the parent's `timeline`.
7. Client islands only where state is needed: the image lightbox (gallery), PDF and StoryMap embeds, a collapsible instructor panel. The rest stays on the server.

Nothing in the data names a colour, a font or a motion, so a new visual direction changes only the template and `course-colors.ts`.

## What moved, section by section

| Current section | Field | Fit |
| --- | --- | --- |
| Hero line, hero chips | `summary`, `tags` | Clean. MKTG 2201 uses its chips as `skills` and its paragraph as `summary`. |
| About | `about` | Clean. MKTG 2201 has none. |
| Skills | `skills` | Clean. |
| Coursework (DS 3000 modules) | `topics` | Clean. CS 3200 lists its topics in prose and has no `topics`. |
| Featured Project | `featured` | Clean for DS 3000 and CS 3200. MKTG 2201 fills only the fields its page says. |
| Project stat tiles | `featured.keyNumbers` | Clean. `n` set only for CS 3200's fund counts, which the page states. |
| What we found / What the data showed | `featured.findings`, `featured.result`, `featured.actionTitle` | Clean. DS 3000 titles each finding, CS 3200 does not. |
| Spotify Match six cards | `featured.facets` | Clean. Icon is a semantic key. |
| Team | `refs.team` | Clean. |
| Homework (CS 3200) | `work` kind `homework` | Clean. |
| Semester projects, simulation, defense (MKTG 2201) | `work`, with `parent`, `phase`, `timeline`, `facts` | Fits, but the page lays milestones out as cards plus a timeline strip. The template must do both from one data shape. |
| Project Preview | `gallery` | Clean. |
| Documents, inline PDF cards | `deliverables`, `embeds` | Fits. MKTG 2201 has no Documents section, so the template must not render duplicates (see below). |
| Reflection | `reflection` | Clean. |
| Hero meta (Semester, School, Credits) | `term`, `school`, `credits` | Clean. |

Not clean on the three migrated pages:

- **Title line breaks.** DS 3000 and CS 3200 break the title with `<br />` at a chosen spot. The data holds the plain title, so the template wraps by width. Add `titleLines` if the break matters.
- **Section order.** MKTG 2201 runs projects, then Spotify, then simulation, then team. The template's fixed order puts the featured project first. Either accept that or add an `order` field.
- **Documents versus inline.** MKTG 2201 shows each PDF only inside its project card. CS 3200 shows the poster in a work item, the gallery and Documents. The template should list a deliverable in Documents only when no work item or featured link already shows it, or the design should accept the repeat.
- **Copy tone.** Paragraph emphasis (primary versus muted text) is style, not data. The template decides.
- **MKTG 2201 per-card colours.** The page uses sky, Spotify green and silver as extra tints. They are not in `course-colors.ts`, so the template has one accent per course.

## Migration plan for the other 16

Order by how well they fit. Per page: write `courses/<slug>.ts`, run `npm run check:courses`, render it from the template next to the old page and compare copy, delete the old folder, add the key to `index.ts`. Each page is one small commit.

**Wave 1, same shape as the three drafted (About, Skills, Featured, Team, Documents, Reflection):** `ds2500`, `ds3500`, `gbst1012`, `intb1203`, `econ1115`, `math1231`, `mgsc2301`.

- `ds2500`: four downloads (report, slides, spec, syllabus) map to `report`, `slides`, `prompt`, `syllabus`. Four preview images map to `gallery`.
- `ds3500`: three prototypes with a one-line stat each become `work` items. Its team repo link is a `link` extra. Its `projectFacts` are `featured.keyNumbers`.
- `gbst1012`: PDF previews are `embeds`. One file name contains spaces (`GBST Tourism Group.pdf`), which `href` handles but is worth renaming.
- `econ1115`: poster, instructions and syllabus are `deliverables` plus `embeds`. The gold and navy tints are a second palette that does not fit.
- `mgsc2301`: key findings with a positive or caution tone are `callout` extras. Histogram, boxplot and scatter are images, so they are `gallery`, not `exhibits`. The page gives images a `layout` of chart, landscape or portrait. `orientation` covers landscape and portrait only. A full-height PDF reader is an `embed` with `size: "full"`.
- `math1231`, `intb1203`: skimmed. Expect `work` items for the design analysis and the ethics debate, and `topics` for course topics.

**Wave 2, light pages with no featured project:** `cs1200`, `cs1210`, `cs1800`, `af3116`, `fina2201`.

- `af3116`: `keyMetrics` (6 topics, 2 exams, 15 UK credits, 3 US credits) are `stats`. `keyConcepts` are `topics`. Its `artifacts` are non-clickable labels with no file. They have no `href`, so they do not fit `deliverables`. Drop them or use `note` extras.
- `af3116`, `mg4057` are ACG transfers: set `institution` and `transferNote` to match the archive.
- `cs1200`: two screenshots are `gallery`. "Course Highlights" is skimmed, so expect `topics`.
- `cs1800`: "Course Structure" has no clean field. Use `topics` or a `note` extra.
- `fina2201`: "Featured Coursework" and "Visual Story" are skimmed. Expect `topics` and `work`.

**Wave 3, embeds and unusual structure:** `engw1111`, `honr1102`, `acct1201`, `mg4057`.

- `engw1111`, `honr1102`: StoryMap is a `storymap` embed whose URL comes from `src/lib/*-storymap.ts`. The page also has a fullscreen modal and a launch-fallback panel, which are template behaviour, not data. ENGW's navy secondary colour does not fit.
- `honr1102`: a reflection essay PDF plus the StoryMap, so one `deliverable` and two embeds.
- `acct1201`: a mixed gallery of images and PDF previews, an `.xlsx` workbook (`kind: "model"`), and a "Professional Engagement" section with no home. Use a `work` item.
- `mg4057`: solo, so no `refs.team`. WBS, Gantt, risk and stakeholder matrices are images, so `gallery`. Six separate sections (Written Project, Project Structure, Schedule, Governance, Analysis, Full Report) need either `work` items with `headings`, or a decision to collapse them.

## Open questions for the remodel

1. Does the new direction want a fixed section order, or an `order` field per course?
2. Is a second tint per course allowed? If yes it belongs in `course-colors.ts`, not in content files.
3. Should the "5", "1" and "30+" figures on the MKTG 2201 strip get a source in `site-facts.ts`, or come off the page?
4. Should `exhibits` be drawn natively (SVG from the data) or stay as exported images where the original chart exists?
