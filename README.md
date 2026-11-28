# Briefly AI — Understand More. Read Less.

Briefly AI is a full-stack document summarization, evidence-backed analysis, and interactive study workspace built with **React**, **Vite**, **Express**, **TypeScript**, and **Groq AI**. It helps students, researchers, and working professionals convert lengthy articles, reports, and notes into real-time streamed summaries, verbatim-verified evidence traces, actionable intelligence, a **Source-Grounded Understanding Report**, and Smart Study Mode materials.

---

## Project Overview

Standard AI summarizers often blend facts directly stated in a document with unverified inferences or fabricated recommendations, while requiring readers to manually build study aids afterward. Briefly AI addresses these gaps in a single five-page workspace:

- Streams tailored summaries in real time over Server-Sent Events (SSE).
- Verifies Insight Trace quotations and grounded facts verbatim against the original source text on the server.
- Distinguishes explicitly stated actions and direct recommendations from AI-inferred ones, while returning empty lists when the source does not support a decision, task, or recommendation.
- Generates source-grounded study materials (revision notes, length-calibrated flashcards, and configurable 10, 15, or 20-question quizzes) with server-side validation.

---

## Features

### Five-Page Workspace
1. **Home (`/`)**: Brand landing page with quick-access cards to every workspace page, a 4-step workflow guide, and an About Briefly AI section summarizing the processing pipeline and technology stack.
2. **Summarizer (`/summarizer`)**: Two-column workspace with a built-in sample article, live word/character/reading-time counters (up to 50,000 characters), summary length (`Short`, `Medium`, `Detailed`) and audience (`Student`, `Researcher`, `Professional`) selectors, real-time SSE summary streaming, one-click copy, and handoff to Analysis Results and Smart Study Mode.
3. **Analysis Results (`/analysis`)**: Two-tab intelligence view:
   - **Analysis Overview**: Key Topics, **Insight Trace** (side-by-side findings and highlighted verbatim passages in the source document), and **Actionable Intelligence** (Action Items labeled `Explicit:` vs `AI-inferred:`, source-confirmed Important Decisions, and Recommendations labeled `Direct:` vs `AI-inferred:`).
   - **Understanding Report**: **Source-Grounded Understanding Report** synthesized from existing analysis with zero extra API calls, separating verbatim-verified facts, AI interpretations, actionable takeaways, and source gaps, with **Copy Markdown**, **Export `.md`**, and **Export `.json`**.
4. **Smart Study Mode (`/study`)**: Structured two-column **Revision Notes**, interactive flip **Flashcards** (calibrated to document length and deduplicated/grounded server-side), and a configurable **10 / 15 / 20-question** multiple-choice **Quiz** with Previous/Next navigation, single-submission answer locking, progress bar, instant source-grounded explanations, final score breakdown, and Retake support.
5. **History (`/history`)**: Browser-local (`localStorage`) history that associates each document's summary and analysis under a single record, supports search/filtering, deletion, and one-click reopening without redundant API calls.

### Responsive & Production-Ready UX
- Responsive across mobile, tablet, and desktop viewports (`320px` through `1440px+`), with a collapsible mobile navigation drawer (`Escape` and outside-click dismissible), touch-friendly controls, and auto-sizing flashcards.
- **Developer State Preview** renders strictly in development mode (`import.meta.env.DEV`) and is excluded from production builds.
- Consistent deep navy-blue footer (`#131B2E`): full navigation footer on Home, compact copyright footer on workspace pages.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Motion |
| **Backend** | Node.js, Express 4, TypeScript (`tsx`), native `fetch` streaming |
| **AI Inference** | Groq OpenAI-compatible Chat Completions API (default model: `openai/gpt-oss-120b`) |
| **Testing** | Node.js built-in test runner (`node --import tsx --test`), `node:assert/strict` |
| **Deployment** | Vercel (static Vite output in `public/` + Express serverless entry at `api/index.ts`) |

---

## Architecture Overview

```text
Browser (React + TypeScript + Vite SPA)
  ├── /            -> HomePage (Overview, Quick Access, How It Works, About & Architecture)
  ├── /summarizer  -> SummarizationWorkspace (Input, Controls, SSE Summary Stream)
  ├── /analysis    -> AnalysisResultsPage (Analysis Overview + Source-Grounded Understanding Report)
  ├── /study       -> SmartStudyModePage (Revision Notes, Flashcards, 10/15/20 Quiz)
  └── /history     -> HistoryPage (Browser localStorage persistence & cached analysis reuse)
          │
          ▼  HTTP JSON / SSE (/api/*)
Express + TypeScript Backend (server.ts; exported via api/index.ts on Vercel)
  ├── GET  /api/health            -> Server & Groq configuration check (never leaks secrets)
  ├── POST /api/summarize/stream  -> Real-time SSE token streaming
  ├── POST /api/analyze           -> Structured JSON extraction + server-side verification
  └── POST /api/quiz              -> Configurable 10/15/20 quiz + controlled continuation
          │
          ▼  HTTPS (Authorization: Bearer <GROQ_API_KEY>)
Groq Chat Completions API (https://api.groq.com/openai/v1/chat/completions)
```

