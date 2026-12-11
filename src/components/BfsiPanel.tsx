import type { BfsiResult } from '../lib/bfsi';
import { Card, inr, lakh } from './ui';

export function BfsiPanel({ r }: { r: BfsiResult }) {
  return (
    <div className="panel">
      <strong>Bank / NBFC mode: 50% ITC option (Section 17(4))</strong>
      <div className="small muted" style={{ marginBottom: 10 }}>
        Financial institutions that opt for this avail 50% of eligible ITC each month; the rest lapses.
        Credit from their own registrations (same PAN) is not restricted. Rules compute this; AI is not involved.
      </div>
      <div className="cards">
        <Card k="Eligible ITC (matched)" v={lakh(r.eligible)} />
        <Card k="Same-PAN credit (full)" v={lakh(r.samePanFull)} />
        <Card k="Claimable in GSTR-3B" v={lakh(r.claimable)} tone="low" />
        <Card k="Lapses under option" v={lakh(r.lapses)} />
        <Card k="Real cost of mismatches" v={lakh(r.atRiskEffective)} sub="At-risk ITC × 50%: prioritise accordingly" tone="medium" />
      </div>
      <strong>ISD preview: common input services ({inr(r.commonPool)} ITC, 50% = {inr(r.commonPool / 2)})</strong>
      <div className="small muted" style={{ marginBottom: 6 }}>Distributed to state registrations in the ratio of their turnover (sample turnovers, ₹ crore).</div>
      <table>
        <thead><tr><th>State registration</th><th className="num">Turnover</th><th className="num">Share</th><th className="num">ISD credit</th></tr></thead>
        <tbody>
          {r.isd.map((b) => (
            <tr key={b.state}><td>{b.state}</td><td className="num">{b.turnover.toLocaleString('en-IN')}</td><td className="num">{(b.share * 100).toFixed(1)}%</td><td className="num">{inr(b.credit)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
