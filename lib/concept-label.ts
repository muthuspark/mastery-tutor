/** Format identifiers for display without changing the keys used for grading or scheduling. */
export function formatConceptLabel(tag: string): string {
  const text = tag.trim();
  const label = /^[\p{L}\p{N}]+(?:[-_]+[\p{L}\p{N}]+)+$/u.test(text)
    ? text.replace(/[-_]+/g, " ")
    : text;
  return label.replace(/^\p{L}+/u, word => word === word.toLowerCase()
    ? word[0].toUpperCase() + word.slice(1)
    : word);
}
