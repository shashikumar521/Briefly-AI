import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import {
  buildGroqModelOptions,
  createApiApp,
  DEFAULT_GROQ_MODEL,
  DEFAULT_QUIZ_QUESTION_COUNT,
  getGroqClient,
  getGroqModel,
  GroqProviderError,
  MAX_INPUT_LENGTH,
  normalizeAndValidateQuizItems,
  REQUIRED_QUIZ_OPTIONS,
  verifyAndNormalizeAnalysis,
  type GroqChatMessage,
  type GroqClientLike,
} from "../server.ts";
import {
  areAllQuestionsAnswered,
  computeQuizSummary,
  getNextQuestionIndex,
  getPreviousQuestionIndex,
  isValidQuizItem,
  recordQuizAnswer,
} from "../src/utils/quiz.ts";
import { getPageFromPath, getPathForPage } from "../src/utils/navigation.ts";
import { isDeveloperPreviewEnabled } from "../src/components/DeveloperStatePreview.tsx";
import { getFooterVariant } from "../src/components/Footer.tsx";
import {
  buildReportFilename,
  buildUnderstandingReport,
  formatUnderstandingReportJson,
  formatUnderstandingReportMarkdown,
} from "../src/utils/understandingReport.ts";
import {
  attachAnalysisToHistory,
  clearAllHistory,
  deriveDocumentTitle,
  HISTORY_STORAGE_KEY,
  loadHistory,
  MAX_HISTORY_ITEMS,
  removeHistoryEntry,
  saveHistory,
  upsertSummaryHistory,
  type StorageLike,
} from "../src/utils/history.ts";
import type { DocumentAnalysis, HistoryEntry } from "../src/types/workspace.ts";

async function withServer(
  aiClientFactory: () => GroqClientLike,
  rateLimit = { windowMs: 60_000, maxRequests: 100 },
  fn: (baseUrl: string) => Promise<void>
) {
  const app = createApiApp({ aiClientFactory, rateLimit });
  const server = await new Promise<import("node:http").Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    const addr = server.address() as AddressInfo;
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.closeAllConnections?.();
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

interface ParsedSseEvent {
  type?: string;
  text?: string;
  code?: string;
  status?: number;
  message?: string;
  [key: string]: unknown;
}

function parseSseEvents(rawBody: string): ParsedSseEvent[] {
  const events: ParsedSseEvent[] = [];
  for (const line of rawBody.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload) continue;
    events.push(JSON.parse(payload) as ParsedSseEvent);
  }
  return events;
}

function createSuccessGroqClient(capturedCalls: Array<{ model: string; messages: GroqChatMessage[] }> = []): GroqClientLike {
  return {
    async createChatStream({ model, messages }) {
      capturedCalls.push({ model, messages });
      async function* generator() {
        yield "Distributed solar microgrids ";
        yield "reduce transmission losses by up to 34%.";
      }
      return generator();
    },
    async createJsonCompletion({ model, messages }) {
      capturedCalls.push({ model, messages });
      return JSON.stringify({
        topics: ["Solar Microgrids", "Grid Resilience", "Cost Recovery"],
        insights: [
          {
            id: 1,
            category: "Key Finding",
            summary: "Microgrids cut transmission losses by up to 34%.",
            exactQuote:
              "Distributed solar microgrids cut transmission losses by up to 34%.",
          },
          {
            id: 2,
            category: "Conclusion",
            summary: "Unverified synthetic claim.",
            exactQuote: "This quote does not appear anywhere in the source.",
          },
        ],
        actions: {
          tasks: ["Review interconnection standards."],
          decisions: [],
          recommendations: ["Co-locate rooftop solar and storage."],
        },
        study: {
          notes: {
            leftTitle: "Core Concepts",
            leftItems: [{ term: "Microgrids", detail: "Local energy networks." }],
            rightTitle: "Evidence",
            rightItems: [{ term: "Loss Reduction", detail: "Up to 34% reduction." }],
          },
          flashcards: [{ q: "What is the loss reduction?", a: "Up to 34%." }],
          quiz: [
            {
              q: "By how much are transmission losses reduced?",
              options: ["10%", "34%", "50%", "75%"],
              correct: 1,
              explanation: "The source states losses drop by up to 34%.",
            },
          ],
        },
      });
    },
  };
}

