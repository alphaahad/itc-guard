import type { Bucket, Doc, ResultRow } from './types';
import { tax } from './types';
import { round2 } from './normalize';

export interface VendorRisk {
  gstin: string;
  name: string;
  invoices: number;
  exceptions: number;
  missing: number;
  atRisk: number;
  notFiled: boolean; // vendor appears nowhere in 2B for the period
  rows: ResultRow[];
}

export interface Summary {
  bookItc: number;          // ITC as per purchase register
  portalItc: number;        // ITC available as per GSTR-2B
  safeItc: number;          // matched (incl. date-only differences): claim with confidence
  atRisk: number;           // claimed in books but not supported by 2B
  unbooked: number;         // in 2B but not in books (possible unclaimed ITC)
  excessIfClaimedAsBooks: number;
  drcRisk: 'high' | 'medium' | 'low';
  counts: Record<Bucket, number>;
  vendors: VendorRisk[];
  dueDate: string;
  daysLeft: number;
}

/** GSTR-3B for period MMYYYY is due on the 20th of the following month (monthly filers). */
export function dueDateFor(period: string): string {
  const m = parseInt(period.slice(0, 2), 10), y = parseInt(period.slice(2), 10);
  if (!m || !y) return '';
  const nm = m === 12 ? 1 : m + 1, ny = m === 12 ? y + 1 : y;
  return `${ny}-${String(nm).padStart(2, '0')}-20`;
}

/**
 * DRC-01C is the system intimation when ITC claimed in GSTR-3B exceeds ITC available in GSTR-2B
 * beyond a notified limit. The limit is a parameter here (illustrative default), not hard-coded law.
 */
export function summarise(rows: ResultRow[], portal: Doc[], period: string, opts: { threshold: number; today?: Date }): Summary {
  const counts = Object.fromEntries(
    (['matched', 'probable', 'value_mismatch', 'tax_head_mismatch', 'date_mismatch', 'itc_blocked', 'missing_in_2b', 'only_in_2b'] as Bucket[]).map((b) => [b, 0]),
  ) as Record<Bucket, number>;
  let bookItc = 0, safeItc = 0, atRisk = 0, unbooked = 0;
  for (const r of rows) {
    counts[r.bucket]++;
    if (r.book) bookItc += tax(r.book);
    if (r.bucket === 'matched' || r.bucket === 'date_mismatch') safeItc += tax(r.book!);
    if (r.bucket === 'value_mismatch' && r.portal) safeItc += Math.min(tax(r.book!), tax(r.portal));
    atRisk += r.itcAtRisk;
    if (r.bucket === 'only_in_2b') unbooked += tax(r.portal!);
  }
  const portalItc = portal.filter((p) => p.itcAvailable).reduce((a, p) => a + tax(p), 0);
  const excess = Math.max(0, bookItc - portalItc);
  const drcRisk = excess > opts.threshold ? 'high' : excess > opts.threshold * 0.5 ? 'medium' : 'low';

  const inPortal = new Set(portal.map((p) => p.gstin));
  const vmap = new Map<string, VendorRisk>();
  for (const r of rows) {
    const d = r.book ?? r.portal!;
    const v = vmap.get(d.gstin) ?? { gstin: d.gstin, name: d.vendorName, invoices: 0, exceptions: 0, missing: 0, atRisk: 0, notFiled: !inPortal.has(d.gstin), rows: [] };
    v.invoices++;
    if (r.bucket !== 'matched') { v.exceptions++; v.rows.push(r); }
    if (r.bucket === 'missing_in_2b') v.missing++;
    v.atRisk += r.itcAtRisk;
    vmap.set(d.gstin, v);
  }
  const vendors = [...vmap.values()].filter((v) => v.exceptions > 0).sort((a, b) => b.atRisk - a.atRisk);

  const dueDate = dueDateFor(period);
  const today = opts.today ?? new Date();
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const daysLeft = dueDate ? Math.round((new Date(dueDate + 'T00:00:00').getTime() - midnight) / 86400000) : 0;

  return {
    bookItc: round2(bookItc), portalItc: round2(portalItc), safeItc: round2(safeItc), atRisk: round2(atRisk),
    unbooked: round2(unbooked), excessIfClaimedAsBooks: round2(excess), drcRisk, counts, vendors, dueDate, daysLeft,
  };
}
