import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import {
  buildGroqModelOptions,
  createApiApp,
  DEFAULT_GROQ_MODEL,
  getGroqClient,
  getGroqModel,
  GroqProviderError,
  MAX_INPUT_LENGTH,
  verifyAndNormalizeAnalysis,
  type GroqChatMessage,
  type GroqClientLike,
} from "../server.ts";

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
          { q: "Bad quiz", options: ["A", "B"], correct: 5, explanation: "Out of bounds" },
          { q: "Good quiz", options: ["A", "B"], correct: 0, explanation: "Valid" },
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
