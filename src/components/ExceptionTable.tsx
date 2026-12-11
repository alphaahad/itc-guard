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
    <div className="panel">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <strong>Mismatches, explained</strong>
        <div className="row">
          {aiState === 'ai' && <span className="small low">Explanations by AI (from rule-engine facts)</span>}
          {aiState === 'rules' && <span className="small medium">AI unavailable, showing rule-based explanations</span>}
          <button className="primary" onClick={onExplain} disabled={explaining}>{explaining ? 'Explaining…' : 'Explain with AI'}</button>
        </div>
      </div>
      <div className="tabs">
        <button className={tab === 'exceptions' ? 'on' : ''} onClick={() => setTab('exceptions')}>All exceptions ({rows.length - counts.matched})</button>
        {ORDER.filter((b) => counts[b] > 0).map((b) => (
          <button key={b} className={tab === b ? 'on' : ''} onClick={() => setTab(b)}>{BUCKET_LABEL[b]} ({counts[b]})</button>
        ))}
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>Vendor / invoice</th>
              <th>Status</th>
              <th className="num">ITC at risk</th>
              <th style={{ width: '42%' }}>Why, and what to do</th>
              <th>IMS</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const d = r.book ?? r.portal!;
              const e = expl[r.id];
              return (
                <tr key={r.id}>
                  <td>
                    <div>{d.vendorName}</div>
                    <div className="small muted">{d.invoiceNo} · {d.date}</div>
                    <div className="small muted" style={{ fontFamily: 'var(--mono)' }}>{d.gstin}</div>
                  </td>
                  <td><span className="tag">{BUCKET_LABEL[r.bucket]}</span>{r.normalisedMatch && <div className="small muted">format normalised</div>}</td>
                  <td className={`num ${e?.priority ?? ''}`}>{r.itcAtRisk ? inr(r.itcAtRisk) : '—'}</td>
                  <td>
                    {e ? (
                      <>
                        <div>{e.reason}</div>
                        <div style={{ marginTop: 4 }}><strong>Next:</strong> {e.action}</div>
                        <div className="small muted">{e.source === 'ai' ? 'AI' : 'Rules'}</div>
                      </>
                    ) : (
                      <div className="small">{r.facts.join(' ')}</div>
                    )}
                  </td>
                  <td>{e?.ims ?? '—'}</td>
                </tr>
              );
            })}
            {shown.length === 0 && <tr><td colSpan={5} className="muted">Nothing here.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
