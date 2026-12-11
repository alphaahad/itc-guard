import { useEffect, useState, type ReactNode } from 'react';
import { EXPLAIN_SYSTEM, EMAIL_SYSTEM } from '../../api/explain';

const Bar = ({ label, v, max, tone }: { label: string; v: number; max: number; tone?: string }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr 60px', gap: 8, alignItems: 'center', fontSize: 12, margin: '4px 0' }}>
    <span>{label}</span>
    <span style={{ background: 'var(--panel)', border: '1px solid var(--line)', height: 12, borderRadius: 3 }}>
      <span style={{ display: 'block', height: '100%', width: `${(v / max) * 100}%`, background: tone ?? 'var(--accent)', borderRadius: 3 }} />
    </span>
    <span style={{ textAlign: 'right' }}>{v}</span>
  </div>
);

const slides: { title: string; body: ReactNode }[] = [
  {
    title: 'Problem & user need',
    body: (
      <>
        <p><strong>Every month, finance teams file GSTR-3B without knowing how much of the input tax credit (ITC) they claim is actually backed by GSTR-2B.</strong>
          Mismatches surface later as DRC-01C intimations, interest, or blocked working capital.</p>
        <div className="grid2">
          <div>
            <h3>Primary user</h3>
            <ul>
              <li><strong>AP / tax manager</strong> at a mid-to-large company: 500-5,000 purchase invoices a month, 9 days between 2B (14th) and 3B (20th).</li>
              <li>Today: Excel VLOOKUPs on GSTIN + invoice no., which break on "INV/26-27/0135" vs "INV-135"; 1-2 days per GSTIN; vendor follow-ups written by hand.</li>
              <li><strong>Need:</strong> "Tell me what I can safely claim today, what is at risk, why, and who to chase, before the 20th."</li>
            </ul>
            <h3>Second segment: banks & NBFCs</h3>
            <ul>
              <li>Opt for 50% ITC under Section 17(4), so every ₹1 mismatched costs ₹0.50: different prioritisation.</li>
              <li>Many state registrations; ISD distribution of common services is a monthly spreadsheet exercise.</li>
            </ul>
          </div>
          <div>
            <h3>Opportunity map (10 ideas → 1 pick)</h3>
            <table>
              <tbody>
                <tr><td><strong>Pre-3B ITC check (picked)</strong></td><td>hard deadline, ₹ visible, notice risk</td></tr>
                <tr><td>2B reconciliation copilot</td><td>folded into the pick</td></tr>
                <tr><td>Vendor compliance score</td><td>folded into the pick</td></tr>
                <tr><td>GST notice reply drafter</td><td>next</td></tr>
                <tr><td>Notification → PRD/test-case agent</td><td>internal PM tool</td></tr>
                <tr><td>BFSI 50% ITC + ISD engine</td><td>segment mode in MVP</td></tr>
                <tr><td>IRN/e-way bill check for invoice financing</td><td>new buyer: lenders</td></tr>
                <tr><td>GST-based MSME credit signals</td><td>lenders</td></tr>
                <tr><td>Employee expense ITC capture</td><td>HR/expense data</td></tr>
                <tr><td>GST on payroll recoveries</td><td>HR/payroll data</td></tr>
              </tbody>
            </table>
            <p className="small muted">Picked on: deadline urgency × rupee impact × can-demo-in-hours × fits an existing GSP/ASP product.</p>
          </div>
        </div>
      </>
    ),
  },
  {
    title: 'AI prompts & tools (1/2): discovery and design',
    body: (
      <>
        <table>
          <thead><tr><th>Step</th><th>Tool</th><th>What it produced</th><th>Time</th></tr></thead>
          <tbody>
            <tr><td>Problem discovery & use-case bank</td><td>Claude (chat)</td><td>10 candidate features across enterprise GST, BFSI and payroll data; scoring; pick</td><td>~15 min</td></tr>
            <tr><td>Personas & job stories</td><td>Claude</td><td>AP manager, CA-firm partner, NBFC tax head; "before the 20th" job story</td><td>~10 min</td></tr>
            <tr><td>Flow & screen list</td><td>Claude</td><td>Load → summary → exceptions explained → vendor chase → BFSI mode</td><td>~10 min</td></tr>
            <tr><td>Synthetic test data</td><td>Claude Code</td><td>Generator seeding every mismatch type into a 2B-shaped JSON + register CSV</td><td>~15 min</td></tr>
          </tbody>
        </table>
        <h3>Prompts actually used</h3>
        <pre>{`DISCOVERY
"Here is the role description and the assessment brief. Formulate the best plan.
Generate new use cases thoroughly, including for banks, NBFCs and investment
managers, who also have GST obligations."

DECIDE + BUILD
"Deadline is 4 PM. You decide the best main feature to pitch. Write a foolproof
plan, then begin development. Keep the UI very basic; we will restyle later."

TEST DATA (Claude Code)
"Generate a synthetic purchase register and a GSTR-2B JSON in the portal's
docdata.b2b[].inv[].items[] shape. Seed every mismatch type on purpose:
vendor not filed, value diff, IGST vs CGST/SGST, date diff, itcavl=N,
GSTIN typo, invoice-number formatting, invoices only in 2B."`}</pre>
        <p className="small muted">Design rule decided here: <strong>rules compute every rupee, AI only explains</strong>. This is what makes AI acceptable in a tax workflow.</p>
      </>
    ),
  },
  {
    title: 'AI prompts & tools (2/2): build and in-product AI',
    body: (
      <div className="grid2">
        <div>
          <h3>Build stack</h3>
          <ul>
            <li><strong>Claude Code</strong>: wrote the rules engine, tests, UI and deploy config from the plan</li>
            <li><strong>Gemini 2.5 Flash</strong> (in product): structured JSON output, temperature 0.2</li>
            <li><strong>Vite + React + TypeScript</strong>, <strong>Vitest</strong> (8 tests on the seeded data)</li>
            <li><strong>Vercel</strong>: one serverless function keeps the API key off the browser</li>
          </ul>
          <h3>Guardrails</h3>
          <ul>
            <li>Model receives only facts the engine produced: no raw ledgers</li>
            <li>JSON schema output; unknown IDs dropped</li>
            <li>Any AI error → rule-based text, so the workflow never blocks</li>
            <li>IMS action (Accept / Pending / Reject) is decided by rules, not the model</li>
          </ul>
        </div>
        <div>
          <h3>In-product prompt: mismatch explainer</h3>
          <pre>{EXPLAIN_SYSTEM}</pre>
          <h3>In-product prompt: vendor email (tone is an A/B variable)</h3>
          <pre>{EMAIL_SYSTEM}</pre>
        </div>
      </div>
    ),
  },
  {
    title: 'Prototype',
    body: (
      <>
        <p>Live at <a href="/?demo">this site's home page</a> (loads the synthetic sample). Source code is linked in the write-up.</p>
        <iframe src="/?demo" title="Live prototype" className="noprint" style={{ width: '100%', height: 300, border: '1px solid var(--line)', borderRadius: 6, marginBottom: 8 }} />
        <div className="grid2">
          <div>
            <h3>What works</h3>
            <ul>
              <li>Upload purchase register CSV + portal GSTR-2B JSON (or use synthetic sample)</li>
              <li>Matching with GSTIN checksum, invoice-number normalisation, ₹1/0.5% tolerance</li>
              <li>8 outcome buckets; ITC safe vs at risk; DRC-01C risk vs a configurable threshold</li>
              <li>"Explain with AI": reason + next step + suggested IMS action per exception</li>
              <li>Vendors ranked by ITC at risk; AI-drafted follow-up email (friendly / firm)</li>
              <li>Bank/NBFC mode: 50% option, same-PAN credit, ISD split by turnover</li>
            </ul>
          </div>
          <div>
            <h3>Sample run (synthetic data, Nov 2026)</h3>
            <table>
              <tbody>
                <tr><td>Invoices (books / 2B)</td><td className="num">60 / 57</td></tr>
                <tr><td>ITC in books</td><td className="num">₹81.27 L</td></tr>
                <tr><td>Safe to claim now</td><td className="num">₹63.86 L</td></tr>
                <tr><td>ITC at risk</td><td className="num">₹17.40 L</td></tr>
                <tr><td>DRC-01C risk</td><td className="num high">HIGH</td></tr>
                <tr><td>Exceptions explained</td><td className="num">20 in one click</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </>
    ),
  },
  {
    title: 'OKRs & dashboard',
    body: (
      <div className="grid2">
        <div>
          <h3>Objective: no surprise ITC loss at filing time</h3>
          <ul>
            <li><strong>KR1</strong> 80% of exceptions resolved before the 3B due date</li>
            <li><strong>KR2</strong> DRC-01C intimations per customer GSTIN down 50% in 2 quarters</li>
            <li><strong>KR3</strong> Reconciliation time: 2 days → 2 hours per GSTIN</li>
            <li><strong>KR4</strong> ≥ 90% of AI explanations rated "correct" by users</li>
            <li><strong>KR5</strong> 30% of activated GSTINs use it again in the next filing cycle</li>
          </ul>
          <h3>Guardrail metrics</h3>
          <ul>
            <li>Zero rupee differences between engine and filed 3B (audit sample)</li>
            <li>AI fallback rate &lt; 2%; p95 explain latency &lt; 6s</li>
          </ul>
        </div>
        <div className="panel">
          <strong>Mock dashboard: Nov cycle (illustrative)</strong>
          <div className="cards" style={{ marginTop: 8 }}>
            <div className="card"><div className="k">Resolved before 20th</div><div className="v low">74%</div></div>
            <div className="card"><div className="k">ITC recovered</div><div className="v">₹3.2 Cr</div></div>
            <div className="card"><div className="k">Explanations 👍</div><div className="v">91%</div></div>
          </div>
          <div className="small muted">Exceptions by type</div>
          <Bar label="Missing in 2B" v={412} max={412} tone="var(--high)" />
          <Bar label="Value mismatch" v={188} max={412} tone="var(--med)" />
          <Bar label="Probable match" v={133} max={412} />
          <Bar label="Tax head mismatch" v={61} max={412} />
          <Bar label="In 2B, not in books" v={97} max={412} tone="var(--low)" />
          <div className="small muted" style={{ marginTop: 8 }}>Vendor email reply rate: friendly 38% vs firm 46% (A/B)</div>
        </div>
      </div>
    ),
  },
  {
    title: 'Roll-out plan & AI feedback loop',
    body: (
      <div className="grid2">
        <div>
          <h3>Roll-out</h3>
          <ul>
            <li><strong>Week 0-2: design partners.</strong> 5 enterprise GSTINs + 3 CA firms run it in parallel to their Excel process for one 3B cycle; we compare outputs line by line.</li>
            <li><strong>Week 3-6: BFSI pilot.</strong> 2 lenders with multi-state registrations; validate 50% and ISD logic with their tax teams.</li>
            <li><strong>Week 7+: GA</strong> behind a feature flag, per-GSTIN opt-in, in-app "was this explanation right?" on every row.</li>
          </ul>
          <h3>What is never A/B tested</h3>
          <p>Tax logic. Every CBIC/GSTN change becomes rule changes + AI-drafted regression cases reviewed by a tax expert before release.</p>
        </div>
        <div>
          <h3>Continuous AI-driven A/B tests</h3>
          <table>
            <thead><tr><th>Variable</th><th>Variants (AI-generated)</th><th>Metric</th></tr></thead>
            <tbody>
              <tr><td>Vendor email tone</td><td>friendly / firm / bilingual</td><td>Vendor amends within 5 days</td></tr>
              <tr><td>Explanation style</td><td>short / step-by-step</td><td>Time to resolve; 👍 rate</td></tr>
              <tr><td>Nudge timing</td><td>day 12 vs day 16</td><td>% resolved before 20th</td></tr>
              <tr><td>Summary framing</td><td>₹ at risk vs notice risk first</td><td>Click-through to exceptions</td></tr>
            </tbody>
          </table>
          <h3>Loop</h3>
          <p>👎 + user correction → weekly prompt review → new prompt variant → shadow run on last cycle's data → A/B → winner promoted. LLM writes variants; humans approve.</p>
        </div>
      </div>
    ),
  },
];

export default function Deck() {
  const all = new URLSearchParams(window.location.search).has('all');
  const [i, setI] = useState(0);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) setI((x) => Math.min(slides.length - 1, x + 1));
      if (['ArrowLeft', 'PageUp'].includes(e.key)) setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const render = (s: (typeof slides)[number], n: number) => (
    <section className="slide" key={n}>
      <div className="kicker">ITC Guard · {n + 1} / {slides.length}</div>
      <h2>{s.title}</h2>
      {s.body}
    </section>
  );

  if (all) return <div className="print-all">{slides.map(render)}</div>;
  return (
    <div className="deck">
      {render(slides[i], i)}
      <div className="deck-nav small">
        <a href="/">← Prototype</a>
        <span className="row">
          <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>Prev</button>
          {i + 1} / {slides.length}
          <button onClick={() => setI(Math.min(slides.length - 1, i + 1))} disabled={i === slides.length - 1}>Next</button>
        </span>
        <span><a href="/deck?all">All slides / print</a> · <a href="/writeup">Write-up →</a></span>
      </div>
    </div>
  );
}
