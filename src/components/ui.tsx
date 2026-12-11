export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const lakh = (n: number) => '₹' + (n / 100000).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' L';

export function Card({ k, v, sub, tone }: { k: string; v: string; sub?: string; tone?: 'high' | 'medium' | 'low' }) {
  return (
    <div className="card">
      <div className="k">{k}</div>
      <div className={`v ${tone ?? ''}`}>{v}</div>
      {sub && <div className="small muted">{sub}</div>}
    </div>
  );
}

export function Header() {
  return (
    <header className="top">
      <div>
        <h1>ITC Guard</h1>
        <div className="small muted">Check your input tax credit against GSTR-2B before you file GSTR-3B</div>
      </div>
      <nav className="small">
        <a href="/">Prototype</a>
        <a href="/deck">Deck</a>
        <a href="/writeup">Write-up</a>
      </nav>
    </header>
  );
}
