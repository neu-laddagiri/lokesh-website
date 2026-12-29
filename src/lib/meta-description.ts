/** Search results show about this many characters of a page's description. */
const ROOM = 160;

/** As many whole sentences as a search result has room for; if not even one fits, that one up to a word. */
export function metaDescription(text: string) {
  if (text.length <= ROOM) return text;
  let whole = "";
  // The point after a single letter ("U.S.") ends no sentence.
  for (const [sentence] of text.matchAll(/.+?(?<!\b[A-Z])[.!?](?=\s|$)\s*/g)) {
    if ((whole + sentence).trimEnd().length > ROOM) break;
    whole += sentence;
  }
  if (whole.length > 60) return whole.trimEnd();
  const cut = text.slice(0, ROOM - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:]+$/, "")}…`;
}
