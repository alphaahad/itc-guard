// Deterministic normalisation helpers. No AI here: these decide matches and money.

const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** GSTIN check digit (mod-36 algorithm used by GSTN). */
export function gstinCheckDigit(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = GSTIN_CHARS.indexOf(first14[i]);
    const product = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

export function cleanGstin(g: string): string {
  return (g || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function isValidGstin(g: string): boolean {
  const c = cleanGstin(g);
  return GSTIN_RE.test(c) && gstinCheckDigit(c.slice(0, 14)) === c[14];
}

/** PAN embedded in a GSTIN (chars 3-12). */
export const panOf = (g: string) => cleanGstin(g).slice(2, 12);

/**
 * Invoice numbers are typed differently in the buyer's books and the vendor's GSTR-1:
 * "INV/2026-27/045" vs "inv-045" vs "45". Strip separators, a financial-year token
 * and leading zeros so the same document compares equal.
 */
export function normInvoice(inv: string): string {
  let s = (inv || '').toUpperCase();
  s = s.replace(/(20)?\d{2}\s*[-/]\s*(20)?\d{2}(?=\D|$)/g, ''); // FY tokens like 2026-27, 26/27
  s = s.replace(/[^0-9A-Z]/g, '');
  s = s.replace(/^[A-Z]+/, ''); // common prefixes: INV, BILL, TI
  s = s.replace(/^0+/, '');
  return s || (inv || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}

/** Parse dd-mm-yyyy, dd/mm/yyyy or yyyy-mm-dd into yyyy-mm-dd. */
export function normDate(d: string): string {
  const t = (d || '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return t;
}

/** Levenshtein distance, used only to suggest "probable" matches for human review. */
export function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
  return dp[a.length][b.length];
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