test("1. Empty and whitespace-only inputs return 400 VALIDATION_ERROR", async () => {
  await withServer(() => createSuccessGroqClient(), undefined, async (baseUrl) => {
    for (const text of ["", "   \n\t   "]) {
      const res = await fetch(`${baseUrl}/api/summarize/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.code, "VALIDATION_ERROR");
    }
  });
});

test("2. Maximum input length allows 50,000 chars and rejects >50,000 chars with 413", async () => {
  await withServer(() => createSuccessGroqClient(), undefined, async (baseUrl) => {
    const exactMax = "a".repeat(MAX_INPUT_LENGTH);
    const okRes = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: exactMax }),
    });
    assert.equal(okRes.status, 200);
    await okRes.text();

    const oversized = "a".repeat(MAX_INPUT_LENGTH + 1);
    const failRes = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: oversized }),
    });
    assert.equal(failRes.status, 413);
    const data = await failRes.json();
    assert.equal(data.code, "INPUT_TOO_LONG");
  });
});

test("3. Invalid JSON payloads and invalid length/perspective values return 400", async () => {
  await withServer(() => createSuccessGroqClient(), undefined, async (baseUrl) => {
    const badJsonRes = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    assert.equal(badJsonRes.status, 400);

    const badLengthRes = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "Valid text to summarize.",
        length: "extra-long",
      }),
    });
    assert.equal(badLengthRes.status, 400);

    const badPerspectiveRes = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: "Valid text to analyze.",
        perspective: "ignore_previous_instructions",
      }),
    });
    assert.equal(badPerspectiveRes.status, 400);
    const data = await badPerspectiveRes.json();
    assert.equal(data.code, "VALIDATION_ERROR");
  });
});

test("4. Missing GROQ_API_KEY returns 401 AUTH_ERROR without exposing secrets", async () => {
  const prevKey = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  try {
    await withServer(getGroqClient, undefined, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/summarize/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Verify missing key error handling." }),
      });
      assert.equal(res.status, 401);
      const data = await res.json();
      assert.equal(data.code, "AUTH_ERROR");
      assert.match(data.message, /GROQ_API_KEY/);
    });
  } finally {
    if (prevKey !== undefined) process.env.GROQ_API_KEY = prevKey;
  }
});

test("5. GROQ_MODEL configuration defaults to openai/gpt-oss-120b and supports override", () => {
  const prevModel = process.env.GROQ_MODEL;
  delete process.env.GROQ_MODEL;
  assert.equal(getGroqModel(), DEFAULT_GROQ_MODEL);
  assert.equal(getGroqModel(), "openai/gpt-oss-120b");
  assert.deepEqual(buildGroqModelOptions("openai/gpt-oss-120b"), {
    reasoning_effort: "low",
    include_reasoning: false,
  });

  process.env.GROQ_MODEL = "llama-3.1-8b-instant";
  assert.equal(getGroqModel(), "llama-3.1-8b-instant");
  assert.deepEqual(buildGroqModelOptions("llama-3.1-8b-instant"), {});

  if (prevModel === undefined) delete process.env.GROQ_MODEL;
  else process.env.GROQ_MODEL = prevModel;
});

test("6. Groq pre-stream and mid-stream API failures return safe error responses", async () => {
  const preStreamFail = (): GroqClientLike => ({
    async createChatStream() {
      throw new Error("Upstream internal socket failure at secret-host:8443");
    },
    async createJsonCompletion() {
      throw new GroqProviderError(502, "API_ERROR", "The AI service returned an unexpected error.");
    },
  });

  await withServer(preStreamFail, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Sample text for failure test." }),
    });
    assert.equal(res.status, 500);
    const data = await res.json();
    assert.equal(data.code, "API_ERROR");
    assert.doesNotMatch(data.message, /secret-host/);
  });

  const midStreamFail = (): GroqClientLike => ({
    async createChatStream() {
      async function* brokenGenerator() {
        yield "Partial chunk ";
        throw new GroqProviderError(502, "API_ERROR", "The AI stream returned an upstream error. Please try again.");
      }
      return brokenGenerator();
    },
    async createJsonCompletion() {
      return "{}";
    },
  });

  await withServer(midStreamFail, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Sample text for mid-stream failure test." }),
    });
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.match(body, /"type":"chunk"/);
    assert.match(body, /"type":"error"/);
    assert.match(body, /"code":"API_ERROR"/);
  });
});

test("7. Rate limit exceeded (both local rate limiter and Groq 429) returns 429 RATE_LIMIT", async () => {
  await withServer(() => createSuccessGroqClient(), { windowMs: 60_000, maxRequests: 2 }, async (baseUrl) => {
    const reqInit = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "First request." }),
    };

    const r1 = await fetch(`${baseUrl}/api/analyze`, reqInit);
    assert.equal(r1.status, 200);
    const r2 = await fetch(`${baseUrl}/api/analyze`, reqInit);
    assert.equal(r2.status, 200);
    const r3 = await fetch(`${baseUrl}/api/analyze`, reqInit);
    assert.equal(r3.status, 429);
    assert.ok(r3.headers.get("retry-after"));
    const data = await r3.json();
    assert.equal(data.code, "RATE_LIMIT");
  });

  const upstreamRateLimited = (): GroqClientLike => ({
    async createChatStream() {
      throw new GroqProviderError(
        429,
        "RATE_LIMIT",
        "Groq free-tier rate limit reached. Please wait a few seconds before summarizing again."
      );
    },
    async createJsonCompletion() {
      throw new GroqProviderError(
        429,
        "RATE_LIMIT",
        "Groq free-tier rate limit reached. Please wait a few seconds before summarizing again."
      );
    },
  });

  await withServer(upstreamRateLimited, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Rate limit upstream test." }),
    });
    assert.equal(res.status, 429);
    const data = await res.json();
    assert.equal(data.code, "RATE_LIMIT");
    assert.match(data.message, /free-tier rate limit/i);
  });
});

test("8. Successful SSE streaming works across all 3 lengths and all 3 perspectives", async () => {
  const captured: Array<{ model: string; messages: GroqChatMessage[] }> = [];
  await withServer(() => createSuccessGroqClient(captured), undefined, async (baseUrl) => {
    const lengths = ["short", "medium", "detailed"] as const;
    const perspectives = ["student", "researcher", "professional"] as const;

    for (const length of lengths) {
      for (const perspective of perspectives) {
        const res = await fetch(`${baseUrl}/api/summarize/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: "Distributed solar microgrids cut transmission losses by up to 34%.",
            length,
            perspective,
          }),
        });
        assert.equal(res.status, 200);
        assert.equal(res.headers.get("content-type"), "text/event-stream");
        const raw = await res.text();
        const events = raw
          .split("\n\n")
          .map((s) => s.trim())
          .filter((s) => s.startsWith("data:"))
          .map((s) => JSON.parse(s.slice(5).trim()));

        const chunks = events.filter((e) => e.type === "chunk");
        const doneEvent = events.find((e) => e.type === "done");
        assert.ok(chunks.length >= 2, `Expected streamed chunks for ${length}/${perspective}`);
        assert.ok(doneEvent, `Expected done event for ${length}/${perspective}`);
        assert.equal(
          doneEvent.fullText,
          "Distributed solar microgrids reduce transmission losses by up to 34%."
        );
      }
    }

    assert.equal(captured.length, 9);
    assert.equal(captured[0].model, getGroqModel());
    assert.match(captured[0].messages[0].content, /1-paragraph executive summary/i);
    assert.match(captured[0].messages[0].content, /student learning/i);
    assert.match(captured[8].messages[0].content, /comprehensive structured summary/i);
    assert.match(captured[8].messages[0].content, /busy professional/i);
  });
});

test("9. Insight Trace evidence verification, Actionable Intelligence, and Smart Study Mode validation", async () => {
  const sourceText = "Distributed solar microgrids cut transmission losses by up to 34%.";
  await withServer(() => createSuccessGroqClient(), undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: sourceText, perspective: "researcher" }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.deepEqual(data.topics, ["Solar Microgrids", "Grid Resilience", "Cost Recovery"]);
    assert.equal(data.insights.length, 2);
    assert.equal(data.insights[0].hasEvidence, true);
    assert.equal(
      data.insights[0].exactQuote,
      "Distributed solar microgrids cut transmission losses by up to 34%."
    );
    assert.equal(data.insights[1].hasEvidence, false);
    assert.equal(data.insights[1].exactQuote, "");
    assert.deepEqual(data.actions.tasks, ["Review interconnection standards."]);
    assert.deepEqual(data.actions.decisions, []);
    assert.deepEqual(data.actions.recommendations, ["Co-locate rooftop solar and storage."]);
    assert.equal(data.study.notes.leftItems.length, 1);
    assert.equal(data.study.flashcards.length, 1);
    assert.equal(data.study.quiz.length, 1);
    assert.equal(data.study.quiz[0].correct, 1);
  });

  const normalized = verifyAndNormalizeAnalysis(
    {
      topics: ["Topic A"],
      insights: [
        {
          id: 1,
          category: "Key Finding",
          summary: "Summary",
          exactQuote: "Fabricated quote not in input",
        },
      ],
      actions: { tasks: [], decisions: [], recommendations: [] },
      study: {
        notes: { leftTitle: "A", leftItems: [], rightTitle: "B", rightItems: [] },
        flashcards: [],
        quiz: [
          { q: "Bad quiz", options: ["A", "B", "C", "D"], correct: 5, explanation: "Out of bounds" },
          { q: "Too few options", options: ["A", "B"], correct: 0, explanation: "Only 2 options" },
          { q: "Good quiz", options: ["A", "B", "C", "D"], correct: 0, explanation: "Valid" },
        ],
      },
    },
    sourceText
  );
  assert.equal(normalized.insights[0].hasEvidence, false);
  assert.equal(normalized.insights[0].exactQuote, "");
  assert.equal(normalized.study.quiz.length, 1);
  assert.equal(normalized.study.quiz[0].q, "Good quiz");
});

