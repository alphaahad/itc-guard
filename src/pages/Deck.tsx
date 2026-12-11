import { useEffect, useState, type ReactNode } from 'react';
import { EXPLAIN_SYSTEM, EMAIL_SYSTEM } from '../../api/explain';

/** Real user feedback goes here once collected. Empty = the deck says so honestly. */
const FEEDBACK: { who: string; quote: string }[] = [];

/* Impact model for one mid-size customer. Every input is an assumption shown on the slide. */
const M = {
  invoices: 2000,          // purchase invoices per month
  itcPerInvoice: 9000,     // average ITC per invoice, ₹
  unsupportedShare: 0.05,  // share of ITC not backed by 2B at first pass (sample data shows 21%)
  fixedBeforeDue: 0.6,     // share of that fixed by vendors before the 20th with ITC Guard
  gstins: 5,               // state registrations
  hoursBefore: 16,         // manual reconciliation per GSTIN per month
  hoursAfter: 2,
};
const itcMonth = M.invoices * M.itcPerInvoice;
const atRisk = itcMonth * M.unsupportedShare;
const unblockedYear = atRisk * M.fixedBeforeDue * 12;
const hoursSaved = (M.hoursBefore - M.hoursAfter) * M.gstins;
const L = (n: number) => '₹' + (n / 100000).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' L';
const Cr = (n: number) => '₹' + (n / 10000000).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' Cr';

const Bar = ({ label, v, max, tone }: { label: string; v: number; max: number; tone?: string }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr 50px', gap: 8, alignItems: 'center', fontSize: 13, margin: '5px 0' }}>
    <span>{label}</span>
    <span style={{ background: 'var(--tint)', height: 8, borderRadius: 2 }}>
      <span style={{ display: 'block', height: '100%', width: `${(v / max) * 100}%`, background: tone ?? 'var(--ink)', borderRadius: 2 }} />
    </span>
    <span style={{ textAlign: 'right' }}>{v}</span>
  </div>
);

