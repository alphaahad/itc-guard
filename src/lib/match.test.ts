import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gstinCheckDigit, isValidGstin, normInvoice } from './normalize';
import { parse2B, parseRegister } from './parse';
import { reconcile } from './match';
import { summarise, dueDateFor } from './risk';
import { applyBfsi } from './bfsi';
import { tax } from './types';

const dir = join(__dirname, '..', '..', 'public', 'sample');
const books = parseRegister(readFileSync(join(dir, 'purchase-register.csv'), 'utf8'));
const { docs: portal, period, gstin } = parse2B(JSON.parse(readFileSync(join(dir, 'gstr2b.json'), 'utf8')));
const rows = reconcile(books, portal);
const count = (b: string) => rows.filter((r) => r.bucket === b).length;

describe('normalisation', () => {
  it('validates GSTIN checksum', () => {
    expect(isValidGstin(gstin)).toBe(true);
    expect(isValidGstin(gstin.slice(0, 14) + (gstin[14] === 'A' ? 'B' : 'A'))).toBe(false);
    expect(gstinCheckDigit('27AAPFU0939F1Z')).toBe('V'); // well-known public example
  });
  it('treats differently typed invoice numbers as equal', () => {
    expect(normInvoice('INV/26-27/0135')).toBe('135');
    expect(normInvoice('INV-135')).toBe('135');
    expect(normInvoice('inv 0135')).toBe('135');
    expect(normInvoice('INV-26-27-0135')).toBe('135');
    expect(normInvoice('INV/2026-27/0135')).toBe('135');
  });
});

describe('reconciliation of seeded sample', () => {
  it('parses both sides', () => {
    expect(books).toHaveLength(60);
    expect(portal).toHaveLength(57);
    expect(period).toBe('112026');
  });
  it('puts every seeded case in the right bucket', () => {
    expect(count('missing_in_2b')).toBe(6); // 4 from non-filing vendor + 2 individual
    expect(count('value_mismatch')).toBe(4);
    expect(count('tax_head_mismatch')).toBe(2);
    expect(count('date_mismatch')).toBe(2);
    expect(count('itc_blocked')).toBe(1);
    expect(count('probable')).toBe(2);
    expect(count('only_in_2b')).toBe(3);
    expect(count('matched')).toBe(43);
    expect(rows.filter((r) => r.normalisedMatch).length).toBe(3);
  });
  it('accounts for every document exactly once', () => {
    const b = rows.filter((r) => r.book).length, p = rows.filter((r) => r.portal).length;
    expect(b).toBe(60);
    expect(p).toBe(57);
  });
  it('summary totals reconcile', () => {
    const s = summarise(rows, portal, period, { threshold: 500000, today: new Date('2026-12-11T10:00:00') });
    const bookTotal = books.reduce((a, d) => a + tax(d), 0);
    expect(s.bookItc).toBeCloseTo(bookTotal, 0);
    expect(s.atRisk).toBeGreaterThan(0);
    expect(s.dueDate).toBe('2026-12-20');
    expect(s.daysLeft).toBe(9);
    expect(s.vendors[0].atRisk).toBeGreaterThanOrEqual(s.vendors[s.vendors.length - 1].atRisk);
    expect(s.vendors.find((v) => v.name.startsWith('Konkan'))?.notFiled).toBe(true);
  });
  it('BFSI 50% option leaves same-PAN credit whole', () => {
    const s = summarise(rows, portal, period, { threshold: 500000 });
    const r = applyBfsi(rows, gstin, s.atRisk);
    expect(r.claimable).toBeCloseTo(r.samePanFull + (r.eligible - r.samePanFull) / 2, 1);
    expect(r.isd.reduce((a, b) => a + b.credit, 0)).toBeCloseTo(r.commonPool / 2, 0);
  });
  it('due date rolls over the year', () => {
    expect(dueDateFor('122026')).toBe('2027-01-20');
  });
});
