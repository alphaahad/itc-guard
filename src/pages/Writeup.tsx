export const REPO_URL = 'https://github.com/alphaahad/itc-guard';

import { Masthead } from '../components/ui';

export default function Writeup() {
  return (
    <div className="writeup">
      <Masthead page="writeup" />
      {REPO_URL && <p className="small">Source code: <a href={REPO_URL}>{REPO_URL.replace('https://', '')}</a></p>}
      <h1>ITC Guard: what worked, what failed, how AI cut the cycle</h1>

      <p>
        <strong>Goal.</strong> Go from a blank page to a working, AI-enabled GST feature in a single working day. I picked a
        pre-filing ITC check: reconcile the purchase register against GSTR-2B, show what is safe to claim and what is at risk,
        explain each mismatch, and draft vendor follow-ups before GSTR-3B is due.
      </p>

      <h2>How AI cut the cycle</h2>
      <p>
        Discovery took about 15 minutes instead of a week. I gave Claude the role description and the brief and asked it to
        <em> "generate new use cases thoroughly, including for banks, NBFCs and investment managers."</em> It returned ten
        candidates across enterprise GST, BFSI and payroll data. I scored them on deadline urgency, rupee impact and
        how fast I could demo them. A second prompt, <em>"you decide the best feature, write a foolproof plan, then build,"</em> turned
        the pick into a file-by-file plan, and Claude Code built it in under an hour: a rules engine, 8 unit tests, a basic UI,
        a Gemini function and this deck.
        Synthetic data was the hidden accelerator. One prompt produced a generator that seeds every mismatch type into a
        portal-shaped 2B JSON, so the tests and the demo exercise real edge cases from the first hour.
      </p>

      <h2>What worked</h2>
      <ul>
        <li><strong>Rules for money, AI for language.</strong> The engine does GSTIN checksums, invoice-number normalisation, tolerances
          and every rupee. Gemini receives only those facts and returns a reason and a next step as schema-checked JSON. That
          split is what makes AI acceptable in a tax workflow.</li>
        <li><strong>Always-on fallback.</strong> If the model fails, rule-based text appears, so the filing workflow never blocks on AI.</li>
        <li><strong>Segment mode.</strong> The bank/NBFC 50% option and ISD split were cheap to add, because the engine already
          separated eligible ITC. It also changes priorities: under the 50% option a ₹1 mismatch costs ₹0.50.</li>
      </ul>

      <h2>What failed or was cut</h2>
      <ul>
        <li>A day-counting bug put the "days left to 3B" off by one. The seeded test caught it before any user saw it.</li>
        <li>The first fallback explanations repeated themselves. I only saw it by using the prototype in the browser.</li>
        <li>Cut for time: Invoice Management System (IMS) write-back (the IMS action is only suggested), credit-note netting, and multi-GSTIN upload.</li>
        <li>Notice thresholds are a setting, not hard-coded law. I would validate them with a tax expert before release.</li>
      </ul>

      <h2>Validation with real users</h2>
      <p>
        The live link is the test kit. Each session is 10 minutes: load the sample, ask "what would you claim in 3B today?", then
        rate three AI explanations. The success bar is that the user acts on the summary without opening Excel.
      </p>

      <h2>Team coordination</h2>
      <p>
        In a team I would run the same loop in parallel. The PM keeps the prompt log and the use-case scores. A tax expert
        signs off the rule table, not the code. One engineer pairs with a coding agent on the engine and tests, and a designer
        restyles the basic UI through a single CSS token file. The written plan is the shared contract, and the prompt log is
        the audit trail.
      </p>
    </div>
  );
}
