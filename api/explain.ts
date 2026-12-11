// Serverless function: the AI layer. It never computes tax. It receives facts produced by the
// rules engine and turns them into plain-English reasons, next actions and vendor emails.

const env: Record<string, string | undefined> = typeof process !== 'undefined' ? process.env : {};
// First model that answers wins; the rest cover "high demand" (503) or retired models (404).
const MODELS = (env.GEMINI_MODEL || 'gemini-3.5-flash-lite,gemini-flash-lite-latest,gemini-3.5-flash').split(',').map((m) => m.trim());
let MODEL = MODELS[0];
const endpoint = (m: string) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;

export const EXPLAIN_SYSTEM = `You are a GST reconciliation assistant for an Indian company's accounts-payable team.
You receive mismatches between the purchase register (books) and GSTR-2B, already classified by a rules engine.
Rules:
- Use ONLY the facts given. Never invent amounts, dates, GSTINs, sections or notifications.
- Never recompute tax. Quote rupee figures exactly as given.
- "reason": 1-2 sentences a junior accountant understands, saying what went wrong and why it matters for ITC.
- "action": restate the given action_hint as one concrete step (who does what, before the GSTR-3B due date). The action_hint is decided by tax rules: never contradict it, weaken it or add legal claims beyond it.
- "priority": high if itc_at_risk >= 100000, medium if > 0, else low.
- Keep the suggested IMS action you are given; do not change it.
Return JSON only.`;

export const EMAIL_SYSTEM = `You draft short, polite vendor follow-up emails for an Indian company's accounts-payable team.
Use ONLY the invoices and facts provided. Ask the vendor to file or amend in GSTR-1/IFF before the due date.
No threats, no legal citations, no invented numbers. Max 140 words. Plain text with a Subject line first.
Tone: {tone}.`;

interface ExplainItem { id: string; bucket: string; facts: string[]; itc_at_risk: number; ims: string; action_hint: string; vendor: string }

async function gemini(system: string, user: string, schema?: object): Promise<string> {
  const key = env.GEMINI_API_KEY;
  if (!key) throw new Error('NO_KEY');
  let lastErr = 'GEMINI_UNKNOWN';
  for (const m of MODELS) {
    let res: Response;
    try {
      res = await fetch(endpoint(m), {
      // Lite models answer in 1-6 s when healthy; give up on a hung one quickly and move on.
      signal: AbortSignal.timeout(m.includes('lite') ? 8000 : 20000),
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0.2,
          ...(schema ? { responseMimeType: 'application/json', responseSchema: schema } : {}),
        },
      }),
    });
    } catch { lastErr = 'GEMINI_TIMEOUT'; continue; }
    if (!res.ok) { lastErr = `GEMINI_${res.status}`; if ([404, 429, 500, 503].includes(res.status)) continue; break; }
    const j = await res.json();
    MODEL = m;
    return j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  }
  throw new Error(lastErr);
}

const EXPLAIN_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      id: { type: 'STRING' },
      reason: { type: 'STRING' },
      action: { type: 'STRING' },
      priority: { type: 'STRING', enum: ['high', 'medium', 'low'] },
    },
    required: ['id', 'reason', 'action', 'priority'],
  },
};

export async function handle(body: any): Promise<{ status: number; json: unknown }> {
  try {
    if (body?.mode === 'explain') {
      const items: ExplainItem[] = (body.items ?? []).slice(0, 25);
      const text = await gemini(EXPLAIN_SYSTEM, `Mismatches:\n${JSON.stringify(items, null, 1)}`, EXPLAIN_SCHEMA);
      const parsed = JSON.parse(text) as { id: string }[];
      const ids = new Set(items.map((i) => i.id));
      return { status: 200, json: { items: parsed.filter((p) => ids.has(p.id)), model: MODEL } };
    }
    if (body?.mode === 'email') {
      const tone = ['firm', 'friendly'].includes(body.tone) ? body.tone : 'friendly';
      const text = await gemini(
        EMAIL_SYSTEM.replace('{tone}', tone),
        `Vendor: ${body.vendor?.name} (GSTIN ${body.vendor?.gstin})\nReturn period: ${body.period}\nGSTR-3B due: ${body.due}\nITC at risk: ₹${Math.round(body.vendor?.atRisk ?? 0).toLocaleString('en-IN')}\nInvoices:\n${(body.lines ?? []).slice(0, 20).join('\n')}`,
      );
      return { status: 200, json: { email: text.trim(), model: MODEL } };
    }
    return { status: 400, json: { error: 'bad mode' } };
  } catch (e) {
    // Client falls back to rule-based text on any error; never block the user.
    return { status: 503, json: { error: (e as Error).message } };
  }
}

export const config = { maxDuration: 60 };

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  const out = await handle(body);
  res.status(out.status).json(out.json);
}
