import { ds3500 } from "@/lib/courses/ds3500";
import { courseTeams } from "@/lib/teams";

/**
 * DS 3500's class final project, Vibe Check: the facts its v5 model and scroll story are built from. Values the site
 * already states are read from its own data, never retyped; names are checked against the course file's own words.
 *
 * Sources:
 * - src/lib/courses/ds3500.ts (the course page):
 *   - code and title, "DS 3500", "Advanced Programming with Data"; the term fall-2026 ("Fall 2026" in
 *     src/lib/coursework-archive.ts).
 *   - `featured`: the title "Vibe Check"; the headline "Vibe Check, a Spotify genre explorer"; the question "What does
 *     a genre sound like, and what makes a song popular?"; the situation: "for music listeners and playlist makers",
 *     the three questions (the mood of a genre, how genres compare in sound, which audio traits go with more popular
 *     songs), "The data is a Kaggle Spotify Tracks dataset", "A Streamlit front end calls a FastAPI back end, which
 *     checks a cache and then queries SQLite", "The load script reuses the cleaning functions from my first
 *     prototype", "Errors are explicit: 422 for bad input, 404 for an unknown genre, and 503 when the database is not
 *     loaded", "The team worked through pull requests with reviews", and the three pages: Mood Map, Genre Profile and
 *     Popularity Explorer.
 *   - `featured.role`, his part, in his words: "I built the Popularity Explorer, which shows average popularity across
 *     10 ranges of one audio trait, with song counts" and "I created the repo and project setup, wrote the data load
 *     script and the genres endpoint, and wrote the README and the home page".
 *   - `featured.keyNumbers`: 114,000 raw Spotify track rows; 89,740 unique songs after cleaning; 114 genres; 6 API
 *     endpoints; 51 test functions; 3 team members.
 *   - `featured.links`: the team repo, github.com/neu-laddagiri/ds3500-team24-final-project (its name is the base's
 *     nameplate).
 *   - `about`: "I built three mini-prototypes in sequence: a command-line data pipeline, a REST API around it, and a
 *     SQLite and cache version. Each one reused the same cleaning code. That code then went into the team project".
 * - src/lib/course-projects.ts: the project id vibe-check (kind "apps"), its page /projects/vibe-check.
 * - src/lib/teams.ts: ds3500's team, two teammates besides Lokesh, so three people (the key number agrees).
 *
 * Framing (absolute, from the course file's header):
 * - Vibe Check is a tool, not a study: the story states no conclusion and no finding about popularity. The model
 *   prints no audio values: the Popularity Explorer's ten ranges are drawn as ranges, never as bars of data.
 * - 114,000 rows and 89,740 unique songs are two separate facts. Nothing draws one becoming the other: no funnel, no
 *   removed rows. The model's database counts genres, the one number it holds as parts.
 * - Spotify is the dataset's source and subject only: no logo, no icon, no green, the name in plain type, and none of
 *   it on the model.
 * - "We" and the team's size; the only work named as his is his own role bullets. The three prototypes are his
 *   course builds with their own test counts (8, 3 and 4), kept apart from the project's 51.
 */

const f = ds3500.featured;
const text = [...f.situation, ...f.role, ...ds3500.about.paragraphs].join(" ");

/** A key number by its label, as a number. */
function key(label: string) {
  const k = f.keyNumbers?.find((n) => n.label === label);
  if (!k) throw new Error(`vibecheck: the course file has no key number "${label}"`);
  return Number(k.value.replace(/,/g, ""));
}

/** A name or phrase the story uses, checked against the course file's words. */
function said<T extends string>(words: T): T {
  if (!text.includes(words)) throw new Error(`vibecheck: the course file does not say "${words}"`);
  return words;
}

const repoHref = f.links?.[0]?.href ?? "";

export const VIBE = {
  code: ds3500.code,
  course: ds3500.title,
  /** The term's label in coursework-archive.ts. */
  term: "Fall 2026",
  title: f.title,
  question: f.question ?? "",
  pages: [said("Mood Map"), said("Genre Profile"), said("Popularity Explorer")] as const,
  rows: key("raw Spotify track rows"),
  songs: key("unique songs after cleaning"),
  genres: key("genres"),
  endpoints: key("API endpoints"),
  tests: key("test functions"),
  team: key("team members"),
  /** The Popularity Explorer's ranges: "average popularity across 10 ranges of one audio trait, with song counts". */
  ranges: Number(said("10 ranges").split(" ")[0]),
  errors: {
    input: { code: 422, said: said("422 for bad input") },
    genre: { code: 404, said: said("404 for an unknown genre") },
    loaded: { code: 503, said: said("503 when the database is not loaded") },
  },
  stack: { front: said("Streamlit"), back: said("FastAPI"), db: said("SQLite") },
  repo: repoHref.split("/").pop() ?? "",
  repoHref,
} as const;

const team = courseTeams.ds3500;
if (team && team.members.length + 1 !== VIBE.team) throw new Error("vibecheck: teams.ts and the key number disagree on the team's size");
if (!VIBE.repo) throw new Error("vibecheck: the course file has no repo link");

/** "three", for a team of three. */
export const TEAM_WORD = (["zero", "one", "two", "three", "four", "five", "six"] as const)[VIBE.team] ?? String(VIBE.team);

/** 114000 to "114,000". */
export const n = (v: number) => v.toLocaleString("en-US");