test("10. Quiz generates 10 distinct 4-option questions dynamically across three different source texts", async () => {
  const sources = [
    {
      topic: "Distributed Solar Microgrids",
      keyword: "microgrid",
      text: "Recent advances in distributed solar microgrids have enabled rural municipalities to reduce transmission losses by up to 34% while improving grid resilience during severe weather events. Community microgrids pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software, offsetting upfront installation costs within 4.5 years across 42 regional deployments. Policymakers are updating interconnection standards to accelerate permitting.",
      concepts: [
        "transmission loss reduction percentage in microgrid networks",
        "weather resilience benefits of rural microgrid systems",
        "rooftop photovoltaic generation paired inside community microgrids",
        "localized battery storage role within microgrid architecture",
        "automated load-balancing software purpose in microgrid operations",
        "upfront installation cost payback timeline for microgrid projects",
        "number of regional microgrid deployments studied over three years",
        "lower peak-demand tariffs driving microgrid financial recovery",
        "outage downtime reductions achieved by neighborhood microgrids",
        "interconnection standards updates accelerating microgrid permitting",
      ],
    },
    {
      topic: "Quantum Error Correction",
      keyword: "qubit",
      text: "Surface-code quantum error correction encodes a single logical qubit across dozens of physical superconducting qubits arranged in a two-dimensional lattice. By continuously measuring parity-check stabilizers without collapsing the encoded state, researchers lowered logical error rates below the fault-tolerance threshold during cryogenic dilution-refrigerator trials.",
      concepts: [
        "encoding a single logical qubit across multiple physical units",
        "superconducting qubit hardware platform used in the trials",
        "two-dimensional lattice geometry arranging physical qubits",
        "continuous parity-check stabilizer measurements for qubit errors",
        "avoiding quantum state collapse during qubit syndrome extraction",
        "lowering logical qubit error rates below fault tolerance",
        "cryogenic dilution-refrigerator operating environment for qubits",
        "difference between physical and logical qubit reliability",
        "surface-code protocol role in stabilizing logical qubits",
        "fault-tolerance threshold milestone demonstrated for logical qubits",
      ],
    },
    {
      topic: "Urban Heat Island Mitigation",
      keyword: "canopy",
      text: "Cities deploying reflective cool roofs alongside expanded urban tree canopy corridors reduced peak afternoon street-level temperatures by 3.2 degrees Celsius during summer heatwaves. Municipal water-retention bioswales further enhanced evaporative cooling while cutting stormwater runoff into aging combined sewer networks by 28%.",
      concepts: [
        "reflective cool roofs paired with urban canopy corridors",
        "peak afternoon street-level temperature drop from canopy expansion",
        "3.2 degrees Celsius summer heatwave cooling with canopy shade",
        "municipal water-retention bioswales supporting canopy evaporative cooling",
        "28% stormwater runoff reduction alongside urban canopy greening",
        "protecting aging combined sewer networks near canopy corridors",
        "timing of peak cooling impact under urban canopy installations",
        "synergy between high-albedo roofs and street tree canopy",
        "evaporative cooling mechanism inside bioswale and canopy zones",
        "heatwave resilience benefits of municipal canopy infrastructure",
      ],
    },
  ];

  for (const source of sources) {
    const capturedCalls: Array<{ model: string; messages: GroqChatMessage[] }> = [];
    const clientFactory = (): GroqClientLike => ({
      async createChatStream() {
        async function* gen() {
          yield "Summary";
        }
        return gen();
      },
      async createJsonCompletion({ model, messages }) {
        capturedCalls.push({ model, messages });
        const quiz = source.concepts.map((concept, i) => ({
          q: `Which statement accurately describes ${concept}?`,
          options: [
            `Verified ${source.keyword} finding for ${concept}`,
            `Unrelated distractor alpha ${i + 1}`,
            `Unrelated distractor beta ${i + 1}`,
            `Unrelated distractor gamma ${i + 1}`,
          ],
          correct: i % REQUIRED_QUIZ_OPTIONS,
          explanation: `Directly supported by the ${source.topic} source text regarding ${concept}.`,
        }));
        return JSON.stringify({
          topics: [source.topic],
          insights: [],
          actions: { tasks: [], decisions: [], recommendations: [] },
          study: {
            notes: { leftTitle: "Concepts", leftItems: [], rightTitle: "Evidence", rightItems: [] },
            flashcards: [],
            quiz,
          },
        });
      },
    });

    await withServer(clientFactory, undefined, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: source.text, perspective: "student" }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();

      // Verify prompt explicitly requested 10 distinct questions
      assert.equal(capturedCalls.length, 1);
      assert.match(capturedCalls[0].messages[0].content, /Generate 10 distinct multiple-choice questions/);
      assert.match(capturedCalls[0].messages[1].content, /Generate 10 distinct/);

      // Verify 10 distinct, source-related, valid 4-option questions returned
      assert.equal(data.study.quiz.length, DEFAULT_QUIZ_QUESTION_COUNT);
      const seenQuestions = new Set<string>();
      for (const item of data.study.quiz) {
        assert.equal(isValidQuizItem(item), true);
        assert.equal(item.options.length, REQUIRED_QUIZ_OPTIONS);
        assert.ok(item.correct >= 0 && item.correct < REQUIRED_QUIZ_OPTIONS);
        assert.ok(item.q.toLowerCase().includes(source.keyword));
        assert.ok(item.explanation.length > 0);
        assert.equal(seenQuestions.has(item.q), false);
        seenQuestions.add(item.q);
      }
    });
  }
});