For additional component and data-flow diagrams, see [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

---

## Application Workflow

1. **Input & Validation**: The user enters plain text (or loads the sample document) on `/summarizer` and selects a summary length (`short`, `medium`, `detailed`) and audience (`student`, `researcher`, `professional`). The server strips unsafe control characters and validates length (1–50,000 characters) and parameter allowlists.
2. **Real-Time Summarization**: `POST /api/summarize/stream` opens a streaming request to Groq and relays chunks to the client via SSE (`chunk`, `done`, `error`). Client disconnects cleanly abort the upstream request.
3. **Parallel Structured Analysis & Server Verification**: `POST /api/analyze` requests structured JSON from Groq and runs deterministic server-side checks:
   - Matches every Insight Trace and `supportedFacts` quote verbatim against the original source text (`sourceText.includes(exactQuote)`).
   - Rejects fabricated economic, numeric, technical, or operational claims not present in the source.
   - Labels tasks as `Explicit:` or `AI-inferred:` and recommendations as `Direct:` or `AI-inferred:`.
   - Returns `decisions: []` when no actual decision is stated in the source.
   - Deduplicates and validates revision notes, length-calibrated flashcards, and 4-option quiz questions (with controlled continuation if fewer than the requested count pass validation).
4. **Understanding Report & Study**: `/analysis` presents verified findings and synthesizes the exportable Source-Grounded Understanding Report; `/study` renders revision notes, flip flashcards, and the configurable 10/15/20 quiz (`POST /api/quiz` when switching counts).
5. **Local Persistence**: Summaries and analyses are merged into a single browser `localStorage` entry (`briefly_ai_history_v1`, up to 25 documents) so users can reopen previous sessions without extra API calls.

---

## Installation Instructions

### Prerequisites
- **Node.js 20+** (Node.js 22 recommended)
- **npm** (included with Node.js)
- A **Groq API key**

### Steps
```bash
# 1. Clone the repository
git clone <your-repository-url>
cd briefly-ai

# 2. Install dependencies
npm install

# 3. Configure local environment variables
cp .env.example .env
# Edit .env and set GROQ_API_KEY to your real key (never commit .env)
```

---

## Development Commands

| Command | Description |
|---|---|
| `npm run dev` | Starts the Express + Vite middleware development server on `http://localhost:3000`. |
| `npm run lint` | Runs TypeScript static typechecking (`tsc --noEmit`). |
| `npm run build` | Builds the production Vite bundle into `public/`. |
| `npm test` | Runs the automated unit and HTTP integration test suite (`tests/briefly.test.ts`). |
| `npm run preview` | Previews the built Vite frontend locally. |
| `npm start` | Starts the Express server (`tsx server.ts`). |

---

## Environment Variables

Configure these in `.env` for local development or in your hosting provider's environment settings. **Never commit real API keys, tokens, or secrets.**

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-120b
PORT=3000
```

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GROQ_API_KEY` | Yes | — | Server-side Groq API key read only by `server.ts`. Never expose with a `VITE_` prefix. |
| `GROQ_MODEL` | No | `openai/gpt-oss-120b` | Optional Groq model override for summarization, analysis, and quiz endpoints. |
| `PORT` | No | `3000` | HTTP port for running the local Express server. |

---

## Backend API Endpoint Documentation

All API routes live under `/api/*`, return JSON (or `text/event-stream` for streaming), include security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`), and enforce a `512kb` JSON body limit and sliding-window rate limit (`30` requests / `60s` per IP).

### 1. `GET /api/health`
Returns server status and configuration state without exposing secrets.
- **Response (`200`)**:
  ```json
  { "status": "ok", "groqConfigured": true, "model": "openai/gpt-oss-120b" }
  ```

### 2. `POST /api/summarize/stream`
Streams a tailored summary as Server-Sent Events (`Content-Type: text/event-stream`).
- **Request Body**:
  ```json
  {
    "text": "Source document text (1 to 50,000 characters)",
    "length": "short | medium | detailed",
    "perspective": "student | researcher | professional"
  }
  ```
- **SSE Events**:
  - `data: {"type":"chunk","text":"..."}`
  - `data: {"type":"done","fullText":"..."}`
  - `data: {"type":"error","status":502,"code":"API_ERROR","message":"..."}`

### 3. `POST /api/analyze`
Extracts structured intelligence, server-verified quotes, grounding, revision notes, length-calibrated flashcards, and an initial quiz.
- **Request Body**:
  ```json
  {
    "text": "Source document text (1 to 50,000 characters)",
    "perspective": "student | researcher | professional",
    "quizCount": 10
  }
  ```
  (`quizCount` accepts `10`, `15`, or `20`; defaults to `10`.)
- **Response (`200`)**: `{ topics, insights, actions: { tasks, decisions, recommendations }, study: { notes, flashcards, quiz, quizMeta }, grounding: { supportedFacts, interpretations, informationGaps } }`

### 4. `POST /api/quiz`
Generates a configurable 10, 15, or 20-question source-grounded quiz with controlled continuation and honest insufficient-source metadata.
- **Request Body**:
  ```json
  {
    "text": "Source document text (1 to 50,000 characters)",
    "perspective": "student | researcher | professional",
    "count": 15
  }
  ```
- **Response (`200`)**: `{ quiz: [{ q, options, correct, explanation }], quizMeta: { requestedCount, generatedCount, isComplete, insufficientSource, notice } }`

### Standard Error Responses
| HTTP Status | Error Code | Condition |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Empty input, malformed JSON, or invalid `length`, `perspective`, or quiz `count`. |
| `401` | `AUTH_ERROR` | Missing or invalid server-side `GROQ_API_KEY`. |
| `404` | `NOT_FOUND` | Unknown `/api/*` endpoint. |
| `413` | `INPUT_TOO_LONG` | Source text exceeds `50,000` characters or request body exceeds `512kb`. |
| `429` | `RATE_LIMIT` | Local sliding-window rate limit (`Retry-After` header included) or upstream Groq 429. |
| `502` / `500` | `API_ERROR` | Upstream AI service or response parsing error (internal details redacted). |
| `504` | `TIMEOUT` | Upstream Groq request exceeded the 45-second timeout. |

See [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md) for complete payload examples.

---

## Testing Instructions

Run the automated test suite (28 tests using deterministic mocked Groq clients—no live API key required):

```bash
npm test
```

Run static TypeScript verification and the production build:

```bash
npm run lint
npm run build
```

The test suite verifies input validation, SSE streaming, timeout and disconnect abort handling, security headers and secret non-leakage, verbatim quote verification, explicit vs. AI-inferred action/recommendation classification, rejection of unsupported economic/technical claims, flashcard calibration and deduplication, 10/15/20 quiz generation and answer-key validation, quiz scoring/navigation, Understanding Report exports, history persistence, footer variants, and dev-only preview gating.

---

## Deployment Instructions (Vercel)

Briefly AI is configured in [`vercel.json`](./vercel.json) to serve the static Vite build (`public/`) alongside the Express serverless API (`api/index.ts`):

1. Ensure no stale compiled `server.js` exists in the repository root (`server.js` is ignored via `.gitignore`).
2. In Vercel (**Project Settings → Environment Variables**), configure:
   - `GROQ_API_KEY` (required, Production & Preview)
   - `GROQ_MODEL` (optional; defaults to `openai/gpt-oss-120b`)
3. Deploy via your connected Git branch or `vercel --prod`.
4. Vercel runs `npm run build` (writing static assets to `public/`), bundles `api/index.ts` (re-exporting the Express app from `server.ts` with `maxDuration: 60`), and applies `vercel.json` rewrites so `/api/*` hits `/api/index` and SPA routes fall back to `/index.html`.
5. Post-deployment smoke checks:
   - `GET /api/health` returns `200` with `"groqConfigured": true`.
   - All five routes (`/`, `/summarizer`, `/analysis`, `/study`, `/history`) load cleanly.
   - Streaming summary, Analysis Results, and Smart Study Mode (10/15/20 quizzes) operate end-to-end.

---

## Security Considerations

- **Server-side secret isolation**: `GROQ_API_KEY` is read strictly on the server in `server.ts` and is never referenced with `VITE_` or bundled into frontend assets.
- **Safe error handling**: Upstream error messages, hostnames, and tokens are sanitized before being returned to clients; `/api/health` never echoes secrets.
- **Input validation & size caps**: Every endpoint validates payloads against strict allowlists, strips ASCII control characters, caps text at `50,000` characters, and enforces an Express JSON limit of `512kb`.
- **Rate limiting & timeouts**: Sliding-window per-IP rate limiting (`30` requests / `60s`), `45s` upstream request timeouts, and client-disconnect `AbortController` propagation protect backend resources.
- **HTTP hardening**: `X-Powered-By` is disabled and API responses include `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store`.
- **Production UI gating**: The `Developer State Preview` toolbar is rendered only in development mode (`import.meta.env.DEV`) and omitted in production builds.

---

## Known Limitations

- **Browser-local history only**: Document history is stored in browser `localStorage` (`briefly_ai_history_v1`, capped at 25 entries) and does not sync across devices or user accounts.
- **Plain-text input only**: Documents up to `50,000` characters are pasted as plain text; binary file parsing (PDF, DOCX, OCR) is not included.
- **Per-instance in-memory rate limiting**: The Express rate limiter stores request timestamps in process memory; across multiple serverless instances, each warm instance maintains its own counter.
- **Short-document study density**: Very short source passages may not contain enough distinct facts to fill 15 or 20 non-overlapping quiz questions or maximum flashcards; Briefly AI reports `insufficientSource` honestly instead of inventing unsupported filler.
- **LLM stochasticity**: Although server-side verification checks verbatim quotes, option distinctness, answer-key consistency, and unsupported numeric/economic/technical claims, AI-generated paraphrases and interpretations should still be reviewed alongside the highlighted source text.
