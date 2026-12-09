const DIACRITICS = /[̀-ͯ]/g;
const WHITESPACE = /\s+/g;
const NON_ALPHANUMERIC = /[^a-z0-9]+/;

/** Lowercase, strip accents (NFD + combining marks) and collapse whitespace. "  São   Paulo " → "sao paulo". */
export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(DIACRITICS, '').toLowerCase().replace(WHITESPACE, ' ').trim();
}

/** Normalised words, split on anything that is not a letter or digit ("Saint-Germain" → ["saint", "germain"]). */
export function tokenize(s: string): string[] {
  return normalizeText(s)
    .split(NON_ALPHANUMERIC)
    .filter((t) => t.length > 0);
}