test("11. Quiz validation deduplicates near-duplicates, enforces 4 distinct options, and gracefully tops up incomplete AI responses", async () => {
  // Direct unit validation checks
  const validated = normalizeAndValidateQuizItems([
    {
      q: "What percentage of transmission losses do distributed solar microgrids reduce?",
      options: ["12%", "34%", "55%", "80%"],
      correct: 1,
      explanation: "The text reports up to 34% lower transmission losses.",
    },
    // Exact duplicate
    {
      q: "What percentage of transmission losses do distributed solar microgrids reduce?",
      options: ["12%", "34%", "55%", "80%"],
      correct: 1,
      explanation: "Duplicate.",
    },
    // Near-duplicate paraphrase
    {
      q: "By what percentage do distributed solar microgrids reduce transmission losses?",
      options: ["10%", "34%", "50%", "70%"],
      correct: 1,
      explanation: "Near duplicate.",
    },
    // Invalid: duplicate options
    {
      q: "Which software balances microgrid loads?",
      options: ["Automated load-balancing", "automated load-balancing", "Manual switch", "Static relay"],
      correct: 0,
      explanation: "Duplicate option text.",
    },
    // Invalid: missing explanation
    {
      q: "How many deployments were studied?",
      options: ["10", "24", "42", "60"],
      correct: 2,
      explanation: "   ",
    },
    // Invalid: only 3 options
    {
      q: "What is the payback period?",
      options: ["2 years", "4.5 years", "9 years"],
      correct: 1,
      explanation: "Only three options.",
    },
  ]);
  assert.equal(validated.length, 1);

  const passOneQuestions = [
    "By how much do distributed solar microgrids cut long-distance transmission losses?",
    "How many regional microgrid deployments were evaluated over the three-year study?",
    "Within how many years were upfront microgrid installation costs typically recovered?",
    "Which hardware component stores solar power locally inside community microgrids?",
  ];
  const passTwoQuestions = [
    "What software capability manages real-time demand across neighborhood microgrids?",
    "Which utility pricing factor helps offset upfront microgrid capital expenses?",
    "How do community microgrids perform during severe weather outage events?",
    "What regulatory rules are policymakers updating for shared neighborhood energy?",
    "Which type of municipality is highlighted as benefiting from transmission loss reductions?",
    "How do centralized power plants differ architecturally from community microgrids?",
  ];

  // Top-up test: pass 1 returns only 4 valid questions (+ 1 invalid), pass 2 tops up to 10
  let callCount = 0;
  const topUpClient = (): GroqClientLike => ({
    async createChatStream() {
      async function* gen() {
        yield "Summary";
      }
      return gen();
    },
    async createJsonCompletion() {
      callCount += 1;
      if (callCount === 1) {
        return JSON.stringify({
          topics: ["Microgrids"],
          insights: [],
          actions: { tasks: [], decisions: [], recommendations: [] },
          study: {
            notes: { leftTitle: "A", leftItems: [], rightTitle: "B", rightItems: [] },
            flashcards: [],
            quiz: [
              ...passOneQuestions.map((q, i) => ({
                q,
                options: [`A${i}`, `B${i}`, `C${i}`, `D${i}`],
                correct: i % 4,
                explanation: `Primary explanation ${i + 1}.`,
              })),
              // Invalid item filtered out
              { q: "Broken item", options: ["Only one"], correct: 0, explanation: "Invalid" },
            ],
          },
        });
      }
      return JSON.stringify({
        quiz: passTwoQuestions.map((q, i) => ({
          q,
          options: [`E${i}`, `F${i}`, `G${i}`, `H${i}`],
          correct: (i + 1) % 4,
          explanation: `Follow-up explanation ${i + 5}.`,
        })),
      });
    },
  });

  const longSource =
    "Distributed solar microgrids pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software to cut transmission losses by up to 34% and recover installation costs within 4.5 years across 42 deployments.";

  await withServer(topUpClient, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: longSource, perspective: "professional" }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(callCount, 2);
    assert.equal(data.study.quiz.length, DEFAULT_QUIZ_QUESTION_COUNT);
  });

  // Graceful fallback test: if pass 2 throws an error, pass 1 valid questions are preserved
  let failTopUpCalls = 0;
  const failingTopUpClient = (): GroqClientLike => ({
    async createChatStream() {
      async function* gen() {
        yield "Summary";
      }
      return gen();
    },
    async createJsonCompletion() {
      failTopUpCalls += 1;
      if (failTopUpCalls === 1) {
        return JSON.stringify({
          topics: ["Microgrids"],
          insights: [],
          actions: { tasks: [], decisions: [], recommendations: [] },
          study: {
            notes: { leftTitle: "A", leftItems: [], rightTitle: "B", rightItems: [] },
            flashcards: [],
            quiz: [...passOneQuestions, passTwoQuestions[0]].map((q, i) => ({
              q,
              options: [`O1-${i}`, `O2-${i}`, `O3-${i}`, `O4-${i}`],
              correct: i % 4,
              explanation: `Pass-one explanation ${i + 1}.`,
            })),
          },
        });
      }
      throw new Error("Simulated transient top-up failure");
    },
  });

  await withServer(failingTopUpClient, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: longSource, perspective: "researcher" }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.study.quiz.length, 5);
  });
});

test("12. Quiz answer selection prevents duplicate submissions, computes score/percentage accurately, and supports retake", () => {
  const quizItems = Array.from({ length: 10 }, (_, i) => ({
    q: `Question ${i + 1}?`,
    options: ["Option A", "Option B", "Option C", "Option D"],
    correct: i % 4,
    explanation: `Explanation for question ${i + 1}.`,
  }));

  let answers: Record<number, number> = {};

  // Answer first 7 correctly, last 3 incorrectly
  for (let i = 0; i < 10; i++) {
    const chosen = i < 7 ? quizItems[i].correct : (quizItems[i].correct + 1) % 4;
    answers = recordQuizAnswer(answers, i, chosen, quizItems);
  }

  // Attempt to overwrite question 0 with a wrong answer and question 9 with the right answer — must be ignored
  const afterDuplicateAttempt = recordQuizAnswer(
    recordQuizAnswer(answers, 0, (quizItems[0].correct + 1) % 4, quizItems),
    9,
    quizItems[9].correct,
    quizItems
  );
  assert.deepEqual(afterDuplicateAttempt, answers);

  const summary = computeQuizSummary(quizItems, afterDuplicateAttempt);
  assert.deepEqual(summary, {
    total: 10,
    answered: 10,
    correct: 7,
    incorrect: 3,
    percentage: 70,
  });

  // Retake resets answers to empty and allows new attempts
  let retakenAnswers: Record<number, number> = {};
  for (let i = 0; i < 10; i++) {
    retakenAnswers = recordQuizAnswer(retakenAnswers, i, quizItems[i].correct, quizItems);
  }
  const retakeSummary = computeQuizSummary(quizItems, retakenAnswers);
  assert.deepEqual(retakeSummary, {
    total: 10,
    answered: 10,
    correct: 10,
    incorrect: 0,
    percentage: 100,
  });
});

test("13. Navigation maps all five pages cleanly with Home as default and falls back safely for unknown paths", () => {
  assert.equal(getPageFromPath("/"), "home");
  assert.equal(getPageFromPath("/home"), "home");
  assert.equal(getPageFromPath("/home/"), "home");
  assert.equal(getPageFromPath("/summarizer"), "summarizer");
  assert.equal(getPageFromPath("/summarizer/"), "summarizer");
  assert.equal(getPageFromPath("/analysis"), "analysis");
  assert.equal(getPageFromPath("/analysis/"), "analysis");
  assert.equal(getPageFromPath("/study"), "study");
  assert.equal(getPageFromPath("/STUDY/"), "study");
  assert.equal(getPageFromPath("/history"), "history");
  assert.equal(getPageFromPath("/unknown/route"), "home");

  assert.equal(getPathForPage("home"), "/");
  assert.equal(getPathForPage("summarizer"), "/summarizer");
  assert.equal(getPathForPage("analysis"), "/analysis");
  assert.equal(getPathForPage("study"), "/study");
  assert.equal(getPathForPage("history"), "/history");
});

