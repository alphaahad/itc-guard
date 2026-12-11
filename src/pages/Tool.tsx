import { useEffect, useMemo, useState } from 'react';
import type { Doc } from '../lib/types';
import { parse2B, parseRegister } from '../lib/parse';
import { reconcile } from '../lib/match';
import { summarise } from '../lib/risk';
import { applyBfsi } from '../lib/bfsi';
import { fallbackExplain, type Explanation } from '../lib/fallback';
import { explainRows } from '../lib/ai';
import { Card, Header, lakh } from '../components/ui';
import { ExceptionTable } from '../components/ExceptionTable';
import { VendorPanel } from '../components/VendorPanel';
import { BfsiPanel } from '../components/BfsiPanel';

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
    catch (e) { setErr('Could not read files: ' + (e as Error).message); }
  };

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('demo')) loadSample();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => (data ? reconcile(data.books, data.portal) : []), [data]);
  const s = useMemo(() => (data ? summarise(rows, data.portal, data.period, { threshold }) : null), [rows, data, threshold]);
  const bfsiRes = useMemo(() => (data && s ? applyBfsi(rows, data.gstin, s.atRisk) : null), [rows, data, s]);
  const exceptions = rows.filter((r) => r.bucket !== 'matched');
  const shownExpl = useMemo(() => ({ ...Object.fromEntries(exceptions.map((r) => [r.id, fallbackExplain(r)])), ...expl }), [exceptions, expl]);

  const explain = async () => {
    setExplaining(true);
    const { map, usedAi } = await explainRows(exceptions);
    setExpl(map); setAiState(usedAi ? 'ai' : 'rules'); setExplaining(false);
  };

  return (
    <div className="wrap">
      <Header />

      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <strong>1. Load data</strong>
            <div className="small muted">Purchase register (CSV) + GSTR-2B (JSON as downloaded from the GST portal). Files stay in your browser.</div>
          </div>
          <button className="primary" onClick={loadSample}>Use sample data</button>
        </div>
        <div className="row small" style={{ marginTop: 10 }}>
          <label>Purchase register CSV <input type="file" accept=".csv" onChange={(e) => setRegFile(e.target.files?.[0] ?? null)} /></label>
          <label>GSTR-2B JSON <input type="file" accept=".json" onChange={(e) => setB2bFile(e.target.files?.[0] ?? null)} /></label>
          <button onClick={loadFiles} disabled={!regFile || !b2bFile}>Reconcile my files</button>
          <a href="/sample/purchase-register.csv" download>sample CSV</a>
          <a href="/sample/gstr2b.json" download>sample 2B</a>
        </div>
        {err && <div className="high small" style={{ marginTop: 8 }}>{err}</div>}
      </div>

      {data && s && (
        <>
          <div className="row small muted" style={{ marginBottom: 10, justifyContent: 'space-between' }}>
            <span>{data.source} · Return period {periodLabel(data.period)} · GSTIN {data.gstin} · {data.books.length} invoices in books, {data.portal.length} in 2B</span>
            <span className="row">
              <label><input type="checkbox" checked={bfsi} onChange={(e) => setBfsi(e.target.checked)} /> Bank / NBFC mode</label>
              <label>Notice threshold ₹ <input type="number" step={50000} value={threshold} onChange={(e) => setThreshold(+e.target.value || 0)} style={{ width: 110 }} /></label>
            </span>
          </div>

          <div className="cards">
            <Card k="GSTR-3B due" v={nice(s.dueDate)} sub={s.daysLeft >= 0 ? `${s.daysLeft} days left` : `${-s.daysLeft} days overdue`} tone={s.daysLeft <= 5 ? 'high' : undefined} />
            <Card k="ITC in your books" v={lakh(s.bookItc)} />
            <Card k="Safe to claim now" v={lakh(s.safeItc)} tone="low" sub="Backed by GSTR-2B" />
            <Card k="ITC at risk" v={lakh(s.atRisk)} tone="high" sub={`${exceptions.length - (s.counts.only_in_2b + s.counts.date_mismatch)} invoices need action`} />
            <Card k="DRC-01C notice risk" v={s.drcRisk.toUpperCase()} tone={s.drcRisk} sub={`Claiming as per books exceeds 2B by ${lakh(s.excessIfClaimedAsBooks)}`} />
            <Card k="In 2B, not in books" v={lakh(s.unbooked)} sub="Possible unclaimed ITC" />
          </div>

          {bfsi && bfsiRes && <BfsiPanel r={bfsiRes} />}

          <ExceptionTable rows={rows} counts={s.counts} expl={shownExpl} onExplain={explain} explaining={explaining} aiState={aiState} />

          <VendorPanel vendors={s.vendors} period={periodLabel(data.period)} due={nice(s.dueDate)} />

          <p className="small muted">
            How this works: a rules engine matches documents and computes every rupee (GSTIN checksum, invoice-number normalisation,
            ₹1 / 0.5% tolerance, tax-head and date checks). The AI only turns those facts into plain-English reasons, next steps and
            vendor emails, and never changes a number. The notice threshold is a setting, not legal advice.
          </p>
        </>
      )}
    </div>
  );
}
