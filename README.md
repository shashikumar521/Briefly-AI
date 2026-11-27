# Briefly AI

**Understand More. Read Less.**

Briefly AI is a full-stack AI text intelligence workspace that transforms lengthy articles, research papers, and notes into clear summaries, evidence-backed insights, actionable takeaways, and study materials.

---

## Core Capabilities

- **Real-Time Streaming Summaries**: Streams **Short**, **Medium**, and **Detailed** summaries progressively over Server-Sent Events (SSE).
- **Audience Perspectives**: Adapts summary framing for **Student**, **Researcher**, or **Professional** readers.
- **Document Intelligence**: Computes live word count, character count, estimated reading time, and extracts key topics for the active source text.
- **Insight Trace**: Verifies extracted insights verbatim against the original input and highlights the exact supporting passage when selected.
- **Actionable Intelligence**: Separates **Tasks**, **Decisions**, and **Recommendations** with one-click copy support.
- **Smart Study Mode**: Generates structured **Revision Notes**, interactive **Flashcards**, and a source-grounded comprehension **Quiz**.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Express.js, TypeScript (`tsx`)
- **AI Inference**: Groq OpenAI-compatible Chat Completions API (default model: `openai/gpt-oss-120b`)
- **Streaming Protocol**: Server-Sent Events (`text/event-stream`)

---

## Local Setup

### Prerequisites

- **Node.js** 20+ and **npm**
- A **Groq API key** (Free Tier supported)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and populate your local variables:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GROQ_API_KEY` | Yes | — | Server-side Groq API key (never exposed to browser bundles) |
| `GROQ_MODEL` | No | `openai/gpt-oss-120b` | Configurable Groq model ID |
| `PORT` | No | `3000` | HTTP port bound by Express (`0.0.0.0:$PORT`) |
| `APP_URL` | No | — | Public deployment URL |

### 3. Run in development

```bash
npm run dev
```

Express starts on `http://localhost:3000` and mounts Vite middleware in SPA mode (`server.ts`).

### 4. Verify lint, tests, and build

```bash
npm run lint
npm test
npm run build
```

---

## Production Deployment Architecture

Briefly AI uses a **unified Express + Vite architecture** (`server.ts` + `vite.config.ts` + `vercel.json`):

- **Build step (`npm run build`)**: Runs `vite build` to compile the React + Tailwind SPA into `public/` (including static assets via `copy-unbundled-src-assets`).
- **Vercel Express Function (`server.ts`)**: Exports the Express application (`export default app`) with `framework: "express"` in `vercel.json`, exposing `POST /api/summarize/stream` (unbuffered SSE) and `POST /api/analyze` (JSON) with `maxDuration: 60`.
- **Static Delivery & SPA Fallback**: Vercel serves compiled Vite assets directly from `public/` via its global CDN (without relying on `express.static()`), and `vercel.json` rewrites non-API client routes to `/index.html`.
- **Local Runtime (`npm run dev` / `NODE_ENV=production npm start`)**: Running `tsx server.ts` starts an HTTP server on `0.0.0.0:${PORT || 3000}` with Vite middleware in development or local `public/` static serving in production.

### Vercel Deployment Prerequisites

- **Framework Preset**: Express (`"framework": "express"` in `vercel.json`)
- **Build Command**: `npm run build`
- **Output Directory**: Managed automatically via Vercel's `public/` CDN directory (leave Output Directory unset / default)
- **Required Environment Variables**:
  - `GROQ_API_KEY` (Server-side secret — never prefix with `VITE_`)
  - `GROQ_MODEL` (Optional, defaults to `openai/gpt-oss-120b`)

---

## Security & Repository Hygiene

- All Groq API requests are executed exclusively on the Express backend (`server.ts`); `GROQ_API_KEY` is read from `process.env` and never bundled into client code or returned in responses.
- API routes enforce input sanitization, a `50,000`-character limit (`512kb` JSON limit), allowlisted length/perspective validation, `45s` upstream timeouts, and sliding-window rate limiting (`trust proxy` enabled for reverse proxies).
- `.gitignore` excludes `node_modules/`, `dist/`, `public/`, `.vercel/`, `build/`, `coverage/`, `*.log`, `.env*`, `*.pem`, `*.key`, and `credentials*.json` while keeping `.env.example`.