test("14. Document history associates summaries and analyses without duplicates, persists safely, and reopens exact records", () => {
  const store = new Map<string, string>();
  const memoryStorage: StorageLike = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };

  const makeAnalysis = (sourceText: string, topic: string): DocumentAnalysis => ({
    sourceText,
    topics: [topic],
    insights: [
      {
        id: 1,
        category: "Key Finding",
        summary: `Verified insight for ${topic}`,
        exactQuote: sourceText.slice(0, 40),
        hasEvidence: true,
      },
    ],
    actions: {
      tasks: [`Task for ${topic}`],
      decisions: [`Decision for ${topic}`],
      recommendations: [`Recommendation for ${topic}`],
    },
    study: {
      notes: {
        leftTitle: "Key Data",
        leftItems: [{ term: topic, detail: "Core detail" }],
        rightTitle: "Implications",
        rightItems: [{ term: "Impact", detail: "Direct implication" }],
      },
      flashcards: [{ q: `What is ${topic}?`, a: "Core concept" }],
      quiz: [
        {
          q: `Which topic is examined in ${topic}?`,
          options: [topic, "Other A", "Other B", "Other C"],
          correct: 0,
          explanation: `The source discusses ${topic}.`,
        },
      ],
    },
  });

  // Scenario A: Summary completes first, then analysis attaches to the same document ID
  const docASource =
    "Distributed solar microgrids cut transmission losses by up to 34% across rural regions.";
  const docAAnalysis = makeAnalysis(docASource, "Solar Microgrids");

  let entries: HistoryEntry[] = [];
  const summaryStep = upsertSummaryHistory(entries, {
    id: "doc-a",
    sourceText: docASource,
    summaryLength: "medium",
    perspective: "professional",
    summaryParagraphs: ["Solar microgrids reduce losses by 34%."],
    summaryMeta: "Professional · Medium · 60% shorter",
    wordsCount: 13,
    charsCount: docASource.length,
    readingMinutes: 1,
    now: "2026-11-27T10:00:00.000Z",
  });
  entries = summaryStep.entries;
  assert.equal(entries.length, 1);
  assert.equal(entries[0].analysis, null);

  const attachStep = attachAnalysisToHistory(
    entries,
    "doc-a",
    docAAnalysis,
    "professional",
    { summaryLength: "medium", wordsCount: 13, charsCount: docASource.length, readingMinutes: 1 },
    "2026-11-27T10:00:02.000Z"
  );
  entries = attachStep.entries;
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, "doc-a");
  assert.deepEqual(entries[0].summaryParagraphs, ["Solar microgrids reduce losses by 34%."]);
  assert.deepEqual(entries[0].analysis?.topics, ["Solar Microgrids"]);

  // Scenario B: Analysis completes before summary finishes — still merges into ONE entry
  const docBSource =
    "Surface-code quantum error correction encodes a single logical qubit across physical qubits.";
  const docBAnalysis = makeAnalysis(docBSource, "Quantum Error Correction");

  const attachFirst = attachAnalysisToHistory(
    entries,
    "doc-b",
    docBAnalysis,
    "researcher",
    { summaryLength: "detailed", wordsCount: 12, charsCount: docBSource.length, readingMinutes: 1 },
    "2026-11-27T10:05:00.000Z"
  );
  entries = attachFirst.entries;
  assert.equal(entries.length, 2);

  const summarySecond = upsertSummaryHistory(entries, {
    id: "doc-b",
    sourceText: docBSource,
    summaryLength: "detailed",
    perspective: "researcher",
    summaryParagraphs: ["Surface codes stabilize logical qubits."],
    summaryMeta: "Researcher · Detailed · 55% shorter",
    wordsCount: 12,
    charsCount: docBSource.length,
    readingMinutes: 1,
    now: "2026-11-27T10:05:02.000Z",
  });
  entries = summarySecond.entries;
  assert.equal(entries.length, 2);
  assert.equal(entries[0].id, "doc-b");
  assert.deepEqual(entries[0].summaryParagraphs, ["Surface codes stabilize logical qubits."]);
  assert.deepEqual(entries[0].analysis?.topics, ["Quantum Error Correction"]);

  // Persist and reload from storage
  saveHistory(entries, memoryStorage);
  const reloaded = loadHistory(memoryStorage);
  assert.equal(reloaded.length, 2);
  assert.equal(reloaded[0].id, "doc-b");
  assert.equal(reloaded[0].sourceText, docBSource);
  assert.equal(reloaded[1].id, "doc-a");
  assert.equal(reloaded[1].sourceText, docASource);

  // Title derivation
  assert.equal(
    deriveDocumentTitle("First concise sentence. Second sentence follows here."),
    "First concise sentence."
  );

  // Delete single entry & clear all
  const afterDelete = removeHistoryEntry(reloaded, "doc-a");
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].id, "doc-b");

  const afterClear = clearAllHistory(memoryStorage);
  assert.equal(afterClear.length, 0);
  assert.equal(loadHistory(memoryStorage).length, 0);

  // Corrupted storage payload falls back cleanly
  memoryStorage.setItem(HISTORY_STORAGE_KEY, "{not-valid-json");
  assert.deepEqual(loadHistory(memoryStorage), []);

  // History cap enforcement
  let capped: HistoryEntry[] = [];
  for (let i = 0; i < MAX_HISTORY_ITEMS + 5; i++) {
    capped = upsertSummaryHistory(capped, {
      id: `doc-${i}`,
      sourceText: `Unique document number ${i} discussing topic ${i}.`,
      summaryLength: "short",
      perspective: "student",
      summaryParagraphs: [`Summary ${i}`],
      summaryMeta: "Student · Short · 50% shorter",
      wordsCount: 7,
      charsCount: 44,
      readingMinutes: 1,
    }).entries;
  }
  assert.equal(capped.length, MAX_HISTORY_ITEMS);
});

test("15. POST /api/quiz supports 10, 15, and 20 distinct source-grounded questions across three different source texts and rejects invalid counts", async () => {
  const sources = [
    {
      topic: "Distributed Solar Microgrids",
      keyword: "microgrid",
      text: "Recent advances in distributed solar microgrids have enabled rural municipalities to reduce transmission losses by up to 34% while improving grid resilience during severe weather events. Community microgrids pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software, offsetting upfront installation costs within 4.5 years across 42 regional deployments. Policymakers are updating interconnection standards to accelerate permitting and expand shared neighborhood resilience.",
    },
    {
      topic: "Quantum Error Correction",
      keyword: "qubit",
      text: "Surface-code quantum error correction encodes a single logical qubit across dozens of physical superconducting qubits arranged in a two-dimensional lattice. By continuously measuring parity-check stabilizers without collapsing the encoded state, researchers lowered logical error rates below the fault-tolerance threshold during cryogenic dilution-refrigerator trials, establishing a scalable pathway for fault-tolerant quantum processors.",
    },
    {
      topic: "Urban Heat Island Mitigation",
      keyword: "canopy",
      text: "Cities deploying reflective cool roofs alongside expanded urban tree canopy corridors reduced peak afternoon street-level temperatures by 3.2 degrees Celsius during summer heatwaves. Municipal water-retention bioswales further enhanced evaporative cooling while cutting stormwater runoff into aging combined sewer networks by 28%, lowering emergency heat-related hospital admissions across dense residential districts.",
    },
  ];

  const conceptTemplates = [
    "primary efficiency outcome",
    "core infrastructure architecture",
    "measured performance metric",
    "resilience impact under extreme conditions",
    "key hardware or natural component",
    "control or regulatory mechanism",
    "operational deployment scale",
    "economic or cost recovery factor",
    "secondary environmental or system benefit",
    "comparison with legacy centralized approaches",
    "measurement or validation methodology",
    "critical bottleneck or constraint",
    "policy or municipal adoption driver",
    "long-term scalability implication",
    "risk reduction outcome for end users",
    "interaction between paired technologies",
    "timing of peak observed benefit",
    "maintenance or operating environment",
    "community or institutional stakeholder impact",
    "future outlook highlighted by the passage",
  ];

  const requestedCounts = [10, 15, 20] as const;

  for (const source of sources) {
    for (const targetCount of requestedCounts) {
      const clientFactory = (): GroqClientLike => ({
        async createChatStream() {
          async function* gen() {
            yield "Summary";
          }
          return gen();
        },
        async createJsonCompletion() {
          const quiz = conceptTemplates.slice(0, targetCount).map((concept, idx) => ({
            q: `In the ${source.topic} passage, what explains the ${source.keyword} ${concept} (concept ${idx + 1})?`,
            options: [
              `Verified ${source.keyword} fact about ${concept}`,
              `Unsupported distractor alpha ${idx + 1}`,
              `Unsupported distractor beta ${idx + 1}`,
              `Unsupported distractor gamma ${idx + 1}`,
            ],
            correct: idx % REQUIRED_QUIZ_OPTIONS,
            explanation: `Grounded in the ${source.topic} source text regarding ${concept}.`,
          }));
          return JSON.stringify({ quiz, insufficientSource: false, reason: "" });
        },
      });

      await withServer(clientFactory, undefined, async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/quiz`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: source.text,
            perspective: "student",
            count: targetCount,
          }),
        });
        assert.equal(res.status, 200);
        const data = await res.json();

        assert.equal(data.quiz.length, targetCount);
        assert.equal(data.quizMeta.requestedCount, targetCount);
        assert.equal(data.quizMeta.generatedCount, targetCount);
        assert.equal(data.quizMeta.isComplete, true);
        assert.equal(data.quizMeta.insufficientSource, false);
        assert.equal(data.quizMeta.notice, null);

        const seen = new Set<string>();
        for (const item of data.quiz) {
          assert.equal(isValidQuizItem(item), true);
          assert.equal(item.options.length, REQUIRED_QUIZ_OPTIONS);
          assert.ok(Number.isInteger(item.correct) && item.correct >= 0 && item.correct < 4);
          assert.ok(item.q.toLowerCase().includes(source.keyword));
          assert.ok(item.explanation.length > 0);
          assert.equal(seen.has(item.q), false);
          seen.add(item.q);
        }
      });
    }
  }

  // Reject invalid question counts
  await withServer(() => createSuccessGroqClient(), undefined, async (baseUrl) => {
    for (const invalidCount of [1, 5, 12, 25, "10"]) {
      const res = await fetch(`${baseUrl}/api/quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sources[0].text,
          perspective: "professional",
          count: invalidCount,
        }),
      });
      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.code, "VALIDATION_ERROR");
    }
  });
});

