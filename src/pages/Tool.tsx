import { useEffect, useMemo, useState } from 'react';
import type { Doc } from '../lib/types';
import { parse2B, parseRegister } from '../lib/parse';
import { reconcile } from '../lib/match';
import { summarise } from '../lib/risk';
import { applyBfsi } from '../lib/bfsi';
import { fallbackExplain, type Explanation } from '../lib/fallback';
import { explainRows } from '../lib/ai';
import { Masthead, lakh } from '../components/ui';
import { ExceptionTable } from '../components/ExceptionTable';
import { VendorPanel } from '../components/VendorPanel';
import { BfsiPanel } from '../components/BfsiPanel';
import { Tour, type TourStep } from '../components/Tour';

const TOUR_KEY = 'itc-guard-tour-seen';
const inFrame = window.self !== window.top;

interface Data { books: Doc[]; portal: Doc[]; period: string; gstin: string; source: string }

const periodLabel = (p: string) => (p.length === 6 ? new Date(+p.slice(2), +p.slice(0, 2) - 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' }) : p);
const nice = (iso: string) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default function Tool() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState('');
  const [threshold, setThreshold] = useState(500000);
  const [bfsi, setBfsi] = useState(false);
  const [expl, setExpl] = useState<Record<string, Explanation>>({});
  const [explaining, setExplaining] = useState(false);
  const [aiState, setAiState] = useState<'idle' | 'ai' | 'rules'>('idle');
  const [regFile, setRegFile] = useState<File | null>(null);
  const [b2bFile, setB2bFile] = useState<File | null>(null);
  const [touring, setTouring] = useState(false);

  const load = (books: Doc[], json: unknown, source: string) => {
    const p = parse2B(json);
    if (!books.length || !p.docs.length) throw new Error('One of the files has no rows. Check the column names.');
    setData({ books, portal: p.docs, period: p.period, gstin: p.gstin, source });
    setExpl({}); setAiState('idle'); setErr('');
  };

  const loadSample = async () => {
    try {
      const [csv, json] = await Promise.all([fetch('/sample/purchase-register.csv').then((r) => r.text()), fetch('/sample/gstr2b.json').then((r) => r.json())]);
      load(parseRegister(csv), json, 'Sample data (synthetic)');
    } catch (e) { setErr((e as Error).message); }
  };

  const loadFiles = async () => {
    if (!regFile || !b2bFile) return;
    try { load(parseRegister(await regFile.text()), JSON.parse(await b2bFile.text()), `${regFile.name} + ${b2bFile.name}`); }
    catch (e) { const m = (e as Error).message; setErr('Could not read files: ' + (e instanceof SyntaxError || /JSON/.test(m) ? 'the GSTR-2B file is not valid JSON. Download it again from the GST portal (Returns → GSTR-2B → Download JSON).' : m)); }
  };

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('demo')) {
      loadSample().then(() => {
        if (!inFrame && !localStorage.getItem(TOUR_KEY)) setTimeout(() => setTouring(true), 500);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => (data ? reconcile(data.books, data.portal) : []), [data]);
  const s = useMemo(() => (data ? summarise(rows, data.portal, data.period, { threshold }) : null), [rows, data, threshold]);
  const bfsiRes = useMemo(() => (data && s ? applyBfsi(rows, data.gstin, s.atRisk) : null), [rows, data, s]);
  const exceptions = rows.filter((r) => r.bucket !== 'matched');
  const shownExpl = useMemo(() => ({ ...Object.fromEntries(exceptions.map((r) => [r.id, fallbackExplain(r)])), ...expl }), [exceptions, expl]);

  const endTour = () => { setTouring(false); localStorage.setItem(TOUR_KEY, '1'); };
  const steps: TourStep[] = [
    { target: 'summary', title: 'Start with the answer', body: 'How much input tax credit you can safely claim this month, how much is at risk, and how many days are left before GSTR-3B is due. The ledger on the right shows the breakdown.' },
    { target: 'first-row', title: 'Every problem, worst first', body: 'Each invoice that doesn’t match GSTR-2B, sorted by rupees at risk, with the reason and the next step. Click “Explain with AI” above the list to get plain-English explanations.' },
    { target: 'vendors', title: 'Chase the right vendors', body: 'Most of the risk sits with a few vendors. Click “Draft email” for one email that lists every invoice that vendor needs to fix.' },
    { target: 'bfsi', title: 'Banks and NBFCs', body: 'Financial institutions on the 50% ITC option see different numbers. Tick this box to see what they can claim, and how common costs split across states.' },
  ];

  const explain = async () => {
    setExplaining(true);
    const { map, usedAi } = await explainRows(exceptions);
    setExpl(map); setAiState(usedAi ? 'ai' : 'rules'); setExplaining(false);
  };

  const needAction = s ? exceptions.length - (s.counts.only_in_2b + s.counts.date_mismatch) : 0;

  return (
    <div className="wrap">
      <Masthead page="tool" />

      {!data && (
        <section className="block">
          <h2>Start with two files</h2>
          <p className="lede">
            Your purchase register as CSV, and GSTR-2B as the JSON you download from the GST portal.
            Files are read in your browser; only the mismatch facts are sent to the AI for wording.
          </p>
          <div className="row" style={{ gap: 24 }}>
            <button className="primary" onClick={loadSample}>Try it with sample data</button>
            <span className="faint small">or</span>
            <label>Register CSV <input type="file" accept=".csv" onChange={(e) => setRegFile(e.target.files?.[0] ?? null)} /></label>
            <label>GSTR-2B JSON <input type="file" accept=".json" onChange={(e) => setB2bFile(e.target.files?.[0] ?? null)} /></label>
            <button onClick={loadFiles} disabled={!regFile || !b2bFile}>Reconcile</button>
          </div>
          <p className="small faint" style={{ marginTop: 12 }}>
            File formats: <a href="/sample/purchase-register.csv" download>sample register</a>, <a href="/sample/gstr2b.json" download>sample GSTR-2B</a>. All sample data is made up.
          </p>
          {err && <p className="small red">{err}</p>}
        </section>
      )}

      {data && s && (
        <>
          <section className="block statement fade-in" data-tour="summary">
            <div>
              <p className="headline">
                You can safely claim <strong>{lakh(s.safeItc)}</strong> of the {lakh(s.bookItc)} ITC in your books.{' '}
                <span className="risk">{lakh(s.atRisk)} is at risk</span> across {needAction} invoices.
              </p>
              <p className="meta">
                GSTR-3B for {periodLabel(data.period)} is due {nice(s.dueDate)}, {s.daysLeft === 0 ? 'today' : s.daysLeft === 1 ? 'tomorrow' : s.daysLeft > 1 ? `${s.daysLeft} days from today` : s.daysLeft === -1 ? 'yesterday' : `${-s.daysLeft} days ago`}.
              </p>
              <p className="meta small">
                <span className="mono">{data.gstin}</span>. {data.source}: {data.books.length} invoices in books, {data.portal.length} in GSTR-2B.{' '}
                <button className="link small" onClick={() => setData(null)}>Load other files</button>{' '}
                <button className="link small" onClick={() => setTouring(true)}>Take the tour</button>
              </p>
            </div>
            <table className="ledger">
              <tbody>
                <tr><td>ITC as per purchase register</td><td>{lakh(s.bookItc)}</td></tr>
                <tr><td>Backed by GSTR-2B, safe to claim</td><td className="green">{lakh(s.safeItc)}</td></tr>
                <tr><td>Not supported by GSTR-2B<span className="note">missing, mismatched or blocked</span></td><td className="red">{lakh(s.atRisk)}</td></tr>
                <tr><td>In GSTR-2B but not in your books<span className="note">possible credit you haven't booked</span></td><td>{lakh(s.unbooked)}</td></tr>
                <tr className="total">
                  <td>DRC-01C notice risk if you claim as per books<span className="note" style={{ fontWeight: 400 }}>excess over 2B: {lakh(s.excessIfClaimedAsBooks)}</span></td>
                  <td className={s.drcRisk}>{s.drcRisk === 'high' ? 'High' : s.drcRisk === 'medium' ? 'Medium' : 'Low'}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="block row small" style={{ gap: 24, paddingTop: 12, paddingBottom: 12 }}>
            <label className="row" data-tour="bfsi" style={{ gap: 6 }}><input type="checkbox" checked={bfsi} onChange={(e) => setBfsi(e.target.checked)} /> We are a bank or NBFC (50% ITC option)</label>
            <label className="row" style={{ gap: 6 }}>Notice threshold ₹ <input type="number" min={0} step={50000} value={threshold} onChange={(e) => setThreshold(Math.max(0, +e.target.value || 0))} style={{ width: 120 }} /></label>
            <span className="faint">The threshold is a setting, not a legal limit.</span>
          </section>

          {bfsi && bfsiRes && <BfsiPanel r={bfsiRes} />}

          <ExceptionTable rows={rows} counts={s.counts} expl={shownExpl} onExplain={explain} explaining={explaining} aiState={aiState} />

          <VendorPanel vendors={s.vendors} period={periodLabel(data.period)} due={nice(s.dueDate)} />
          {touring && <Tour steps={steps} onClose={endTour} />}

          <section className="block">
            <p className="small muted" style={{ maxWidth: '75ch' }}>
              How the numbers are made: a rules engine matches invoices (GSTIN checksum, invoice-number clean-up, ₹1 or 0.5% tolerance,
              tax-head and date checks) and computes every rupee. The AI only rewrites those findings as reasons, next steps and emails.
              It never changes a number.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
