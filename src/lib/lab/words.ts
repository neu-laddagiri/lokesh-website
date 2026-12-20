const WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve",
] as const;

/** Small counts read better as words in prose: 5 becomes "five". Larger ones stay numerals. */
export function countWord(value: number): string {
  return value >= 0 && value < WORDS.length ? WORDS[value] : String(value);
}

/** "five" becomes "Five". */
export function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Technology Consultant" becomes "Technology consultant". Titles in the data are Title Case. */
export function sentence(text: string): string {
  return capital(text.charAt(0) + text.slice(1).toLowerCase());
}
