import { useState } from 'react';
import type { VendorRisk } from '../lib/risk';
import { draftEmail } from '../lib/ai';
import { inr } from './ui';

export function VendorPanel({ vendors, period, due }: { vendors: VendorRisk[]; period: string; due: string }) {
  const [sel, setSel] = useState<string>('');
  const [tone, setTone] = useState<'friendly' | 'firm'>('friendly');
  const [email, setEmail] = useState<{ text: string; usedAi: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const v = vendors.find((x) => x.gstin === sel);

  const draft = async (target: VendorRisk) => {
    setSel(target.gstin); setBusy(true); setEmail(null);
    setEmail(await draftEmail(target, period, due, tone));
    setBusy(false);
  };

  return (
    <div className="grid2">
      <div className="panel">
        <strong>Vendors to chase</strong>
        <div className="small muted" style={{ marginBottom: 8 }}>Ranked by ITC at risk</div>
        <table>
          <thead><tr><th>Vendor</th><th className="num">Issues</th><th className="num">At risk</th><th></th></tr></thead>
          <tbody>
            {vendors.slice(0, 12).map((x) => (
              <tr key={x.gstin} style={x.gstin === sel ? { background: '#eef2ff' } : undefined}>
                <td>{x.name}{x.notFiled && <div className="small high">No GSTR-1 filed this period</div>}</td>
                <td className="num">{x.exceptions}</td>
                <td className="num">{x.atRisk ? inr(x.atRisk) : '—'}</td>
                <td><button onClick={() => draft(x)} disabled={busy}>Draft email</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <strong>Follow-up email</strong>
          <div className="row small">
            Tone
            <select value={tone} onChange={(e) => setTone(e.target.value as 'friendly' | 'firm')}>
              <option value="friendly">Friendly</option>
              <option value="firm">Firm</option>
            </select>
            {v && <button onClick={() => draft(v)} disabled={busy}>Redraft</button>}
          </div>
        </div>
        {!v && <p className="muted">Pick a vendor to draft a follow-up.</p>}
        {busy && <p className="muted">Drafting…</p>}
        {email && (
          <>
            <pre className="email">{email.text}</pre>
            <div className="row small">
              <span className="muted">{email.usedAi ? 'Drafted by AI from rule-engine facts' : 'Template draft (AI unavailable)'}</span>
              <button onClick={() => navigator.clipboard.writeText(email.text)}>Copy</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
