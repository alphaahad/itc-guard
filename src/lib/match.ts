import type { Doc, ResultRow } from './types';
import { tax } from './types';
import { editDistance, isValidGstin, normInvoice, panOf, round2 } from './normalize';

/** Tolerance: amounts within ₹1 or 0.5% are treated as equal (rounding differences). */
export const within = (a: number, b: number) => Math.abs(a - b) <= Math.max(1, 0.005 * Math.max(a, b));

const fmt = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

function compare(book: Doc, portal: Doc, normalised: boolean): ResultRow {
  const id = `${book.id}-${portal.id}`;
  const facts: string[] = [];
  if (normalised) facts.push(`Invoice number written as "${book.invoiceNo}" in books and "${portal.invoiceNo}" by the vendor; treated as the same document.`);

  if (!portal.itcAvailable) {
    facts.push(`GSTR-2B marks ITC as not available${portal.itcReason ? ` (reason: ${portal.itcReason})` : ''}.`);
    return { id, bucket: 'itc_blocked', book, portal, itcAtRisk: round2(tax(book)), facts };
  }

  const bookInter = book.igst > 0, portalInter = portal.igst > 0;
  if (bookInter !== portalInter && within(tax(book), tax(portal))) {
    facts.push(`Books record ${bookInter ? 'IGST' : 'CGST+SGST'} but vendor reported ${portalInter ? 'IGST' : 'CGST+SGST'} (place-of-supply difference).`);
    facts.push(`Tax amount agrees (${fmt(tax(book))}), but the vendor likely used the wrong place of supply; the vendor must correct it (credit note and fresh invoice, or amendment).`);
    return { id, bucket: 'tax_head_mismatch', book, portal, itcAtRisk: round2(tax(book)), facts };
  }

  if (!within(book.taxable, portal.taxable) || !within(tax(book), tax(portal))) {
    const diff = round2(tax(book) - tax(portal));
    facts.push(`Taxable value: books ${fmt(book.taxable)}, vendor ${fmt(portal.taxable)}.`);
    facts.push(diff > 0
      ? `Tax: books ${fmt(tax(book))}, vendor ${fmt(tax(portal))}; books claim ${fmt(diff)} more than 2B supports.`
      : `Tax: books ${fmt(tax(book))}, vendor ${fmt(tax(portal))}; vendor reported ${fmt(-diff)} more than your books, so nothing is at risk but the invoice should be checked.`);
    return { id, bucket: 'value_mismatch', book, portal, itcAtRisk: Math.max(0, diff), facts };
  }

  if (book.date !== portal.date) {
    facts.push(`Invoice date: books ${book.date}, vendor ${portal.date}. Amounts agree.`);
    return { id, bucket: 'date_mismatch', book, portal, itcAtRisk: 0, facts };
  }

  return { id, bucket: 'matched', book, portal, itcAtRisk: 0, facts, normalisedMatch: normalised };
}

/**
 * Reconcile purchase register (books) against GSTR-2B (portal).
 * Pass 1: exact GSTIN + raw invoice no. Pass 2: GSTIN + normalised invoice no.
 * Pass 3: "probable" pairs for human review (same PAN or near-identical invoice no, equal amounts).
 */
export function reconcile(books: Doc[], portal: Doc[]): ResultRow[] {
  const out: ResultRow[] = [];
  const usedB = new Set<string>(), usedP = new Set<string>();

  const pass = (keyFn: (d: Doc) => string, normalised: boolean) => {
    const idx = new Map<string, Doc[]>();
    for (const p of portal) if (!usedP.has(p.id)) {
      const k = keyFn(p); idx.set(k, [...(idx.get(k) ?? []), p]);
    }
    for (const b of books) if (!usedB.has(b.id)) {
      const cand = idx.get(keyFn(b))?.find((p) => !usedP.has(p.id));
      if (cand) {
        usedB.add(b.id); usedP.add(cand.id);
        out.push(compare(b, cand, normalised && b.invoiceNo !== cand.invoiceNo));
      }
    }
  };
  pass((d) => `${d.gstin}|${d.invoiceNo.trim().toUpperCase()}`, false);
  pass((d) => `${d.gstin}|${normInvoice(d.invoiceNo)}`, true);

  // Pass 3: probable matches
  for (const b of books) if (!usedB.has(b.id)) {
    const cand = portal.find((p) => !usedP.has(p.id) && within(tax(p), tax(b)) && within(p.taxable, b.taxable) && (
      (p.gstin !== b.gstin && (editDistance(p.gstin, b.gstin) <= 2 || panOf(p.gstin) === panOf(b.gstin)) && normInvoice(p.invoiceNo) === normInvoice(b.invoiceNo)) ||
      (p.gstin === b.gstin && editDistance(normInvoice(p.invoiceNo), normInvoice(b.invoiceNo)) <= 1)
    ));
    if (cand) {
      usedB.add(b.id); usedP.add(cand.id);
      const facts: string[] = [];
      if (cand.gstin !== b.gstin) facts.push(`Vendor GSTIN in books is ${b.gstin}${isValidGstin(b.gstin) ? '' : ' (fails GSTIN checksum, likely a typo)'}; 2B shows ${cand.gstin}.`);
      else facts.push(`Invoice number "${b.invoiceNo}" in books vs "${cand.invoiceNo}" in 2B differs by one character.`);
      facts.push(`Amounts agree (${fmt(tax(b))} tax). Confirm and correct the books before claiming.`);
      out.push({ id: `${b.id}-${cand.id}`, bucket: 'probable', book: b, portal: cand, itcAtRisk: round2(tax(b)), facts });
    }
  }

  for (const b of books) if (!usedB.has(b.id)) {
    const facts = [`Vendor has not reported this invoice in GSTR-1 for the period, so it is absent from your GSTR-2B.`];
    if (!isValidGstin(b.gstin)) facts.push(`GSTIN ${b.gstin} in books fails validation.`);
    out.push({ id: b.id, bucket: 'missing_in_2b', book: b, itcAtRisk: round2(tax(b)), facts });
  }
  for (const p of portal) if (!usedP.has(p.id)) {
    out.push({ id: p.id, bucket: 'only_in_2b', portal: p, itcAtRisk: 0, facts: [
      `Vendor reported this invoice (${fmt(tax(p))} tax) but it is not in your purchase register.`,
      `Either a missed booking (unclaimed ITC) or an invoice you never received (confirm with vendor).`,
    ] });
  }
  return out;
}
