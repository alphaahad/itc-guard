import { useState } from 'react';
import type { Bucket, ResultRow } from '../lib/types';
import { BUCKET_LABEL } from '../lib/types';
import type { Explanation } from '../lib/fallback';
import { inr } from './ui';

const ORDER: Bucket[] = ['missing_in_2b', 'value_mismatch', 'tax_head_mismatch', 'itc_blocked', 'probable', 'only_in_2b', 'date_mismatch', 'matched'];

export function ExceptionTable({ rows, counts, expl, onExplain, explaining, aiState }: {
  rows: ResultRow[];
  counts: Record<Bucket, number>;
  expl: Record<string, Explanation>;
  onExplain: () => void;
  explaining: boolean;
  aiState: 'idle' | 'ai' | 'rules';
}) {
  const [tab, setTab] = useState<Bucket | 'exceptions'>('exceptions');
  const shown = rows
    .filter((r) => (tab === 'exceptions' ? r.bucket !== 'matched' : r.bucket === tab))
    .sort((a, b) => b.itcAtRisk - a.itcAtRisk);

  return (
    <section className="block">
      <div className="row between">
        <div>
          <h2>What doesn't match, and what to do about it</h2>
          <p className="lede" style={{ marginBottom: 0 }}>
            Sorted by rupees at risk. The rules engine finds each problem; AI rewrites it in plain English and suggests the next step.
          </p>
        </div>
        <div className="row">
          {aiState === 'ai' && <span className="small green">Explained by AI</span>}
          {aiState === 'rules' && <span className="small amber">AI unavailable, showing rule-based text</span>}
          <button className="primary" data-tour="explain" onClick={onExplain} disabled={explaining}>{explaining ? 'Explaining…' : 'Explain with AI'}</button>
        </div>
      </div>

      <div className="filters">
        <button className={tab === 'exceptions' ? 'on' : ''} onClick={() => setTab('exceptions')}>Needs attention<span className="count">{rows.length - counts.matched}</span></button>
        {ORDER.filter((b) => counts[b] > 0).map((b) => (
          <button key={b} className={tab === b ? 'on' : ''} onClick={() => setTab(b)}>{BUCKET_LABEL[b]}<span className="count">{counts[b]}</span></button>
        ))}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table className="grid">
          <thead>
            <tr>
              <th style={{ width: '22%' }}>Vendor and invoice</th>
              <th style={{ width: '15%' }}>Status</th>
              <th className="num" style={{ width: '11%' }}>ITC at risk</th>
              <th>Why, and the next step</th>
              <th style={{ width: '8%' }}>IMS</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r, idx) => {
              const d = r.book ?? r.portal!;
              const e = expl[r.id];
              return (
                <tr key={r.id} data-tour={idx === 0 ? 'first-row' : undefined}>
                  <td>
                    <div>{d.vendorName}</div>
                    <div className="small faint">{d.invoiceNo}, {d.date}</div>
                    <div className="mono faint">{d.gstin}</div>
                  </td>
                  <td><span className={`status ${e?.priority ?? ''}`}>{BUCKET_LABEL[r.bucket]}</span>{r.normalisedMatch && <div className="small faint">number format differed</div>}</td>
                  <td className={`num ${r.itcAtRisk ? '' : 'faint'}`}>{r.itcAtRisk ? inr(r.itcAtRisk) : '—'}</td>
                  <td key={e?.source}>
                    {e ? (
                      <div className="fade-in">
                        <div>{e.reason}</div>
                        <div style={{ marginTop: 4 }} className="muted">→ {e.action}</div>
                      </div>
                    ) : (
                      <div className="small">{r.facts.join(' ')}</div>
                    )}
                  </td>
                  <td>{e?.ims ?? '—'}</td>
                </tr>
              );
            })}
            {shown.length === 0 && <tr><td colSpan={5} className="faint">Nothing here.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
