# Briefly AI — Understand More. Read Less.

Briefly AI is a full-stack AI reading, document intelligence, and study workspace built with React 19, TypeScript, Tailwind CSS v4, Express, and Groq inference. It transforms long-form articles, research papers, policy memos, and study notes into tailored real-time streamed summaries, verbatim-verified evidence traces, actionable intelligence, a **Source-Grounded Understanding Report**, and interactive Smart Study Mode materials (revision notes, flashcards, and configurable 10/15/20-question quizzes).

---

## Problem Statement

Readers, students, researchers, and working professionals regularly face dense, long-form documents under tight time constraints. Standard AI summarizers often suffer from four practical weaknesses:

1. **Opaque claims**: Summaries do not separate facts directly stated in the source from AI interpretations or missing context.
2. **Slow, blocking UX**: Waiting for a full completion before showing text creates noticeable latency.
3. **One-size-fits-all output**: Students, researchers, and executives need different framing and depth from the same source text.
4. **Disconnected study workflows**: Readers still have to manually convert summaries into revision notes, flashcards, and self-assessment quizzes.

## Solution

Briefly AI provides a five-page workspace backed by a hardened Express + TypeScript API:

- **Real-time Server-Sent Events (SSE) streaming** delivers tailored summaries incrementally by length (`Short`, `Medium`, `Detailed`) and audience (`Student`, `Researcher`, `Professional`).
- **Server-side verbatim quote verification** checks AI-extracted insight quotes and grounded facts against the original source text before sending them to the browser—unverified quotes are never fabricated.
- **Source-Grounded Understanding Report** synthesizes the existing summary and analysis (with zero extra AI API calls) into four explicit epistemological categories: facts directly supported by the document, AI-generated interpretations, recommendations/actions/decisions, and information not established by the source—exportable as Markdown or JSON.
- **Smart Study Mode** pairs revision notes, key data, implications, flip flashcards, and a configurable **10 / 15 / 20-question** source-grounded quiz with controlled continuation and honest insufficient-source reporting.

---

## Key Features

### Five-Page Workspace Architecture
1. **Home (`/`)**: Landing page with product overview, quick-access cards to all workspace tools, 4-step workflow guide, capability overview, and full navigation footer.
2. **Summarizer (`/summarizer`)**: Two-column reading workspace with sample document presets, character counter (up to 50,000 characters), length and audience selectors, real-time SSE summary streaming, word count and reading-time metrics, one-click copy, and direct handoff to Analysis Results.
3. **Analysis Results (`/analysis`)**: Dedicated intelligence view with a two-tab switcher:
   - **Analysis Overview**: Key Topics, Insight Trace (evidence-backed quotes verified against the source text), and Actionable Intelligence (Action Items, Important Decisions, Recommendations).
   - **Understanding Report**: Structured **Source-Grounded Understanding Report** separating directly supported facts, AI interpretations, actions/decisions/recommendations, and source gaps, with Copy Markdown, Export `.md`, and Export `.json`.
4. **Smart Study Mode (`/study`)**: Revision Notes, Key Data, Implications, interactive flip Flashcards, and a configurable **10 / 15 / 20-question** multiple-choice Quiz with Previous/Next navigation, single-submission scoring, instant feedback explanations, and Retake support.
5. **History (`/history`)**: Browser-local (`localStorage`) history associating summaries and analyses per document without duplicates, with one-click reopen and reuse of cached analysis to avoid redundant API calls.

### Production-Ready Engineering & UX Details
- **Server-side API key isolation**: `GROQ_API_KEY` is read exclusively in `server.ts` and never bundled into client assets.
- **Development-only preview bar**: `Developer State Preview` renders only when `import.meta.env.DEV` is true and is excluded from production bundles.
- **Consistent two-tier footer**: Full brand/navigation footer on Home; compact minimal copyright footer on Summarizer, Analysis Results, Smart Study Mode, and History.
- **Resilient backend**: Input sanitization, strict allowlist validation, 50,000-character and `512kb` payload caps, 45-second upstream timeout (including mid-stream SSE timeout propagation), client disconnect abort cleanup, sliding-window rate limiting, bounded single retry for transient `502`/`503` JSON completions, and structured JSON errors including `/api/*` 404 handling.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Motion |
| Backend | Node.js, Express 4, TypeScript (`tsx`), native `fetch` streaming |
| AI Provider | Groq OpenAI-compatible Chat Completions API (default model: `openai/gpt-oss-120b`) |
| Testing | Node.js built-in test runner (`node --import tsx --test`), `assert/strict` |
| Deployment | Vercel (`framework: "vite"`, static build output in `public/`, serverless Express entry at `api/index.ts`) |

---

## Architecture Summary

```text
Browser (React 19 SPA — 5 Pages)
  ├── /            -> HomePage (Full Footer)
  ├── /summarizer  -> SummarizationWorkspace (Minimal Footer)
  ├── /analysis    -> AnalysisResultsPage (Analysis Overview + Understanding Report)
  ├── /study       -> SmartStudyModePage (Notes, Flashcards, 10/15/20 Quiz)
  └── /history     -> HistoryPage (localStorage persistence & cached analysis reuse)
          │
          ▼  HTTP / SSE (/api/*)
Express API (server.ts, exported via api/index.ts on Vercel)
  ├── GET  /api/health            -> Health & configuration status (no secrets)
  ├── POST /api/summarize/stream  -> Real-time SSE token streaming
  ├── POST /api/analyze           -> Structured JSON + server-side quote verification & grounding
  └── POST /api/quiz              -> Configurable 10/15/20 quiz + controlled continuation
          │
          ▼  HTTPS (Authorization: Bearer <GROQ_API_KEY>)
Groq Chat Completions API (https://api.groq.com/openai/v1/chat/completions)
```

