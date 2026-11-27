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
  computeQuizSummary,
  isValidQuizItem,
  recordQuizAnswer,
} from "../src/utils/quiz.ts";
import { getPageFromPath, getPathForPage } from "../src/utils/navigation.ts";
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

test("13. Navigation maps all four pages cleanly and falls back safely for unknown paths", () => {
  assert.equal(getPageFromPath("/"), "summarizer");
  assert.equal(getPageFromPath("/summarizer"), "summarizer");
  assert.equal(getPageFromPath("/analysis"), "analysis");
  assert.equal(getPageFromPath("/analysis/"), "analysis");
  assert.equal(getPageFromPath("/study"), "study");
  assert.equal(getPageFromPath("/STUDY/"), "study");
  assert.equal(getPageFromPath("/history"), "history");
  assert.equal(getPageFromPath("/unknown/route"), "summarizer");

  assert.equal(getPathForPage("summarizer"), "/");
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

