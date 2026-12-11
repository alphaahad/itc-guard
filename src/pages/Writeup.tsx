export const REPO_URL = 'https://github.com/alphaahad/itc-guard';

import { Masthead } from '../components/ui';

export default function Writeup() {
  return (
    <div className="writeup">
      <Masthead page="writeup" />
      {REPO_URL && <p className="small">Source code: <a href={REPO_URL}>{REPO_URL.replace('https://', '')}</a></p>}
      <h1>ITC Guard: what worked, what failed, how AI cut the cycle</h1>

      <p>
        <strong>Goal.</strong> Take an AI-enabled GST feature from blank page to working prototype in one day. I picked a
        pre-filing ITC check. It reconciles the purchase register against GSTR-2B, shows what is safe to claim and what is at risk,
        explains each mismatch and drafts vendor follow-ups before GSTR-3B is due.
      </p>

      <h2>How AI cut the cycle</h2>
      <p>
        Discovery took minutes, not a week. I gave Claude the role and the brief and asked it
        to <em>"generate new use cases thoroughly, including for banks, NBFCs and investment managers."</em> It returned ten
        candidates, which I scored on deadline urgency, rupee impact and demo-ability. A second prompt, <em>"you decide the best
        feature, write a foolproof plan, then build,"</em> produced a file-by-file plan. Claude Code built the first working version (rules engine,
        8 tests, UI, Gemini function) in about an hour. One more prompt generated synthetic data that plants every mismatch
        type in a portal-shaped GSTR-2B file, so tests and demo hit real edge cases from the start.
      </p>

      <h2>What worked</h2>
      <ul>
        <li><strong>Rules for money, AI for language.</strong> The engine handles GSTIN checksums, invoice-number clean-up,
          tolerances and every rupee. Gemini, called from a serverless function so the key never reaches the browser,
          sees only those facts and returns schema-checked JSON. That split makes AI acceptable in a tax workflow.</li>
        <li><strong>Always-on fallback.</strong> If the model fails, rule-based text appears and filing never blocks on AI.</li>
        <li><strong>A bank/NBFC mode.</strong> The 50% ITC option and ISD split were cheap to add, and they change priorities:
          for these customers a ₹1 mismatch costs ₹0.50.</li>
      </ul>

      <h2>What failed</h2>
      <ul>
        <li><strong>Bad tax advice.</strong> In live testing, the model told users to change their books to match a vendor's
          wrong tax head; the vendor must amend instead. Now the rules decide every next step and the AI only words it.</li>
        <li><strong>A retired model.</strong> The Gemini model I started with closed to new keys, so every call failed. The
          server now tries three Flash models with a timeout, then falls back to rule text.</li>
        <li><strong>A generic UI.</strong> A cold visitor had nowhere to start. I turned design references into a review
          checklist, restyled the app as a ledger, and added a cover page and guided tour.</li>
        <li>A day-counting bug put "days left" off by one; a seeded test caught it.</li>
        <li>Cut for time: IMS write-back, credit-note netting, multi-GSTIN upload. The notice threshold is a setting, to be
          validated with a tax expert.</li>
      </ul>

      <h2>Next: validating with users</h2>
      <p>
        Not done yet. The live link is the test kit: a 10-minute session where the user answers "what would you claim in 3B today?" and rates
        three AI explanations. Success means acting on the summary without opening Excel.
      </p>

      <h2>Team coordination</h2>
      <p>
        The PM owns the plan and the prompt log. A tax expert signs off the rule table, not the code. An engineer pairs with a
        coding agent on the engine and tests, and a designer restyles through one CSS token file. The plan is the shared
        contract; the prompt log is the audit trail.
      </p>
    </div>
  );
}