For detailed data flows, security boundaries, and component topology, see [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

---

## Installation & Setup

### Prerequisites
- Node.js 20+ (Node.js 22 recommended)
- A Groq API key

### Install Dependencies
```bash
npm install
```

### Environment Variables
Copy `.env.example` to `.env` for local development (never commit `.env` or real secrets):

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | Yes | Server-side Groq API key used by `server.ts` to call Groq's Chat Completions endpoint. Never expose with `VITE_`. |
| `GROQ_MODEL` | No | Optional Groq model override. Defaults to `openai/gpt-oss-120b`. |
| `PORT` | No | Local HTTP server port (defaults to `3000`). |
| `APP_URL` | No | Optional deployment base URL if configured by your hosting environment. |

---

## Local Development

Start the combined Express + Vite development server on port `3000`:

```bash
npm run dev
```

Open `http://localhost:3000`. In development mode, the **Developer State Preview** bar appears on the Summarizer page to inspect UI states (`Empty`, `Validation`, `Loading`, `Streaming`, `Success`, `API Error`, `Rate Limit`).

### Build & Typecheck
```bash
npm run lint    # TypeScript check (tsc --noEmit)
npm run build   # Vite production build -> public/
```

---

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Returns `{ status, groqConfigured, model }` without exposing secrets. |
| `POST` | `/api/summarize/stream` | Streams summary chunks via SSE (`chunk`, `done`, `error`). |
| `POST` | `/api/analyze` | Returns topics, server-verified insights, grounding (`supportedFacts`, `interpretations`, `informationGaps`), actionable intelligence, and study materials. |
| `POST` | `/api/quiz` | Generates 10, 15, or 20 distinct source-grounded 4-option multiple-choice questions with controlled continuation. |

Full request/response contracts and error codes are documented in [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md).

---

## Testing Instructions

Run the automated unit and HTTP integration test suite (24 tests using deterministic mocked Groq clients):

```bash
npm test
```

Run static typechecking and production bundle verification:

```bash
npm run lint
npm run build
```

See [`docs/TESTING_REPORT.md`](./docs/TESTING_REPORT.md) for the complete breakdown of all 24 automated test cases, dependency audit results, and live production read-only verification findings.

---

## Deployment Instructions (Vercel)

Briefly AI is configured in [`vercel.json`](./vercel.json) to deploy both the static Vite frontend (`public/`) and the Express serverless API (`api/index.ts`):

1. Ensure no stale compiled `server.js` file exists in the repository root (`server.js` is excluded via `.gitignore`).
2. In your Vercel project settings (**Settings → Environment Variables**), configure:
   - `GROQ_API_KEY` (required, Production & Preview)
   - `GROQ_MODEL` (optional; defaults to `openai/gpt-oss-120b`)
3. Push your changes to the connected Git repository (or run `vercel --prod` from your local CLI).
4. Vercel executes `npm run build` (outputting static assets to `public/`), compiles `api/index.ts` (which re-exports the Express app from `server.ts` with `maxDuration: 60`), and applies `vercel.json` rewrites so `/api/*` routes to `/api/index` and all client-side SPA routes fall back to `/index.html`.
5. Post-deployment smoke checks:
   - Verify `GET /api/health` returns `200` with `"groqConfigured": true`.
   - Verify `/`, `/summarizer`, `/analysis`, `/study`, and `/history` load cleanly.
   - Run a summary, open **Analysis Results → Understanding Report**, and generate a 10-question quiz on **Smart Study Mode**.

---

## Known Limitations

- **Client-side history persistence**: Document history is stored in browser `localStorage` (`briefly_ai_history_v1`, capped at 25 entries) and does not sync across devices or browsers.
- **In-memory rate limiting**: The Express sliding-window rate limiter (`30` requests / `60s` per IP) operates per server instance; in multi-instance serverless environments, each warm instance maintains its own counter.
- **Plain-text input**: Users paste or load plain text (up to 50,000 characters); binary PDF/DOCX parsing is not currently included.
- **AI model constraints**: Very short source passages may not contain enough distinct facts for 15 or 20 non-overlapping quiz questions; Briefly AI detects this honestly and reports `insufficientSource` instead of inventing filler questions.

---

## Demonstration Guidance

For an internship presentation or live evaluation walkthrough:

1. **Start on Home (`/`)**: Highlight the product value proposition, quick-access cards, and clean visual hierarchy.
2. **Summarize a document (`/summarizer`)**: Click a built-in sample (or paste an article), pick **Medium** + **Researcher**, and run **Generate Summary** to showcase real-time SSE token streaming and reading-time metrics.
3. **Inspect Evidence & Understanding Report (`/analysis`)**: Click **View Analysis Results**, show verified quotes in **Insight Trace**, then switch to **Understanding Report** to demonstrate the 4-category epistemological breakdown and download a Markdown/JSON report.
4. **Practice in Smart Study Mode (`/study`)**: Flip flashcards and generate a **10 / 15 / 20-question quiz**, answer questions with Previous/Next navigation, and view the score breakdown.
5. **Reopen from History (`/history`)**: Show that previously analyzed documents reopen instantly with cached analysis intact and zero redundant API calls.

---

## Additional Documentation

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System architecture, data flows, and security boundaries
- [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md) — REST & SSE API reference
- [`docs/TESTING_REPORT.md`](./docs/TESTING_REPORT.md) — Automated test suite and verification evidence
- [`docs/INTERNSHIP_ACHIEVEMENT_REPORT.md`](./docs/INTERNSHIP_ACHIEVEMENT_REPORT.md) — Internship project reflection, challenges solved, and outcomes
- [`walkthrough.md`](./walkthrough.md) — Security summary and verification traces