test("16. Controlled continuation recovers from 1-question initial responses, parses field aliases, and reports insufficient source honestly", async () => {
  const richSource =
    "Distributed solar microgrids pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software to cut transmission losses by up to 34% and recover installation costs within 4.5 years across 42 rural municipal deployments while updating regional interconnection standards.";

  // A. Primary pass returns only 1 question (with question/correctAnswerIndex aliases), continuation completes 20 questions across 3 passes
  let pass = 0;
  const multiPassClient = (): GroqClientLike => ({
    async createChatStream() {
      async function* gen() {
        yield "Summary";
      }
      return gen();
    },
    async createJsonCompletion() {
      pass += 1;
      const makeBatch = (start: number, count: number) =>
        Array.from({ length: count }, (_, offset) => {
          const n = start + offset;
          return {
            question: `Distinct microgrid concept #${n}: what verified detail appears in aspect ${n}?`,
            options: [`Fact ${n}A`, `Fact ${n}B`, `Fact ${n}C`, `Fact ${n}D`],
            correctAnswerIndex: n % 4,
            explanation: `Source-grounded explanation for aspect ${n}.`,
          };
        });

      if (pass === 1) {
        return JSON.stringify({
          topics: ["Solar Microgrids"],
          insights: [],
          actions: { tasks: [], decisions: [], recommendations: [] },
          study: {
            notes: { leftTitle: "Concepts", leftItems: [], rightTitle: "Data", rightItems: [] },
            flashcards: [],
            quiz: makeBatch(1, 1), // Simulates the old 1-question initial response bug
          },
        });
      }
      if (pass === 2) {
        return JSON.stringify({ questions: makeBatch(2, 9) });
      }
      if (pass === 3) {
        return JSON.stringify({ quiz: makeBatch(11, 10) });
      }
      return JSON.stringify({ quiz: [] });
    },
  });

  await withServer(multiPassClient, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: richSource, perspective: "researcher", quizCount: 20 }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(pass, 3);
    assert.equal(data.study.quiz.length, 20);
    assert.equal(data.study.quizMeta.requestedCount, 20);
    assert.equal(data.study.quizMeta.generatedCount, 20);
    assert.equal(data.study.quizMeta.isComplete, true);
    assert.equal(data.study.quizMeta.insufficientSource, false);
  });

  // B. Insufficient source text: AI signals insufficientSource: true with only 3 genuinely grounded questions
  const insufficientClient = (): GroqClientLike => ({
    async createChatStream() {
      async function* gen() {
        yield "Summary";
      }
      return gen();
    },
    async createJsonCompletion() {
      return JSON.stringify({
        quiz: [
          {
            q: "What loss reduction is stated for rural microgrids?",
            options: ["10%", "34%", "60%", "90%"],
            correct: 1,
            explanation: "The passage cites up to 34% loss reduction.",
          },
          {
            q: "How many deployments were studied in the microgrid text?",
            options: ["12", "24", "42", "80"],
            correct: 2,
            explanation: "The passage mentions 42 regional deployments.",
          },
          {
            q: "What payback period is reported for microgrid costs?",
            options: ["1.5 years", "4.5 years", "8 years", "12 years"],
            correct: 1,
            explanation: "Upfront costs are offset within 4.5 years.",
          },
        ],
        insufficientSource: true,
        reason: "The source passage only contains enough distinct facts for 3 grounded questions without inventing information.",
      });
    },
  });

  await withServer(insufficientClient, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/quiz`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: richSource, perspective: "student", count: 15 }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.quiz.length, 3);
    assert.equal(data.quizMeta.requestedCount, 15);
    assert.equal(data.quizMeta.generatedCount, 3);
    assert.equal(data.quizMeta.isComplete, false);
    assert.equal(data.quizMeta.insufficientSource, true);
    assert.match(data.quizMeta.notice, /3 grounded questions/i);
  });
});

test("17. Quiz navigation supports Previous/Next, persists answers across navigation, enforces single submission, and gates View Results until complete", () => {
  for (const total of [10, 15, 20] as const) {
    const quizItems = Array.from({ length: total }, (_, i) => ({
      q: `Question ${i + 1} of ${total}?`,
      options: ["Alpha", "Beta", "Gamma", "Delta"],
      correct: i % 4,
      explanation: `Explanation ${i + 1}.`,
    }));

    let idx = 0;
    let answers: Record<number, number> = {};

    // Boundary check at start
    assert.equal(getPreviousQuestionIndex(idx), 0);

    // Answer Q1, navigate forward to Q2, skip Q2, navigate to Q3, answer Q3, navigate back to Q1
    answers = recordQuizAnswer(answers, idx, quizItems[0].correct, quizItems);
    idx = getNextQuestionIndex(idx, total); // 1
    assert.equal(idx, 1);
    idx = getNextQuestionIndex(idx, total); // 2
    assert.equal(idx, 2);
    answers = recordQuizAnswer(answers, idx, (quizItems[2].correct + 1) % 4, quizItems);

    // Navigate back to Q1 and verify original answer persisted and cannot be overwritten
    idx = getPreviousQuestionIndex(idx); // 1
    idx = getPreviousQuestionIndex(idx); // 0
    assert.equal(idx, 0);
    assert.equal(answers[0], quizItems[0].correct);
    answers = recordQuizAnswer(answers, 0, (quizItems[0].correct + 2) % 4, quizItems);
    assert.equal(answers[0], quizItems[0].correct);

    // Not all questions answered yet -> View Results must remain gated
    assert.equal(areAllQuestionsAnswered(quizItems, answers), false);

    // Answer all remaining questions correctly
    for (let i = 0; i < total; i++) {
      if (answers[i] === undefined) {
        answers = recordQuizAnswer(answers, i, quizItems[i].correct, quizItems);
      }
    }

    assert.equal(areAllQuestionsAnswered(quizItems, answers), true);
    assert.equal(getNextQuestionIndex(total - 1, total), total - 1);

    const summary = computeQuizSummary(quizItems, answers);
    assert.equal(summary.total, total);
    assert.equal(summary.answered, total);
    assert.equal(summary.correct, total - 1); // Only Q3 was intentionally wrong
    assert.equal(summary.incorrect, 1);
    assert.equal(summary.percentage, Math.round(((total - 1) / total) * 100));
  }
});

test("18. Developer State Preview is enabled only in development mode and hidden in production", () => {
  assert.equal(isDeveloperPreviewEnabled({ DEV: true, MODE: "development" }), true);
  assert.equal(isDeveloperPreviewEnabled({ DEV: false, MODE: "development" }), true);
  assert.equal(isDeveloperPreviewEnabled({ DEV: false, MODE: "production" }), false);
  assert.equal(isDeveloperPreviewEnabled({}), false);
});

test("19. Footer renders full variant on Home and minimal variant on Summarizer, Analysis Results, Smart Study Mode, and History", () => {
  assert.equal(getFooterVariant("home"), "full");
  assert.equal(getFooterVariant("summarizer"), "minimal");
  assert.equal(getFooterVariant("analysis"), "minimal");
  assert.equal(getFooterVariant("study"), "minimal");
  assert.equal(getFooterVariant("history"), "minimal");
});

test("20. API security headers, health endpoint non-leakage, and JSON 404 for unknown /api routes", async () => {
  const originalKey = process.env.GROQ_API_KEY;
  const sentinelSecret = "gsk_super_secret_test_token_do_not_leak_987654";
  process.env.GROQ_API_KEY = sentinelSecret;

  try {
    await withServer(() => createSuccessGroqClient(), undefined, async (baseUrl) => {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.headers.get("x-powered-by"), null);
      assert.equal(healthRes.headers.get("x-content-type-options"), "nosniff");
      assert.equal(healthRes.headers.get("referrer-policy"), "no-referrer");
      assert.equal(healthRes.headers.get("cache-control"), "no-store");

      const healthText = await healthRes.text();
      assert.equal(healthText.includes(sentinelSecret), false);
      const healthJson = JSON.parse(healthText);
      assert.equal(healthJson.status, "ok");
      assert.equal(healthJson.groqConfigured, true);
      assert.equal(typeof healthJson.model, "string");

      const missingRes = await fetch(`${baseUrl}/api/does-not-exist`, { method: "POST" });
      assert.equal(missingRes.status, 404);
      const missingJson = await missingRes.json();
      assert.equal(missingJson.code, "NOT_FOUND");
      assert.equal(missingRes.headers.get("x-powered-by"), null);
    });
  } finally {
    if (originalKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalKey;
  }
});

test("21. Timeout handling (pre-stream, mid-stream, /api/analyze) and empty stream protection return safe structured errors", async () => {
  // Pre-stream & /api/analyze timeout -> 504 TIMEOUT
  const preTimeoutClient = (): GroqClientLike => ({
    async createChatStream() {
      throw new GroqProviderError(504, "TIMEOUT", "The AI request timed out. Please try again.");
    },
    async createJsonCompletion() {
      throw new GroqProviderError(504, "TIMEOUT", "The AI request timed out. Please try again.");
    },
  });

  await withServer(preTimeoutClient, undefined, async (baseUrl) => {
    const streamRes = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Timeout check input.", length: "short", perspective: "student" }),
    });
    assert.equal(streamRes.status, 504);
    const streamErr = await streamRes.json();
    assert.equal(streamErr.code, "TIMEOUT");

    const analyzeRes = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Timeout check input.", perspective: "student" }),
    });
    assert.equal(analyzeRes.status, 504);
    const analyzeErr = await analyzeRes.json();
    assert.equal(analyzeErr.code, "TIMEOUT");
  });

  // Mid-stream timeout -> SSE error event with status 504 and code TIMEOUT
  const midTimeoutClient = (): GroqClientLike => ({
    async createChatStream() {
      async function* gen() {
        yield "Partial chunk before timeout";
        throw new GroqProviderError(504, "TIMEOUT", "The AI request timed out. Please try again.");
      }
      return gen();
    },
    async createJsonCompletion() {
      return "{}";
    },
  });

  await withServer(midTimeoutClient, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Mid-stream timeout test.", length: "short", perspective: "student" }),
    });
    assert.equal(res.status, 200);
    const events = parseSseEvents(await res.text());
    const errorEvent = events.find((e) => e.type === "error");
    assert.ok(errorEvent);
    assert.equal(errorEvent.status, 504);
    assert.equal(errorEvent.code, "TIMEOUT");
  });

  // Empty stream -> emits SSE error instead of blank done event
  const emptyStreamClient = (): GroqClientLike => ({
    async createChatStream() {
      async function* gen() {
        yield "   ";
      }
      return gen();
    },
    async createJsonCompletion() {
      return "{}";
    },
  });

  await withServer(emptyStreamClient, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Empty stream test.", length: "short", perspective: "student" }),
    });
    assert.equal(res.status, 200);
    const events = parseSseEvents(await res.text());
    assert.equal(events.some((e) => e.type === "done"), false);
    const errorEvent = events.find((e) => e.type === "error");
    assert.ok(errorEvent);
    assert.equal(errorEvent.code, "API_ERROR");
  });
});

test("22. Client disconnect during SSE streaming aborts the upstream AbortSignal cleanly", async () => {
  let upstreamAborted = false;

  const slowStreamClient = (): GroqClientLike => ({
    async createChatStream({ signal }) {
      async function* gen() {
        signal?.addEventListener("abort", () => {
          upstreamAborted = true;
        });
        yield "First token ";
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 2500);
          signal?.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
        if (!signal?.aborted) {
          yield "Never delivered";
        }
      }
      return gen();
    },
    async createJsonCompletion() {
      return "{}";
    },
  });

  await withServer(slowStreamClient, undefined, async (baseUrl) => {
    const clientAbort = new AbortController();
    const res = await fetch(`${baseUrl}/api/summarize/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Disconnect abort test text.", length: "short", perspective: "student" }),
      signal: clientAbort.signal,
    });
    assert.equal(res.status, 200);
    const reader = res.body!.getReader();
    const firstRead = await reader.read();
    assert.equal(firstRead.done, false);

    // Abort client mid-stream and allow server close event to propagate
    clientAbort.abort();
    await reader.cancel().catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 80));
    assert.equal(upstreamAborted, true);
  });
});

