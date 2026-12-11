// Generates SYNTHETIC sample data: a purchase register CSV and a GSTR-2B JSON for Nov 2026.
// All names, GSTINs and amounts are fictional. Every mismatch type is seeded on purpose.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sample');
mkdirSync(out, { recursive: true });

const CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const check = (s) => { let sum = 0; for (let i = 0; i < 14; i++) { const p = CH.indexOf(s[i]) * (i % 2 ? 2 : 1); sum += Math.floor(p / 36) + (p % 36); } return CH[(36 - (sum % 36)) % 36]; };
const gstin = (state, pan, ent = '1') => { const b = `${state}${pan}${ent}Z`; return b + check(b); };

let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const OWN_PAN = 'AABCZ4821K';
const OWN = gstin('27', OWN_PAN); // buyer: Maharashtra registration
const vendors = [
  ['Sahyadri Steel Traders', '27', 'AAHFS1234B', false],
  ['Deccan Office Supplies', '27', 'ABCFD5521M', false],
  ['Northwind Logistics LLP', '07', 'AAJFN7781Q', false],
  ['Lakeview IT Services', '29', 'AADCL3349R', true],
  ['Coastal Facility Mgmt', '27', 'AAECC8812P', true],
  ['Bluepeak Software', '29', 'AAKCB6621D', true],
  ['Indus Print House', '24', 'ABHFI9915C', false],
  ['Konkan Packaging Co', '27', 'AAPFK2210H', false], // will not file GSTR-1
  ['Greenline Power Systems', '33', 'AAGCG4471J', false],
  ['Ridge Security Services', '27', 'AAMFR5530L', true],
  ['Metro Courier Network', '07', 'AAQFM1188N', false],
  ['Sunrise Catering', '27', 'ADXPS7719K', false],
  ['Pinnacle Audit Advisors', '27', 'AARFP3307E', true],
  ['Vertex Cloud Hosting', '29', 'AAICV9043G', true],
  ['Harbor Furniture Works', '24', 'AAKFH2286S', false],
  ['Own branch - Karnataka', '29', OWN_PAN, true], // same PAN: inter-branch
].map(([name, st, pan, common]) => ({ name, gstin: gstin(st, pan), inter: st !== '27', common }));

const dt = (d) => `2026-11-${String(d).padStart(2, '0')}`;
const toPortalDate = (iso) => iso.split('-').reverse().join('-');

const books = [];
for (let i = 0; i < 60; i++) {
  const v = vendors[i % vendors.length];
  const taxable = Math.round((40000 + rnd() * 1400000) / 100) * 100;
  const t = Math.round(taxable * 0.18 * 100) / 100;
  books.push({
    vendor: v, inv: `INV/26-27/${String(100 + i * 7).padStart(4, '0')}`, date: dt(1 + Math.floor(rnd() * 29)),
    taxable, igst: v.inter ? t : 0, cgst: v.inter ? 0 : t / 2, sgst: v.inter ? 0 : t / 2,
  });
}

// Portal copy starts identical, then we seed differences.
const portal = books.map((b) => ({ ...b, rsn: '', itcavl: 'Y' }));
const drop = new Set();

// Vendor that did not file GSTR-1 at all
books.forEach((b, i) => { if (b.vendor.name.startsWith('Konkan')) drop.add(i); });
// Two more individual invoices missing
drop.add(2); drop.add(37);
// Invoice no. typed differently by vendor (should still match after normalisation)
portal[5].inv = 'INV-' + Number(books[5].inv.split('/').pop());
portal[11].inv = books[11].inv.replace(/\//g, '-');
portal[22].inv = 'inv ' + books[22].inv.split('/').pop();
// Value mismatches
for (const i of [4, 18, 29, 44]) { const f = i === 29 ? 1.12 : 0.9; const p = portal[i]; p.taxable = Math.round(p.taxable * f); for (const k of ['igst', 'cgst', 'sgst']) p[k] = Math.round(p[k] * f * 100) / 100; }
// Tax head mismatch (vendor charged IGST instead of CGST+SGST)
for (const i of [1, 9]) { const p = portal[i]; p.igst = p.cgst + p.sgst; p.cgst = 0; p.sgst = 0; }
// Date mismatch
portal[13].date = dt(Math.max(1, Number(books[13].date.slice(-2)) - 3));
portal[26].date = dt(Math.min(30, Number(books[26].date.slice(-2)) + 2));
// ITC not available in 2B (place-of-supply reason)
portal[20].itcavl = 'N'; portal[20].rsn = 'P';
// Probable matches: GSTIN typo in books, invoice no off by one char in books
{ const g = books[31].vendor.gstin; books[31] = { ...books[31], gstinOverride: g.slice(0, 7) + (g[7] === '9' ? '8' : '9') + g.slice(8) }; }
books[40] = { ...books[40], invOverride: books[40].inv.replace(/(\d)$/, (d) => String((Number(d) + 1) % 10)) };

// Invoices in 2B but not in books
const extra = [
  { vendor: vendors[2], inv: 'NWL/9981', date: dt(17), taxable: 212000 },
  { vendor: vendors[5], inv: 'BPS-2211', date: dt(25), taxable: 488000 },
  { vendor: vendors[8], inv: 'GPS/26-27/7712', date: dt(9), taxable: 97500 },
].map((e) => { const t = Math.round(e.taxable * 0.18 * 100) / 100; return { ...e, igst: e.vendor.inter ? t : 0, cgst: e.vendor.inter ? 0 : t / 2, sgst: e.vendor.inter ? 0 : t / 2, rsn: '', itcavl: 'Y' }; });

// ---- write purchase register CSV
const csv = ['vendor_name,vendor_gstin,invoice_no,invoice_date,taxable_value,igst,cgst,sgst,common_service'];
for (const b of books) csv.push([`"${b.vendor.name}"`, b.gstinOverride ?? b.vendor.gstin, b.invOverride ?? b.inv, toPortalDate(b.date), b.taxable, b.igst, b.cgst, b.sgst, b.vendor.common ? 'Y' : 'N'].join(','));
writeFileSync(join(out, 'purchase-register.csv'), csv.join('\n') + '\n');

// ---- write GSTR-2B JSON (portal shape: data.docdata.b2b[].inv[].items[])
const bySup = new Map();
[...portal.filter((_, i) => !drop.has(i)), ...extra].forEach((p) => {
  const g = p.vendor.gstin;
  if (!bySup.has(g)) bySup.set(g, { ctin: g, trdnm: p.vendor.name, supfildt: '11-12-2026', supprd: '112026', inv: [] });
  const items = [{ num: 1, rt: 18, txval: p.taxable, igst: p.igst, cgst: p.cgst, sgst: p.sgst, cess: 0 }];
  bySup.get(g).inv.push({ inum: p.inv, typ: 'R', dt: toPortalDate(p.date), val: Math.round((p.taxable + p.igst + p.cgst + p.sgst) * 100) / 100, pos: p.vendor.inter && !p.vendor.gstin.startsWith('27') ? '27' : '27', rev: 'N', itcavl: p.itcavl, rsn: p.rsn, diffprcnt: 1, srctyp: 'e-Invoice', items });
});
const g2b = { chksum: 'synthetic', data: { gstin: OWN, rtnprd: '112026', version: '2.1', gendt: '14-12-2026', docdata: { b2b: [...bySup.values()] } } };
writeFileSync(join(out, 'gstr2b.json'), JSON.stringify(g2b, null, 2));
console.log(`books=${books.length} portal=${portal.length - drop.size + extra.length} own=${OWN}`);
