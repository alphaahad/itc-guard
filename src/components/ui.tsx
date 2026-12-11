export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const lakh = (n: number) => '₹' + (n / 100000).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' L';

export function Masthead({ page }: { page: 'tool' | 'deck' | 'writeup' }) {
  const cur = (p: string) => (p === page ? { 'aria-current': 'page' as const } : {});
  return (
    <header className="masthead">
      <div>
        <h1>ITC Guard</h1>
        <p>Know what input tax credit you can safely claim before you file GSTR-3B.</p>
      </div>
      <nav>
        <a href="/">Overview</a>
        <a href="/app" {...cur('tool')}>Prototype</a>
        <a href="/deck" {...cur('deck')}>Deck</a>
        <a href="/writeup" {...cur('writeup')}>Write-up</a>
      </nav>
    </header>
  );
}
