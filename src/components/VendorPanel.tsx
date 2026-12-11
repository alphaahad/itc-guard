import { useState } from 'react';
import type { VendorRisk } from '../lib/risk';
import { draftEmail } from '../lib/ai';
import { inr } from './ui';

export function VendorPanel({ vendors, period, due }: { vendors: VendorRisk[]; period: string; due: string }) {
  const [sel, setSel] = useState<string>('');
  const [tone, setTone] = useState<'friendly' | 'firm'>('friendly');
  const [email, setEmail] = useState<{ text: string; usedAi: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const v = vendors.find((x) => x.gstin === sel);

  const draft = async (target: VendorRisk, t = tone) => {
    setSel(target.gstin); setBusy(true); setEmail(null); setCopied(false);
    setEmail(await draftEmail(target, period, due, t));
    setBusy(false);
  };
  const copy = async () => {
    if (!email) return;
    await navigator.clipboard.writeText(email.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <section className="block">
      <h2>Vendors to chase before {due}</h2>
      <p className="lede">Most ITC at risk sits with a few vendors. Draft one email per vendor that lists every invoice they need to fix.</p>
      <div className="split">
        <table className="grid" data-tour="vendors">
          <thead><tr><th>Vendor</th><th className="num">Invoices</th><th className="num">At risk</th><th></th></tr></thead>
          <tbody>
            {vendors.slice(0, 12).map((x) => (
              <tr key={x.gstin} className={x.gstin === sel ? 'sel' : ''}>
                <td>{x.name}{x.notFiled && <div className="small red">Filed no GSTR-1 this period</div>}</td>
                <td className="num">{x.exceptions}</td>
                <td className="num">{x.atRisk ? inr(x.atRisk) : '—'}</td>
                <td className="num"><button className="link" onClick={() => draft(x)} disabled={busy}>Draft email</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div>
          <div className="row between">
            <strong>{v ? `Email to ${v.name}` : 'Email draft'}</strong>
            <label className="row small" style={{ gap: 6 }}>
              Tone
              <select value={tone} onChange={(e) => { const t = e.target.value as 'friendly' | 'firm'; setTone(t); if (v) draft(v, t); }}>
                <option value="friendly">Friendly</option>
                <option value="firm">Firm</option>
              </select>
            </label>
          </div>
          {!v && <p className="faint">Pick a vendor on the left.</p>}
          {busy && <p className="faint">Drafting…</p>}
          {email && (
            <div className="fade-in">
              <pre className="email">{email.text}</pre>
              <div className="row between small">
                <span className="faint">{email.usedAi ? 'Drafted by AI from the engine’s findings' : 'Template draft (AI unavailable)'}</span>
                <button onClick={copy} className={copied ? 'confirmed' : ''}>{copied ? 'Copied' : 'Copy email'}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
