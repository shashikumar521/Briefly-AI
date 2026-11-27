# Briefly AI

**Understand More. Read Less.**

Briefly AI is a full-stack AI text intelligence workspace that transforms lengthy articles, research papers, and notes into clear summaries, evidence-backed insights, actionable takeaways, and study materials.

## Features

- **Real-Time Streaming Summaries**: Streams summaries progressively via Server-Sent Events (SSE) with **Short**, **Medium**, and **Detailed** lengths.
- **Audience Perspectives**: Tailors summary tone and focus for **Student**, **Researcher**, or **Professional** readers.
- **Document Intelligence**: Calculates word count, character count, estimated reading time, and extracts key topics for the current source text.
- **Insight Trace**: Verifies extracted insights against the original input and highlights the exact supporting passage when selected.
- **Actionable Intelligence**: Separates extracted **Tasks**, **Decisions**, and **Recommendations** with one-click copy support.
- **Smart Study Mode**: Generates structured **Revision Notes**, interactive **Flashcards**, and a source-grounded **Quiz**.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Backend**: Express.js, TypeScript (`tsx`)
- **AI Inference**: Groq API (OpenAI-compatible chat completions, default model `openai/gpt-oss-120b`)
- **Streaming**: Server-Sent Events (SSE)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and set your Groq API key:

```bash
cp .env.example .env
```

Environment variables:

- `GROQ_API_KEY`: Your Groq API key (server-side only; never exposed to the client).
- `GROQ_MODEL`: Optional model override (defaults to `openai/gpt-oss-120b`).
- `APP_URL`: Optional application URL.

### 3. Run the development server

```bash
npm run dev
```

The app and API server run on `http://localhost:3000`.

### 4. Run tests, lint, and production build

```bash
npm test
npm run lint
npm run build
npm start
```

## Security & Privacy Notes

- All Groq API requests are executed exclusively on the Express backend (`server.ts`).
- API keys are read from server-side environment variables and are never included in frontend bundles or API responses.
- `.gitignore` excludes `node_modules/`, `dist/`, `build/`, `coverage/`, `*.log`, and `.env*` while keeping `.env.example`.
