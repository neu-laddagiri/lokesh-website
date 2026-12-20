/** "Main Trip" to "Main trip": labels on the site are sentence case. Single words pass through. */
export function sentenceCase(label: string): string {
  return label.charAt(0).toUpperCase() + label.slice(1).toLowerCase();
}
