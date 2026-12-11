# ITC Guard

Pre-filing ITC check: reconcile the purchase register against GSTR-2B before GSTR-3B is due. A rules engine computes every rupee; Gemini only explains mismatches and drafts vendor emails.

- `/`: overview of the submission
- `/app`: prototype (`/app?demo` loads synthetic sample data and the tour)
- `/deck`: 6-slide deck
- `/writeup`: reflection

## Run locally
```
npm install
echo GEMINI_API_KEY=your_key > .env.local   # optional; falls back to rule-based text
npm run dev
npm test
```

## Deploy
Import into Vercel (framework: Vite) and set `GEMINI_API_KEY` in project environment variables.
