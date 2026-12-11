import type { Doc } from './types';
import { cleanGstin, normDate, round2 } from './normalize';

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? '').replace(/[₹,\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/** Minimal CSV parser (handles quoted fields with commas). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  const [head, ...body] = rows;
  const keys = head.map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

/**
 * Purchase register CSV. Expected columns (case-insensitive):
 * vendor_name, vendor_gstin, invoice_no, invoice_date, taxable_value, igst, cgst, sgst, common_service
 */
export function parseRegister(csv: string): Doc[] {
  return parseCsv(csv).map((r, i) => ({
    id: `B${i + 1}`,
    vendorName: r.vendor_name || r.supplier_name || '',
    gstin: cleanGstin(r.vendor_gstin || r.gstin || r.supplier_gstin || ''),
    invoiceNo: r.invoice_no || r.invoice_number || '',
    date: normDate(r.invoice_date || r.date || ''),
    taxable: num(r.taxable_value ?? r.taxable),
    igst: num(r.igst),
    cgst: num(r.cgst),
    sgst: num(r.sgst),
    common: /^(y|yes|true|1)$/i.test(r.common_service || ''),
  }));
}

/* GSTR-2B JSON as downloaded from the portal: data.docdata.b2b[].inv[] (items[] per rate). */
interface Inv2B {
  inum: string; dt: string; val?: number; itcavl?: string; rsn?: string;
  txval?: number; igst?: number; cgst?: number; sgst?: number;
  items?: { txval?: number; igst?: number; cgst?: number; sgst?: number }[];
}
interface Sup2B { ctin: string; trdnm?: string; supfildt?: string; inv: Inv2B[] }

export function parse2B(json: unknown): { docs: Doc[]; period: string; gstin: string } {
  const root = (json as { data?: unknown }).data ?? json;
  const r = root as { rtnprd?: string; gstin?: string; docdata?: { b2b?: Sup2B[] } };
  const docs: Doc[] = [];
  let k = 0;
  for (const s of r.docdata?.b2b ?? []) {
    for (const inv of s.inv ?? []) {
      const items = inv.items ?? [inv];
      const sum = (f: 'txval' | 'igst' | 'cgst' | 'sgst') => round2(items.reduce((a, it) => a + num(it[f]), 0));
      docs.push({
        id: `P${++k}`,
        vendorName: s.trdnm || '',
        gstin: cleanGstin(s.ctin),
        invoiceNo: inv.inum,
        date: normDate(inv.dt),
        taxable: sum('txval'),
        igst: sum('igst'),
        cgst: sum('cgst'),
        sgst: sum('sgst'),
        itcAvailable: (inv.itcavl ?? 'Y').toUpperCase() !== 'N',
        itcReason: inv.rsn || '',
        filedOn: s.supfildt ? normDate(s.supfildt) : undefined,
      });
    }
  }
  return { docs, period: r.rtnprd ?? '', gstin: r.gstin ?? '' };
}
