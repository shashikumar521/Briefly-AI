# Briefly AI — System Architecture

This document describes the technical architecture, data flows, reliability patterns, and security boundaries of **Briefly AI**.

---

## 1. High-Level System Overview

Briefly AI is a TypeScript full-stack web application composed of:

- **Frontend SPA (`src/`)**: React 19 + Vite 8 + Tailwind CSS v4 single-page application using clean History API routing across five dedicated views.
- **Backend API (`server.ts` & `api/index.ts`)**: Express 4 TypeScript server that handles validation, sanitization, rate limiting, Groq Chat Completions calls (streaming and structured JSON), server-side quote verification, and controlled quiz continuation.
- **External AI Provider**: Groq OpenAI-compatible API (`https://api.groq.com/openai/v1/chat/completions`), invoked strictly from the server using `process.env.GROQ_API_KEY`.

```text
+-----------------------------------------------------------------------+
|                         Browser (React 19 SPA)                        |
|  Navbar  |  Home  |  Summarizer  |  Analysis Results  | Study | Hist  |
|                                   ├─ Analysis Overview                |
|                                   └─ Understanding Report (Export)    |
|  State & Persistence: App.tsx + localStorage (briefly_ai_history_v1)  |
+----------------------------------+------------------------------------+
                                   |
                         Same-Origin /api/*
                                   |
+----------------------------------v------------------------------------+
|              Express API (server.ts / Vercel api/index.ts)            |
|  1. Security headers (no-store, nosniff, no-referrer, no x-powered-by)|
|  2. express.json({ limit: "512kb" }) + syntax error handler           |
|  3. Sliding-window rate limiter (30 req / 60s per IP)                 |
|  4. Input sanitization + strict allowlist & 50,000-char validation    |
|  5. Groq client (45s timeout, disconnect abort, bounded 502/503 retry)|
|  6. Post-processing: verbatim quote grounding & quiz deduplication    |
+----------------------------------+------------------------------------+
                                   |
                     HTTPS + Bearer GROQ_API_KEY
                                   |
+----------------------------------v------------------------------------+
|             Groq Chat Completions API (openai/gpt-oss-120b)           |
+-----------------------------------------------------------------------+
```

---

## 2. Frontend Architecture (`src/`)

### Page Topology & Routing (`src/utils/navigation.ts`)
Client-side routing uses `window.history.pushState` and `popstate` listeners without an external router dependency:

| Path | Page Key | Component | Footer Variant |
|---|---|---|---|
| `/` | `home` | `HomePage.tsx` | Full footer (brand, tagline, nav links, copyright) |
| `/summarizer` | `summarizer` | `SummarizationWorkspace.tsx` | Minimal footer (compact copyright) |
| `/analysis` | `analysis` | `AnalysisResultsPage.tsx` | Minimal footer |
| `/study` | `study` | `SmartStudyModePage.tsx` | Minimal footer |
| `/history` | `history` | `HistoryPage.tsx` | Minimal footer |

Unknown paths fall back safely to `home` (`/`).

### Central State Orchestration (`src/App.tsx`)
`App.tsx` owns shared workspace state so switching between Summarizer, Analysis Results, Smart Study Mode, and History preserves the active document without losing progress:
- **Source & summary state**: `inputText`, `length`, `perspective`, `summaryParagraphs`, `summaryMeta`, `uiState`.
- **Analysis & quiz state**: `analysis`, `analysisLoading`, `analysisError`, `quizCount` (`10 | 15 | 20`), `quizLoading`, `quizError`, `quizMessage`.
- **Request concurrency guards**:
  - `abortControllerRef` cancels any prior SSE stream when a new summary starts.
  - `analysisAbortRef` and `quizAbortRef` cancel superseded background analysis/quiz requests.
  - `inFlightAnalyzeKeyRef` and `inFlightQuizKeyRef` prevent duplicate identical concurrent requests.
- **Cached analysis reuse**: When summarizing a document whose exact `(sourceText, perspective)` already has a completed analysis in `history`, `App.tsx` reuses the cached analysis immediately instead of firing a redundant `POST /api/analyze` call.

### Source-Grounded Understanding Report (`src/utils/understandingReport.ts` & `src/components/UnderstandingReportPanel.tsx`)
The Understanding Report is computed deterministically on the client from the already-fetched summary and `DocumentAnalysis` response (**zero extra Groq API calls**). It organizes the document into:
1. **Concise Summary & Key Topics**
2. **Facts Directly Supported by the Document** (server-verified quotes from `grounding.supportedFacts`, `insights` with `hasEvidence === true`, and structured `keyData`)
3. **AI-Generated Interpretations & Synthesis** (from `grounding.interpretations`, unquoted synthesis insights, and `implications`)
4. **Recommendations, Action Items & Decisions** (from `actions.recommendations`, `actions.actionItems`, `actions.decisions`)
5. **Information Not Established in the Source** (from `grounding.informationGaps`, plus explicit transparency note when no gaps were flagged)
6. **Study Materials Snapshot** (quick link into Smart Study Mode revision notes, flashcards, and quiz)

The report exports cleanly via `formatUnderstandingReportMarkdown()` (`.md` file or clipboard) and `formatUnderstandingReportJson()` (`.json` file).

### History Persistence (`src/utils/history.ts`)
- Stored under `localStorage` key `briefly_ai_history_v1`, capped at `25` entries (`MAX_HISTORY_ITEMS`).
- `upsertSummaryHistory()` deduplicates entries sharing the same normalized text, length, and perspective so repeat runs update timestamps rather than creating clutter.
- `attachAnalysisToHistory()` associates completed `/api/analyze` results (and updated `/api/quiz` sets) with the active document record.
- Resilient `try/catch` handling prevents crashes if `localStorage` is unavailable, full, or contains corrupted JSON.