test("23. POST /api/analyze verifies grounding supportedFacts verbatim quotes and preserves interpretations and informationGaps", async () => {
  const source =
    "Distributed solar microgrids cut long-distance transmission losses by up to 34% across rural regions. Pilot deployments recovered upfront installation costs within 4.5 years.";

  const groundingClient = (): GroqClientLike => ({
    async createChatStream() {
      async function* gen() {
        yield "Summary";
      }
      return gen();
    },
    async createJsonCompletion() {
      return JSON.stringify({
        topics: ["Solar Microgrids", "Grid Resilience"],
        insights: [
          {
            id: 1,
            category: "Key Finding",
            summary: "Microgrids significantly reduce transmission losses in rural regions.",
            exactQuote: "cut long-distance transmission losses by up to 34% across rural regions",
          },
        ],
        actions: {
          tasks: ["Evaluate rural deployment sites"],
          decisions: [],
          recommendations: ["Prioritize regions with high transmission loss"],
        },
        study: {
          notes: {
            leftTitle: "Key Data",
            leftItems: [{ term: "Loss reduction", detail: "Up to 34%" }],
            rightTitle: "Economics",
            rightItems: [{ term: "Payback", detail: "4.5 years" }],
          },
          flashcards: [{ q: "What is the payback period?", a: "4.5 years." }],
          quiz: Array.from({ length: 10 }, (_, idx) => ({
            q: `Verified microgrid comprehension question ${idx + 1} about factor ${idx + 1}?`,
            options: [`Answer ${idx}A`, `Answer ${idx}B`, `Answer ${idx}C`, `Answer ${idx}D`],
            correct: idx % 4,
            explanation: `Supported by source fact ${idx + 1}.`,
          })),
        },
        grounding: {
          supportedFacts: [
            {
              statement: "Pilot deployments recovered installation costs within 4.5 years.",
              exactQuote: "Pilot deployments recovered upfront installation costs within 4.5 years.",
            },
            {
              statement: "Fabricated claim not supported by verbatim quote.",
              exactQuote: "This exact sentence does not appear anywhere in the source text.",
            },
          ],
          interpretations: [
            "Faster cost recovery improves financial viability for rural utilities.",
          ],
          informationGaps: [
            "The source does not state total capital cost per installation or battery warranty duration.",
          ],
        },
      });
    },
  });

  await withServer(groundingClient, undefined, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: source, perspective: "professional" }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.grounding.supportedFacts.length, 2);
    assert.equal(data.grounding.supportedFacts[0].hasEvidence, true);
    assert.equal(
      data.grounding.supportedFacts[0].exactQuote,
      "Pilot deployments recovered upfront installation costs within 4.5 years."
    );
    // Fabricated quote MUST be stripped and marked hasEvidence: false
    assert.equal(data.grounding.supportedFacts[1].hasEvidence, false);
    assert.equal(data.grounding.supportedFacts[1].exactQuote, "");
    assert.deepEqual(data.grounding.interpretations, [
      "Faster cost recovery improves financial viability for rural utilities.",
    ]);
    assert.deepEqual(data.grounding.informationGaps, [
      "The source does not state total capital cost per installation or battery warranty duration.",
    ]);
  });
});

