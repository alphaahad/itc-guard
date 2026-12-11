import type { ResultRow } from './types';
import type { VendorRisk } from './risk';
import { fallbackEmail, fallbackExplain, IMS_SUGGESTION, TEMPLATES, type Explanation } from './fallback';

async function post(body: object) {
  const r = await fetch('/api/explain', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

/** AI explanations for exceptions, merged over rule-based fallbacks so every row always has text. */
export async function explainRows(rows: ResultRow[]): Promise<{ map: Record<string, Explanation>; usedAi: boolean }> {
  const map: Record<string, Explanation> = Object.fromEntries(rows.map((r) => [r.id, fallbackExplain(r)]));
  const items = rows.map((r) => ({
    id: r.id, bucket: r.bucket, facts: r.facts, itc_at_risk: Math.round(r.itcAtRisk),
    ims: IMS_SUGGESTION[r.bucket], action_hint: TEMPLATES[r.bucket].action, vendor: (r.book ?? r.portal)?.vendorName ?? '',
  }));
  // Small parallel batches: each call is fast, and one slow or failed batch only falls back for its own rows.
  const batches: (typeof items)[] = [];
  for (let i = 0; i < items.length; i += 5) batches.push(items.slice(i, i + 5));
  const once = (b: typeof items) => post({ mode: 'explain', items: b });
  const results = await Promise.allSettled(batches.map((b) => once(b).catch(() => once(b))));
  let aiRows = 0;
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const o of r.value.items ?? []) {
      if (!map[o.id]) continue;
      map[o.id] = { ...map[o.id], reason: o.reason, action: o.action, priority: o.priority, source: 'ai' };
      aiRows++;
    }
  }
  return { map, usedAi: aiRows > 0 };
}

export async function draftEmail(v: VendorRisk, period: string, due: string, tone: 'friendly' | 'firm'): Promise<{ text: string; usedAi: boolean }> {
  const lines = v.rows.map((r) => { const d = r.book ?? r.portal!; return `- ${d.invoiceNo} (${d.date}): ${r.facts.join(' ')}`; });
  try {
    const { email } = await post({ mode: 'email', vendor: { name: v.name, gstin: v.gstin, atRisk: v.atRisk }, period, due, lines, tone });
    if (email) return { text: email, usedAi: true };
  } catch { /* fall through */ }
  return { text: fallbackEmail(v, period, due, tone), usedAi: false };
}
