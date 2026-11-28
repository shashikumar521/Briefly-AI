# Briefly AI — API Documentation

All API routes are served under `/api/*` by the Express backend (`server.ts`, deployed on Vercel via `api/index.ts`).

---

## Global API Behavior

### Security & Caching Headers
Every `/api/*` response includes:
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: no-referrer`
- `Cache-Control: no-store` and `Pragma: no-cache` (overridden to `Cache-Control: no-cache, no-transform` on the SSE stream endpoint)
- `X-Powered-By` header is explicitly disabled.

### Payload & Rate Limits
- **JSON body limit**: `512kb` (`413 PAYLOAD_TOO_LARGE` if exceeded).
- **Text input limit**: `50,000` characters after control-character sanitization (`413 INPUT_TOO_LONG` if exceeded).
- **Rate limit**: Sliding window of `30` requests per `60` seconds per client IP on `POST /api/summarize/stream`, `POST /api/analyze`, and `POST /api/quiz`. Exceeding the limit returns HTTP `429` with a `Retry-After` header.
- **Upstream timeout**: `45,000 ms` (`45s`) per Groq request (`504 TIMEOUT`).

### Standard Error Response Format
All non-streaming errors return JSON:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Please paste or enter some text before summarizing."
}
```

### Error Codes Reference

| HTTP Status | `code` | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Missing/empty text, malformed JSON, or invalid `length`, `perspective`, or `count`. |
| `401` | `AUTH_ERROR` | Missing or invalid server-side `GROQ_API_KEY`. |
| `404` | `NOT_FOUND` | Unknown `/api/*` route. |
| `413` | `INPUT_TOO_LONG` / `PAYLOAD_TOO_LARGE` | Text exceeds `50,000` characters or request body exceeds `512kb`. |
| `429` | `RATE_LIMIT` | Local sliding-window limit or upstream Groq quota limit reached. Includes `Retry-After`. |
| `500` | `API_ERROR` | Unexpected backend or empty/malformed upstream response error. |
| `502` | `UPSTREAM_ERROR` | Upstream Groq service returned an invalid or unavailable response. |
| `504` | `TIMEOUT` | Upstream Groq request timed out before or during streaming. |

---

## Endpoints

### 1. `GET /api/health`

Returns server readiness and configuration status without exposing any secret values.

#### Response (`200 OK`)
```json
{
  "status": "ok",
  "groqConfigured": true,
  "model": "openai/gpt-oss-120b"
}
```

---

### 2. `POST /api/summarize/stream`

Streams an AI-generated summary tailored to the selected length and audience using **Server-Sent Events (SSE)**.

#### Request Headers
- `Content-Type: application/json`

#### Request Body
```json
{
  "text": "Distributed solar microgrids cut transmission losses by up to 34%...",
  "length": "medium",
  "perspective": "researcher"
}
```

| Field | Type | Required | Allowed Values |
|---|---|---|---|
| `text` | `string` | Yes | Non-empty string, `1..50,000` characters after trimming/sanitization |
| `length` | `string` | Yes | `"short"`, `"medium"`, `"detailed"` |
| `perspective` | `string` | Yes | `"student"`, `"researcher"`, `"professional"` |

#### Pre-Stream Validation / Auth Errors
Returned as standard JSON (`400`, `401`, `413`, `429`, `502`, `504`) before SSE headers are written.

#### Streaming Response (`200 OK`)
- `Content-Type: text/event-stream; charset=utf-8`
- `Cache-Control: no-cache, no-transform`
- `Connection: keep-alive`
- `X-Accel-Buffering: no`

Each SSE event is formatted as `data: <JSON>\n\n`:

1. **Token chunk**:
```text
data: {"type":"chunk","text":"Distributed solar microgrids "}
```

2. **Completion event** (emitted only when non-empty summary text was streamed):
```text
data: {"type":"done","fullText":"Distributed solar microgrids reduce transmission losses...","summaryWords":42,"sourceWords":310,"readingTimeMinutes":1,"model":"openai/gpt-oss-120b"}
```

3. **Mid-stream error event** (e.g., mid-stream timeout, upstream drop, or empty stream):
```text
data: {"type":"error","status":504,"code":"TIMEOUT","message":"The AI request timed out. Please try again."}
```

If the client disconnects mid-stream, the server aborts the upstream `AbortController` immediately.

---

### 3. `POST /api/analyze`