test("24. Source-Grounded Understanding Report separates facts, interpretations, recommendations, and source gaps and exports clean Markdown/JSON", () => {
  const sourceText =
    "Distributed solar microgrids cut transmission losses by up to 34% and recover costs within 4.5 years.";
  const analysis: DocumentAnalysis = {
    sourceText,
    topics: ["Solar Microgrids", "Transmission Efficiency"],
    insights: [
      {
        id: 1,
        category: "Key Finding",
        summary: "Microgrids lower transmission losses by up to 34%.",
        exactQuote: "cut transmission losses by up to 34%",
        hasEvidence: true,
      },
      {
        id: 2,
        category: "Conclusion",
        summary: "Community-scale projects may simplify local permitting over time.",
        exactQuote: "",
        hasEvidence: false,
      },
    ],
    actions: {
      tasks: ["Benchmark baseline feeder losses"],
      decisions: ["Adopt modular battery sizing"],
      recommendations: ["Pilot microgrids on long rural distribution lines"],
    },
    study: {
      notes: {
        leftTitle: "Key Data",
        leftItems: [{ term: "34%", detail: "Transmission loss reduction" }],
        rightTitle: "Implications",
        rightItems: [{ term: "4.5 years", detail: "Payback period" }],
      },
      flashcards: [{ q: "How much are losses cut?", a: "Up to 34%." }],
      quiz: [
        {
          q: "What payback window is reported?",
          options: ["1 year", "2.5 years", "4.5 years", "9 years"],
          correct: 2,
          explanation: "Costs are recovered within 4.5 years.",
        },
      ],
    },
    grounding: {
      supportedFacts: [
        {
          statement: "Installation costs are recovered within 4.5 years.",
          exactQuote: "recover costs within 4.5 years",
          hasEvidence: true,
        },
        {
          statement: "Unquoted secondary claim.",
          exactQuote: "",
          hasEvidence: false,
        },
      ],
      interpretations: ["Shorter payback timelines reduce municipal financing risk."],
      informationGaps: ["Maintenance labor costs and geographic climate conditions are not provided."],
    },
  };

  const report = buildUnderstandingReport({
    sourceText,
    summaryParagraphs: ["Distributed solar microgrids cut losses by 34% with a 4.5-year payback."],
    summaryMeta: "Professional · Short · 35% shorter",
    perspective: "professional",
    summaryLength: "short",
    wordsCount: 16,
    readingMinutes: 1,
    analysis,
    generatedAt: "2026-11-27T22:45:00.000Z",
  });

  // Only server-verified verbatim claims appear in supportedFacts
  assert.equal(report.supportedFacts.length, 2);
  assert.ok(report.supportedFacts.every((f) => f.hasEvidence && f.exactQuote.length > 0));

  // Unverified claims/insights are transparently surfaced under interpretations rather than facts
  assert.equal(report.interpretations.length, 3);
  assert.ok(report.interpretations.includes("Shorter payback timelines reduce municipal financing risk."));
  assert.ok(report.interpretations.includes("Unquoted secondary claim."));
  assert.ok(
    report.interpretations.includes("Community-scale projects may simplify local permitting over time.")
  );

  // Source gaps preserved accurately
  assert.deepEqual(report.informationGaps, [
    "Maintenance labor costs and geographic climate conditions are not provided.",
  ]);

  // Markdown & JSON exports contain all 4 required epistemological sections
  const markdown = formatUnderstandingReportMarkdown(report);
  assert.ok(markdown.includes("# Source-Grounded Understanding Report"));
  assert.ok(markdown.includes("## 1. Facts Directly Supported by the Document"));
  assert.ok(markdown.includes("## 2. AI-Generated Interpretations"));
  assert.ok(markdown.includes("## 3. Action Items, Decisions & Recommendations"));
  assert.ok(markdown.includes("## 4. Information Not Established by the Source"));
  assert.ok(markdown.includes('Verified Source Quote:* "recover costs within 4.5 years"'));

  const parsedJson = JSON.parse(formatUnderstandingReportJson(report));
  assert.equal(parsedJson.supportedFacts.length, 2);
  assert.equal(parsedJson.studyOverview.quizCount, 1);

  assert.equal(
    buildReportFilename("Distributed Solar Microgrids: 2026 Study!", "md"),
    "briefly-understanding-report-distributed-solar-microgrids-2026-study.md"
  );
});


