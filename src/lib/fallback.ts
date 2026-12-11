import type { Bucket, ResultRow } from './types';
import type { VendorRisk } from './risk';

export type ImsAction = 'Accept' | 'Pending' | 'Reject' | '—';

export interface Explanation {
  id: string;
  reason: string;
  action: string;
  ims: ImsAction;
  priority: 'high' | 'medium' | 'low';
  source: 'ai' | 'rules';
}

/** Suggested action in the Invoice Management System (IMS). Rules decide; the AI may only rephrase. */
export const IMS_SUGGESTION: Record<Bucket, ImsAction> = {
  matched: 'Accept',
  date_mismatch: 'Accept',
  probable: 'Pending',
  value_mismatch: 'Pending',
  tax_head_mismatch: 'Pending',
  itc_blocked: 'Pending',
  missing_in_2b: '—',
  only_in_2b: 'Pending',
};

export const TEMPLATES: Record<Bucket, { reason: string; action: string }> = {
  matched: { reason: 'Books and GSTR-2B agree.', action: 'Claim in GSTR-3B.' },
  date_mismatch: { reason: 'Same invoice and amount; only the date was recorded differently.', action: 'Claim it. Correct the date in your books so the audit trail matches.' },
  probable: { reason: 'Looks like the same invoice, but a GSTIN or invoice number was typed differently.', action: 'Verify against the physical invoice, fix the books, then claim.' },
  value_mismatch: { reason: 'The vendor reported a different amount than you booked.', action: 'Claim no more than the 2B amount now; ask the vendor to amend GSTR-1 or issue a debit/credit note, and correct your books if they are wrong.' },
  tax_head_mismatch: { reason: 'Vendor charged IGST where you expected CGST+SGST (or the reverse); place of supply may be wrong.', action: 'Hold the credit; ask the vendor to amend in GSTR-1. Wrong-head tax is not adjustable by you.' },
  itc_blocked: { reason: 'GSTR-2B itself marks this credit as not available (e.g. place-of-supply rule).', action: 'Do not claim. Check whether the vendor should have billed a different state registration.' },
  missing_in_2b: { reason: 'Vendor has not filed this invoice in GSTR-1, so the credit is not in your 2B.', action: 'Defer the credit; chase the vendor to file before the 3B due date. Consider holding payment.' },
  only_in_2b: { reason: 'Vendor filed an invoice that is not in your books.', action: 'Find the invoice: book it (credit you are missing) or reject it in IMS if never received.' },
};

export function fallbackExplain(r: ResultRow, highValue = 100000): Explanation {
  const t = TEMPLATES[r.bucket];
  return {
    id: r.id,
    reason: r.facts.length ? r.facts.join(' ') : t.reason,
    action: t.action,
    ims: IMS_SUGGESTION[r.bucket],
    priority: r.itcAtRisk >= highValue ? 'high' : r.itcAtRisk > 0 ? 'medium' : 'low',
    source: 'rules',
  };
}

const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

export function fallbackEmail(v: VendorRisk, period: string, due: string, tone: 'friendly' | 'firm' = 'friendly'): string {
  const firm = tone === 'firm';
  const lines = v.rows.map((r) => {
    const d = r.book ?? r.portal!;
    return `- Invoice ${d.invoiceNo} dated ${d.date}: ${r.facts[0]}`;
  });
  return [
    firm ? `Subject: Required by ${due}: GST filing for ${v.exceptions} invoice(s)` : `Subject: GST: action needed on ${v.exceptions} invoice(s) before ${due}`,
    '',
    firm ? `${v.name} team,` : `Dear ${v.name} team,`,
    '',
    `While reconciling our GSTR-2B for period ${period}, we found the following invoices from your GSTIN ${v.gstin} need attention:`,
    '',
    ...lines,
    '',
    firm
      ? `Input tax credit of ${inr(v.atRisk)} depends on these. Please file or amend them in your GSTR-1/IFF by ${due} and confirm by reply. We may hold the related payments until they appear in our GSTR-2B.`
      : `Input tax credit of about ${inr(v.atRisk)} depends on these. Could you please file or amend them in your GSTR-1/IFF before ${due}?`,
    '',
    firm ? 'Regards,' : 'Thank you,',
    'Accounts Payable',
  ].join('\n');
}