const slides: { title: string; body: ReactNode }[] = [
  {
    title: 'Every month, finance teams file GSTR-3B without knowing which credit will hold',
    body: (
      <>
        <div className="split">
          <div>
            <p className="big red">{L(atRisk)}</p>
            <p className="bigline">of input tax credit a month that GSTR-2B doesn't back, for a typical company with {M.invoices.toLocaleString('en-IN')} purchase invoices. Most teams find out after filing.</p>
          </div>
          <div>
            <h3 style={{ marginTop: 0 }}>Who feels it</h3>
            <p><strong>The accounts-payable or tax manager.</strong> GSTR-2B lands on the 14th and GSTR-3B is due on the 20th. In those six days they match thousands of invoices in Excel. Matching breaks on small things like "INV/26-27/0135" vs "INV-135", and they chase vendors by hand.</p>
            <p><strong>What they need:</strong> "Tell me what I can safely claim today, what is at risk and why, and who to chase, before the 20th."</p>
            <p><strong>Banks and NBFCs feel it differently.</strong> Under the 50% option in Section 17(4), each mismatched rupee costs them fifty paise. They also split common costs across many state registrations every month.</p>
          </div>
        </div>
        <div className="figs">
          <div><div className="n">1.13 crore</div><div className="t">GSTR-3B returns filed every month, each one a reconciliation</div></div>
          <div><div className="n">₹61,545 crore</div><div className="t">fake ITC detected in FY25 across 25,009 fake firms. Their buyers lose that credit.</div></div>
          <div><div className="n">Since Aug 2023</div><div className="t">GSTN flags 3B claims above 2B automatically (DRC-01C, Rule 88D)</div></div>
        </div>
        <p className="src">
          Sources: GSTN "9 years of GST" report (active taxpayers 1.67 crore, Jun 2026); GSTR-3B filers 1.13 crore as of Apr 2023 (latest public count);
          fake-ITC figure from the Finance Ministry as reported by PTI, FY 2024-25; Rule 88D inserted by Notification 38/2023-CT.
          The {L(atRisk)} figure comes from the impact model on slide 5.
        </p>
      </>
    ),
  },
  {
    title: 'How AI got me from problem to plan in under an hour',
    body: (
      <div className="split">
        <div>
          <table className="grid">
            <thead><tr><th>Step</th><th>Tool</th><th>Output</th></tr></thead>
            <tbody>
              <tr><td>Find the problem</td><td>Claude</td><td>10 candidate features across enterprise GST, BFSI and payroll data, scored and one picked</td></tr>
              <tr><td>Personas and job story</td><td>Claude</td><td>AP manager, CA-firm partner, NBFC tax head. The job story: "before the 20th"</td></tr>
              <tr><td>Flow and screens</td><td>Claude</td><td>Load files → what's safe → what's wrong and why → who to chase → BFSI view</td></tr>
              <tr><td>Test data</td><td>Claude Code</td><td>Generator that plants every mismatch type in a GSTR-2B-shaped file</td></tr>
              <tr><td>Design</td><td>Claude</td><td>Turned saved design references into a reusable review checklist, then restyled the app as a printed ledger and added a guided tour</td></tr>
            </tbody>
          </table>
          <p className="small muted" style={{ marginTop: 16 }}>Picked from 10 ideas I scored on deadline urgency, rupee impact, whether it could be demoed in hours, and fit with an existing GST product. Also considered: a notice-reply drafter, a vendor compliance score, invoice checks for lenders, ITC on employee expenses.</p>
          <p className="small muted" style={{ marginTop: 16 }}><strong>The design decision made here:</strong> rules compute every rupee and AI only explains. That split is what makes AI acceptable in a tax workflow.</p>
        </div>
        <div>
          <h3 style={{ marginTop: 0 }}>Prompts actually used</h3>
          <pre>{`DISCOVERY
"Here is the role and the assessment brief. Formulate the best plan.
Generate new use cases thoroughly, including for banks, NBFCs and
investment managers, who also have GST obligations."

DECIDE AND BUILD
"You decide the best main feature to pitch. Write a foolproof plan,
then begin development. Keep the UI very basic."

TEST DATA (Claude Code)
"Generate a purchase register and a GSTR-2B JSON in the portal's
docdata.b2b[].inv[].items[] shape. Seed every mismatch type:
vendor not filed, value diff, IGST vs CGST/SGST, date diff,
itcavl=N, GSTIN typo, invoice-number formatting, only-in-2B."`}</pre>
        </div>
      </div>
    ),
  },
  {
    title: 'How AI works inside the product, with guardrails',
    body: (
      <div className="split">
        <div>
          <h3 style={{ marginTop: 0 }}>Stack</h3>
          <ul>
            <li><strong>Claude Code</strong> built the rules engine, 8 tests, UI and deploy setup from the plan</li>
            <li><strong>Gemini 3.5 Flash-Lite</strong> in the product (fast, and the task is rewording facts), falling back to other Flash models if busy: JSON-schema output, temperature 0.2</li>
            <li><strong>React + TypeScript + Vite</strong>, <strong>Vitest</strong>, <strong>Vercel</strong> (the API key stays on the server)</li>
          </ul>
          <h3>Guardrails</h3>
          <ul>
            <li>The model sees only the facts the engine found, never the raw ledger</li>
            <li>Output must match a schema. Unknown invoice IDs are dropped</li>
            <li>If AI fails, rule-based text appears and the work never blocks</li>
            <li>The next step and the IMS action (Accept, Pending, Reject) come from tax rules; the model may only word them. Added after a live test where it gave wrong tax-head advice</li>
          </ul>
        </div>
        <div>
          <h3 style={{ marginTop: 0 }}>Prompt: explain a mismatch</h3>
          <pre>{EXPLAIN_SYSTEM}</pre>
          <h3>Prompt: vendor email (tone is tested A/B)</h3>
          <pre>{EMAIL_SYSTEM}</pre>
        </div>
      </div>
    ),
  },
  {
    title: 'From two days in Excel to one screen before the 20th',
    body: (
      <>
        <div className="ba">
          <div>
            <h3>Today</h3>
            <ol>
              <li>Download GSTR-2B, export the purchase register</li>
              <li>VLOOKUP on GSTIN + invoice number; it breaks on formatting</li>
              <li>Check mismatches one by one, in a second spreadsheet</li>
              <li>Write vendor emails by hand</li>
              <li>Guess what to claim, and hope there's no DRC-01C</li>
            </ol>
            <p className="time">~2 days</p>
            <p className="small faint">per GSTIN, per month</p>
          </div>
          <div>
            <h3>With ITC Guard</h3>
            <ol>
              <li>Drop in both files</li>
              <li>See "safe to claim" and "at risk" in one sentence</li>
              <li>Every mismatch explained, sorted by rupees, with the next step</li>
              <li>One AI-drafted email per vendor, listing all their invoices</li>
              <li>Claim with confidence; check DRC-01C risk before filing</li>
            </ol>
            <p className="time">~2 hours</p>
            <p className="small faint">mostly spent on vendor follow-up</p>
          </div>
        </div>
        <iframe src="/app?demo" title="Live prototype" className="noprint" style={{ width: '100%', height: 200, border: '1px solid var(--rule)', borderRadius: 3, marginTop: 16 }} />
        <p className="small muted">Working prototype: <a href="/app?demo">open it</a>. It loads synthetic data. Source code is linked in the write-up.</p>
      </>
    ),
  },
  {
    title: "What it's worth to one customer, and how we'll know",
    body: (
      <>
        <div className="figs" style={{ marginTop: 0 }}>
          <div><div className="n">{L(unblockedYear)}</div><div className="t">a year of ITC claimed on time instead of deferred: working capital not stuck with the government</div></div>
          <div><div className="n">{hoursSaved} hours</div><div className="t">of reconciliation saved a month across {M.gstins} registrations</div></div>
          <div><div className="n">18% a year</div><div className="t">interest under Section 50 avoided on credit that should not have been claimed</div></div>
        </div>
        <p className="small faint">
          Model, not measured: {M.invoices.toLocaleString('en-IN')} invoices a month × ₹{M.itcPerInvoice.toLocaleString('en-IN')} average ITC = {Cr(itcMonth)} ITC a month.
          {' '}{M.unsupportedShare * 100}% not backed by 2B at first pass (our sample file shows 21%) = {L(atRisk)}.
          {' '}{M.fixedBeforeDue * 100}% fixed by vendors before the 20th. Manual reconciliation {M.hoursBefore} hours to {M.hoursAfter} hours per registration.
        </p>
        <div className="split">
          <div>
            <h3>Objective: no surprise ITC loss at filing time</h3>
            <ul>
              <li><strong>KR1</strong> 80% of exceptions resolved before the 3B due date</li>
              <li><strong>KR2</strong> DRC-01C intimations per customer down 50% in 2 quarters</li>
              <li><strong>KR3</strong> Reconciliation time from 2 days to 2 hours per GSTIN</li>
              <li><strong>KR4</strong> 90% of AI explanations rated correct by users</li>
              <li><strong>KR5</strong> 30% of activated GSTINs come back the next filing cycle</li>
            </ul>
            <p className="small muted">Guardrails: zero rupee difference between the engine and the filed 3B in audit samples; AI fallback rate under 2%.</p>
          </div>
          <div>
            <h3>Dashboard mock-up (illustrative numbers)</h3>
            <table className="ledger">
              <tbody>
                <tr><td>Exceptions resolved before the 20th</td><td>74%</td></tr>
                <tr><td>ITC unblocked after vendor follow-up, all pilot customers</td><td>₹3.2 Cr</td></tr>
                <tr><td>AI explanations rated correct</td><td>91%</td></tr>
              </tbody>
            </table>
            <div style={{ marginTop: 10 }}>
              <Bar label="Missing in 2B" v={412} max={412} tone="var(--red)" />
              <Bar label="Value mismatch" v={188} max={412} tone="var(--ink-2)" />
              <Bar label="Probable match" v={133} max={412} tone="var(--ink-2)" />
              <Bar label="In 2B, not in books" v={97} max={412} tone="var(--ink-2)" />
            </div>
          </div>
        </div>
      </>
    ),
  },
  {
    title: 'Ship to design partners this filing cycle, then learn every month',
    body: (
      <div className="split">
        <div>
          {FEEDBACK.length > 0 ? (
            <>
              <h3 style={{ marginTop: 0 }}>What early users said</h3>
              {FEEDBACK.map((f) => <div key={f.who}><p className="quote">"{f.quote}"</p><p className="small muted">{f.who}</p></div>)}
            </>
          ) : null}
          <h3 style={FEEDBACK.length ? undefined : { marginTop: 0 }}>Roll-out</h3>
          <ul>
            <li><strong>Weeks 0-2, design partners.</strong> 5 company GSTINs and 3 CA firms run it alongside their Excel process for one 3B cycle. We compare the two line by line.</li>
            <li><strong>Weeks 3-6, BFSI pilot.</strong> 2 lenders with many state registrations check the 50% and ISD logic with their tax teams.</li>
            <li><strong>Week 7 on, general release</strong> behind a feature flag, opted in per GSTIN, with "was this right?" on every explanation.</li>
          </ul>
          <h3>Never A/B tested</h3>
          <p>Tax logic. Each CBIC or GSTN change becomes a rule change plus AI-drafted regression cases, which a tax expert approves before release.</p>
        </div>
        <div>
          <h3 style={{ marginTop: 0 }}>Continuous AI-driven A/B tests</h3>
          <table className="grid">
            <thead><tr><th>What we vary</th><th>Variants, written by AI</th><th>Success metric</th></tr></thead>
            <tbody>
              <tr><td>Vendor email tone</td><td>friendly, firm, bilingual</td><td>Vendor amends within 5 days</td></tr>
              <tr><td>Explanation style</td><td>short, step by step</td><td>Time to resolve; rated correct</td></tr>
              <tr><td>Reminder timing</td><td>day 12 vs day 16</td><td>% resolved before the 20th</td></tr>
              <tr><td>Summary framing</td><td>rupees at risk vs notice risk first</td><td>Opens the mismatch list</td></tr>
            </tbody>
          </table>
          <h3>The loop</h3>
          <p>A thumbs-down plus the user's correction feeds a weekly prompt review. AI writes a new variant, we replay it on last cycle's data, A/B test it live, and promote the winner. AI writes; people approve.</p>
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
      <div className="folio">ITC Guard, slide {n + 1} of {slides.length}</div>
      <h2>{s.title}</h2>
      {s.body}
    </section>
  );

  if (all) return <div className="print-all">{slides.map(render)}</div>;
  return (
    <div className="deck">
      {render(slides[i], i)}
      <div className="deck-nav small">
        <a href="/">← Overview</a>
        <span className="row">
          <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>Prev</button>
          {i + 1} / {slides.length}
          <button onClick={() => setI(Math.min(slides.length - 1, i + 1))} disabled={i === slides.length - 1}>Next</button>
        </span>
        <span><a href="/deck?all">All slides, for printing</a>, <a href="/writeup">write-up</a></span>
      </div>
    </div>
  );
}
