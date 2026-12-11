import { REPO_URL } from './Writeup';

export default function Cover() {
  return (
    <div className="wrap cover">
      <header className="masthead">
        <div>
          <h1>ITC Guard</h1>
          <p>An AI-assisted GST feature, from idea to working prototype in a day.</p>
        </div>
      </header>

      <section className="block">
        <p className="cover-lede">
          Before filing GSTR-3B, ITC Guard checks your purchase register against GSTR-2B. It tells you how much input tax credit
          is safe to claim and how much is at risk, explains every mismatch in plain English, and drafts the email to each vendor
          who needs to fix something.
        </p>
        <a className="button primary" href="/app?demo">Open the prototype</a>
        <span className="small faint" style={{ marginLeft: 12 }}>Loads sample data and a 4-step tour. Takes 2 minutes.</span>
      </section>

      <section className="block">
        <h2>What's here</h2>
        <table className="ledger cover-list">
          <tbody>
            <tr>
              <td><a href="/app?demo">Prototype</a><span className="note">Working reconciliation with AI explanations, vendor emails and a bank/NBFC view</span></td>
              <td>Start here</td>
            </tr>
            <tr>
              <td><a href="/deck">Deck</a><span className="note">6 slides: problem, AI prompts and tools, prototype, impact and OKRs, roll-out and A/B loop</span></td>
              <td>5 min</td>
            </tr>
            <tr>
              <td><a href="/writeup">Write-up</a><span className="note">What worked, what failed, and how AI cut the cycle</span></td>
              <td>3 min</td>
            </tr>
            {REPO_URL && (
              <tr>
                <td><a href={REPO_URL}>Source code</a><span className="note">React + TypeScript, rules engine with tests, Gemini function</span></td>
                <td>GitHub</td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="small faint" style={{ marginTop: 16 }}>All data in the prototype is synthetic. No real taxpayer, vendor or company data is used.</p>
      </section>
    </div>
  );
}
