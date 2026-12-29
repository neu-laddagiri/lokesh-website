/** Whose page it is, at the end of every title: a search result shows it, a tab only the start. */
const WHOSE = " | Lokesh Addagiri";
/** Search results cut titles at about this many characters. */
const ROOM = 62;

/** Names that say little on their own, and what they are. */
const WHAT: Record<string, string> = {
  CardEdge: "poker and blackjack trainer",
  "IG Wrapped": "Instagram export analyzer",
  "Rate Shifts": "ten funds around a Fed hike",
  "Vibe Check": "a Spotify genre explorer",
  "Spotify Match": "a class marketing pitch",
};

/** A page's title for the browser and for search results: its name, what that is where the name doesn't say, and whose it is, as far as there is room. */
export function pageTitle(name: string) {
  const full = WHAT[name] ? `${name}: ${WHAT[name]}` : name;
  return { absolute: [full + WHOSE, name + WHOSE].find((t) => t.length <= ROOM) ?? name };
}