### Dev-Only Preview Guard (`src/components/DeveloperStatePreview.tsx`)
`isDeveloperPreviewEnabled(import.meta.env.DEV)` returns `false` in production builds (`vite build`), preventing the `DeveloperStatePreview` component from rendering and allowing Vite/Rollup to dead-code eliminate its strings from `public/assets/`.

---

## 3. Backend Architecture (`server.ts` & `api/index.ts`)

### Dual Runtime Support (Local Dev & Vercel Serverless)
- **Local Development (`npm run dev`)**: `server.ts` creates the Express app via `createApiApp()`, attaches Vite's dev middleware (`vite.middlewares`), and listens on `PORT` (default `3000`).
- **Production on Vercel**:
  - `vercel.json` builds the frontend with `npm run build` into `public/`.
  - `api/index.ts` imports `createApiApp` from `../server.js` (TypeScript NodeNext/bundler resolution to `server.ts`) and exports the initialized Express app as the serverless handler (`maxDuration: 60`).
  - `vercel.json` routes `/api/(.*)` to `/api/index` before the SPA catch-all rewrite to `/index.html`.
  - Any stale root `server.js` artifact is prohibited and listed in `.gitignore` so `api/index.ts` always resolves the current `server.ts`.

### Request Processing Pipeline

#### A. Summarization Streaming Flow (`POST /api/summarize/stream`)
1. `validateSummarizePayload()` strips ASCII control characters (`sanitizeInputText`), verifies non-empty text, enforces `MAX_INPUT_LENGTH` (`50,000` characters -> `413`), and validates `length` and `perspective` against strict allowlists (`400`).
2. `resolveAiClient()` checks `process.env.GROQ_API_KEY` before writing SSE headers so missing keys return clean HTTP `401` JSON.
3. The route sets SSE headers (`Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`) and listens for `req.on("close")` to abort the upstream `AbortController` if the client disconnects.
4. `createChatStream()` opens a streaming request to Groq with a `45s` timeout (`createCombinedAbortSignal`). If a timeout fires mid-stream, `streamChunks()` rethrows the `GroqProviderError(504, "TIMEOUT")` cleanly so the client receives a structured SSE `error` event rather than a generic `500`.
5. If the stream finishes with zero non-whitespace text, the server emits an SSE `error` event instead of an empty `done` event.

#### B. Document Analysis & Verbatim Quote Verification Flow (`POST /api/analyze`)
1. `validateAnalyzePayload()` validates `text`, `perspective`, and optional `quizCount` (`10 | 15 | 20`).
2. `createJsonCompletion()` requests structured JSON (`response_format: { type: "json_object" }`) with at most one bounded retry (`maxAttempts = 2`) exclusively for transient upstream `502`/`503` or network errors (never retrying `4xx`, `429`, timeouts, or aborted signals).
3. `verifyAndNormalizeAnalysis()` performs deterministic post-processing:
   - Normalizes topics, action items, decisions, recommendations, revision notes, key data, implications, flashcards, and quiz questions.
   - **Verbatim quote verification**: `findMatchingQuoteInSource()` checks every `insights[].exactQuote` and `grounding.supportedFacts[].exactQuote` against the original `sourceText` (exact substring match first, then whitespace/quote-normalized span extraction back to the original source slice). Any quote not present in the source is stripped and marked `hasEvidence: false`.
   - Preserves `grounding.interpretations` and `grounding.informationGaps` cleanly separated from verified source facts.

#### C. Configurable Quiz Generation & Controlled Continuation (`POST /api/quiz`)
1. `validateQuizPayload()` enforces `count` ∈ `{10, 15, 20}` (default `10`).
2. `generateGroundedQuizQuestions()` requests `count` distinct, source-grounded 4-option questions.
3. `normalizeAndValidateQuizItems()` validates every item: non-empty question, 4 distinct options, valid `correctIndex` (`0–3`), non-empty explanation, and near-duplicate filtering via normalized token similarity.
4. If the initial AI response returns fewer than `count` valid unique questions (e.g., an under-generated 1-question response), controlled continuation makes up to `MAX_QUIZ_CONTINUATION_ATTEMPTS` (`3`) bounded follow-up calls passing existing question stems to avoid repeats.
5. If the source text genuinely cannot support all requested distinct questions, the server returns the valid subset alongside `insufficientSource: true` and an honest `message` rather than fabricating duplicates.

---

## 4. Security Boundaries

| Boundary | Enforcement Mechanism |
|---|---|
| Secret Isolation | `GROQ_API_KEY` exists solely in `server.ts` (`process.env`). Never prefixed with `VITE_`; verified absent from `public/` bundles. |
| Header Hardening | `app.disable("x-powered-by")`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` on `/api/*` JSON routes. |
| Input & Payload Limits | `express.json({ limit: "512kb" })`, `MAX_INPUT_LENGTH = 50_000`, ASCII control-character sanitization, strict allowlists for `length`, `perspective`, and `count`. |
| Abuse & Quota Protection | Sliding-window rate limiter (`30` requests / `60s` per IP returning `429` + `Retry-After`), zero retry on `429` or `4xx`. |
| Safe Rendering | React text bindings (`{...}`) throughout `src/components/*.tsx`; zero `dangerouslySetInnerHTML` or raw HTML injection. |
| Error Hygiene | Unknown `/api/*` routes return JSON `404`; upstream provider errors are mapped through `GroqProviderError` / `parseApiError` so stack traces, hostnames, and secrets are never exposed. |