Generates structured document intelligence, server-verified Insight Trace quotes, epistemological grounding for the Source-Grounded Understanding Report, actionable intelligence, and Smart Study Mode materials.

#### Request Body
```json
{
  "text": "Distributed solar microgrids cut transmission losses by up to 34%...",
  "perspective": "researcher",
  "quizCount": 10
}
```

| Field | Type | Required | Allowed Values |
|---|---|---|---|
| `text` | `string` | Yes | Non-empty string, `1..50,000` characters |
| `perspective` | `string` | Yes | `"student"`, `"researcher"`, `"professional"` |
| `quizCount` | `number` | No | `10` (default), `15`, or `20` |

#### Response (`200 OK`)
```json
{
  "topics": ["Solar Microgrids", "Grid Resilience", "Cost Recovery"],
  "insights": [
    {
      "id": 1,
      "category": "Key Finding",
      "summary": "Microgrids reduce transmission losses by up to 34%.",
      "exactQuote": "Distributed solar microgrids cut transmission losses by up to 34%.",
      "hasEvidence": true
    }
  ],
  "grounding": {
    "supportedFacts": [
      {
        "statement": "Distributed solar microgrids cut transmission losses by up to 34%.",
        "exactQuote": "Distributed solar microgrids cut transmission losses by up to 34%.",
        "hasEvidence": true
      }
    ],
    "interpretations": [
      "Localized storage reduces utility peak congestion risk during high-demand intervals."
    ],
    "informationGaps": [
      "The document does not specify maintenance costs across multi-year winter cycles."
    ]
  },
  "actions": {
    "actionItems": ["Evaluate pilot feeders with high line-loss rates."],
    "decisions": ["Prioritize battery-backed community microgrids over new peaker capacity."],
    "recommendations": ["Publish quarterly feeder reliability benchmarks."]
  },
  "study": {
    "notes": ["Microgrids pair local generation with battery buffering."],
    "keyData": ["Up to 34% reduction in transmission losses."],
    "implications": ["Lower line losses improve community resilience during grid outages."],
    "flashcards": [
      {
        "front": "How much can distributed solar microgrids reduce transmission losses?",
        "back": "By up to 34%, according to the source text."
      }
    ],
    "quiz": [
      {
        "question": "What reduction in transmission losses is attributed to distributed solar microgrids?",
        "options": ["Up to 12%", "Up to 34%", "Up to 58%", "Up to 75%"],
        "correctIndex": 1,
        "explanation": "The source explicitly states transmission losses drop by up to 34%."
      }
    ]
  },
  "quizMeta": {
    "requestedCount": 10,
    "generatedCount": 10,
    "insufficientSource": false
  }
}
```

#### Server-Side Grounding Guarantee
Before sending the response, `verifyAndNormalizeAnalysis()` verifies every `insights[].exactQuote` and `grounding.supportedFacts[].exactQuote` verbatim against the submitted `text`. Unmatched quotes are cleared (`exactQuote: ""`) and flagged `hasEvidence: false`.

---

### 4. `POST /api/quiz`

Generates a dedicated set of `10`, `15`, or `20` distinct, source-grounded 4-option multiple-choice questions for Smart Study Mode.

#### Request Body
```json
{
  "text": "Distributed solar microgrids cut transmission losses by up to 34%...",
  "perspective": "student",
  "count": 15
}
```

| Field | Type | Required | Allowed Values |
|---|---|---|---|
| `text` | `string` | Yes | Non-empty string, `1..50,000` characters |
| `perspective` | `string` | Yes | `"student"`, `"researcher"`, `"professional"` |
| `count` | `number` | No | `10` (default), `15`, or `20` |

#### Response (`200 OK`)
```json
{
  "quiz": [
    {
      "question": "What is the primary operational benefit highlighted in the passage?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 1,
      "explanation": "Short explanation grounded in the source text."
    }
  ],
  "requestedCount": 15,
  "generatedCount": 15,
  "insufficientSource": false,
  "message": null
}
```

When a very short source text cannot honestly support all requested distinct questions after controlled continuation (up to 3 bounded attempts), the endpoint returns the valid deduplicated questions with `"insufficientSource": true` and an explanatory `"message"`.

---

### 5. Unknown `/api/*` Routes

Any unmatched path under `/api/*` returns a structured JSON `404` instead of falling through to the SPA HTML fallback:

```json
{
  "code": "NOT_FOUND",
  "message": "Requested API endpoint does not exist."
}
```
