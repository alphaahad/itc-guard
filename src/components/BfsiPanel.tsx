import type { BfsiResult } from '../lib/bfsi';
import { inr, lakh } from './ui';

export function BfsiPanel({ r }: { r: BfsiResult }) {
  return (
    <section className="block fade-in">
      <h2>Bank and NBFC view: the 50% option under Section 17(4)</h2>
      <p className="lede">
        Banks, NBFCs and other financial institutions that choose this option claim 50% of eligible ITC each month, and the rest lapses.
        Credit from their own registrations (same PAN) is not restricted. So each rupee of mismatch really costs them fifty paise.
      </p>
      <div className="split">
        <table className="ledger">
          <tbody>
            <tr><td>Eligible ITC (matched to 2B)</td><td>{lakh(r.eligible)}</td></tr>
            <tr><td>Less: credit from own branches, claimed in full</td><td>{lakh(r.samePanFull)}</td></tr>
            <tr><td>Subject to 50% restriction</td><td>{lakh(r.restrictedBase)}</td></tr>
            <tr><td>Lapses this month</td><td className="faint">{lakh(r.lapses)}</td></tr>
            <tr className="total"><td>Claim in GSTR-3B</td><td>{lakh(r.claimable)}</td></tr>
            <tr><td>Actual cost of current mismatches<span className="note">ITC at risk × 50%</span></td><td className="red">{lakh(r.atRiskEffective)}</td></tr>
          </tbody>
        </table>
        <div>
          <strong>ISD preview: common services split across state registrations</strong>
          <p className="small muted" style={{ margin: '4px 0 8px' }}>
            {inr(r.commonPool)} of ITC on common services; 50% ({inr(r.commonPool / 2)}) distributed in the ratio of each state's turnover. Turnovers are sample figures, ₹ crore.
          </p>
          <table className="grid">
            <thead><tr><th>State</th><th className="num">Turnover</th><th className="num">Share</th><th className="num">ISD credit</th></tr></thead>
            <tbody>
              {r.isd.map((b) => (
                <tr key={b.state}><td>{b.state}</td><td className="num">{b.turnover.toLocaleString('en-IN')}</td><td className="num">{(b.share * 100).toFixed(1)}%</td><td className="num">{inr(b.credit)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
