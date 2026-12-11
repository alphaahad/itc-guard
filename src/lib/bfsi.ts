import type { ResultRow } from './types';
import { tax } from './types';
import { panOf, round2 } from './normalize';

/**
 * Banks / NBFCs / financial institutions may opt under Section 17(4) to avail 50% of eligible ITC
 * each month; the rest lapses. Credit on supplies between their own registrations (same PAN) is not
 * restricted. All numbers here are illustrative and computed by rules, not by the AI.
 */
export interface BfsiResult {
  eligible: number;        // ITC safe to claim before the 50% rule
  samePanFull: number;     // inter-branch supplies (same PAN): full credit
  restrictedBase: number;  // remaining eligible ITC subject to 50%
  claimable: number;       // what goes into GSTR-3B
  lapses: number;          // lost under the option
  atRiskEffective: number; // real cash impact of mismatches under the 50% option
  isd: { state: string; turnover: number; share: number; credit: number }[];
  commonPool: number;
}

export const DEFAULT_BRANCHES = [
  { state: 'Maharashtra', turnover: 4200 },
  { state: 'Karnataka', turnover: 2600 },
  { state: 'Delhi', turnover: 1900 },
  { state: 'Tamil Nadu', turnover: 1300 },
];

export function applyBfsi(rows: ResultRow[], ownGstin: string, atRisk: number, branches = DEFAULT_BRANCHES): BfsiResult {
  const ownPan = panOf(ownGstin);
  let eligible = 0, samePanFull = 0, commonPool = 0;
  for (const r of rows) {
    if (!r.book || !(r.bucket === 'matched' || r.bucket === 'date_mismatch')) continue;
    const t = tax(r.book);
    eligible += t;
    if (panOf(r.book.gstin) === ownPan) samePanFull += t;
    if (r.book.common) commonPool += t;
  }
  const restrictedBase = eligible - samePanFull;
  const claimable = samePanFull + restrictedBase * 0.5;
  const total = branches.reduce((a, b) => a + b.turnover, 0);
  // ISD: common input services distributed to state registrations in the ratio of their turnover.
  const isd = branches.map((b) => ({ ...b, share: b.turnover / total, credit: round2((commonPool * 0.5 * b.turnover) / total) }));
  return {
    eligible: round2(eligible), samePanFull: round2(samePanFull), restrictedBase: round2(restrictedBase),
    claimable: round2(claimable), lapses: round2(eligible - claimable), atRiskEffective: round2(atRisk * 0.5),
    isd, commonPool: round2(commonPool),
  };
}
