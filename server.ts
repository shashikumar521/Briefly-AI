import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

export const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
export const GROQ_TIMEOUT_MS = 45_000;

export const MAX_INPUT_LENGTH = 50_000;
export const DEFAULT_QUIZ_QUESTION_COUNT = 10;
export const REQUIRED_QUIZ_OPTIONS = 4;
const VALID_LENGTHS = new Set<SummaryLength>(["short", "medium", "detailed"]);
const VALID_PERSPECTIVES = new Set<Perspective>(["student", "researcher", "professional"]);

export type SummaryLength = "short" | "medium" | "detailed";
export type Perspective = "student" | "researcher" | "professional";

export interface GroqChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GroqClientLike {
  createChatStream: (params: {
    model: string;
    messages: GroqChatMessage[];
    signal?: AbortSignal;
  }) => Promise<AsyncIterable<string>>;
  createJsonCompletion: (params: {
    model: string;
    messages: GroqChatMessage[];
    signal?: AbortSignal;
  }) => Promise<string>;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export interface InsightRecord {
  id: number;
  category: string;
  summary: string;
  exactQuote: string;
  hasEvidence: boolean;
}

export interface AnalysisRecord {
  topics: string[];
  insights: InsightRecord[];
  actions: {
    tasks: string[];
    decisions: string[];
    recommendations: string[];
  };
  study: {
    notes: {
      leftTitle: string;
      leftItems: Array<{ term: string; detail: string }>;
      rightTitle: string;
      rightItems: Array<{ term: string; detail: string }>;
    };
    flashcards: Array<{ q: string; a: string }>;
    quiz: QuizRecord[];
  };
}

export interface QuizRecord {
  q: string;
  options: string[];
  correct: number;
  explanation: string;
}

export class GroqProviderError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "GroqProviderError";
    this.status = status;
    this.code = code;
  }
}

export function getGroqModel(): string {
  const configured = process.env.GROQ_MODEL?.trim();
  return configured || DEFAULT_GROQ_MODEL;
}

export function buildGroqModelOptions(model: string): Record<string, unknown> {
  if (model.startsWith("openai/gpt-oss")) {
    return {
      reasoning_effort: "low",
      include_reasoning: false,
    };
  }
  return {};
}

function mapGroqHttpStatusToError(status: number): GroqProviderError {
  if (status === 429) {
    return new GroqProviderError(
      429,
      "RATE_LIMIT",
      "Groq free-tier rate limit reached. Please wait a few seconds before summarizing again."
    );
  }
  if (status === 401 || status === 403) {
    return new GroqProviderError(
      401,
      "AUTH_ERROR",
      "Groq API key is missing or invalid. Please check GROQ_API_KEY in your environment secrets."
    );
  }
  if (status === 400 || status === 404 || status === 422) {
    return new GroqProviderError(
      502,
      "API_ERROR",
      "The AI request could not be processed. Please verify your input and configured GROQ_MODEL."
    );
  }
  return new GroqProviderError(
    502,
    "API_ERROR",
    "The AI service returned an unexpected error. Please verify your input and try again."
  );
}

function createRequestSignal(externalSignal?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new GroqProviderError(504, "TIMEOUT", "The AI request timed out. Please try again."));
  }, GROQ_TIMEOUT_MS);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    },
  };
}

export function getGroqClient(): GroqClientLike {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new GroqProviderError(
      401,
      "AUTH_ERROR",
      "Groq API key is missing. Please configure GROQ_API_KEY in your server environment."
    );
  }

  return {
    async createChatStream({ model, messages, signal }) {
      const { signal: combinedSignal, cleanup } = createRequestSignal(signal);

      let response: globalThis.Response;
      try {
        response = await fetch(GROQ_API_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages,
            stream: true,
            temperature: 0.3,
            ...buildGroqModelOptions(model),
          }),
          signal: combinedSignal,
        });
      } catch (err) {
        cleanup();
        if (combinedSignal.reason instanceof GroqProviderError) {
          throw combinedSignal.reason;
        }
        throw err;
      }

      if (!response.ok || !response.body) {
        cleanup();
        throw mapGroqHttpStatusToError(response.status);
      }

      const bodyStream = response.body;

      async function* streamChunks(): AsyncIterable<string> {
        const reader = bodyStream.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              const tail = decoder.decode();
              if (tail) buffer += tail;
              break;
            }

            buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
            const blocks = buffer.split("\n\n");
            buffer = blocks.pop() ?? "";

            for (const block of blocks) {
              for (const rawLine of block.split("\n")) {
                const line = rawLine.trim();
                if (!line.startsWith("data:")) continue;
                const payloadText = line.slice(5).trim();
                if (!payloadText || payloadText === "[DONE]") {
                  if (payloadText === "[DONE]") return;
                  continue;
                }

                let parsed: {
                  error?: { message?: string; code?: string };
                  choices?: Array<{ delta?: { content?: string | null } }>;
                };
                try {
                  parsed = JSON.parse(payloadText);
                } catch {
                  continue;
                }

                if (parsed.error) {
                  throw new GroqProviderError(
                    502,
                    "API_ERROR",
                    "The AI stream returned an upstream error. Please try again."
                  );
                }

                const deltaContent = parsed.choices?.[0]?.delta?.content;
                if (typeof deltaContent === "string" && deltaContent.length > 0) {
                  yield deltaContent;
                }
              }
            }
          }

          if (buffer.trim()) {
            for (const rawLine of buffer.split("\n")) {
              const line = rawLine.trim();
              if (!line.startsWith("data:")) continue;
              const payloadText = line.slice(5).trim();
              if (!payloadText || payloadText === "[DONE]") continue;
              try {
                const parsed = JSON.parse(payloadText) as {
                  choices?: Array<{ delta?: { content?: string | null } }>;
                };
                const deltaContent = parsed.choices?.[0]?.delta?.content;
                if (typeof deltaContent === "string" && deltaContent.length > 0) {
                  yield deltaContent;
                }
              } catch {
                // Ignore incomplete trailing SSE fragment
              }
            }
          }
        } finally {
          cleanup();
          reader.releaseLock();
        }
      }

      return streamChunks();
    },

    async createJsonCompletion({ model, messages, signal }) {
      const { signal: combinedSignal, cleanup } = createRequestSignal(signal);
      try {
        const response = await fetch(GROQ_API_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: 0.2,
            response_format: { type: "json_object" },
            ...buildGroqModelOptions(model),
          }),
          signal: combinedSignal,
        });

        if (!response.ok) {
          throw mapGroqHttpStatusToError(response.status);
        }

        const payload = (await response.json()) as {
          choices?: Array<{ message?: { content?: string | null } }>;
        };
        const content = payload.choices?.[0]?.message?.content;
        if (typeof content !== "string" || !content.trim()) {
          throw new GroqProviderError(
            502,
            "API_ERROR",
            "The AI service returned an empty analysis response. Please try again."
          );
        }

        return content
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/i, "")
          .trim();
      } catch (err) {
        if (combinedSignal.reason instanceof GroqProviderError) {
          throw combinedSignal.reason;
        }
        throw err;
      } finally {
        cleanup();
      }
    },
  };
}

export function sanitizeInputText(raw: string): string {
  // Remove ASCII control characters except tab (\t), newline (\n), and carriage return (\r)
  return raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
}

export function parseApiError(err: unknown): { status: number; code: string; message: string } {
  if (err instanceof GroqProviderError) {
    return {
      status: err.status,
      code: err.code,
      message: err.message,
    };
  }

  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes("429") ||
    lower.includes("rate_limit") ||
    lower.includes("rate limit") ||
    lower.includes("quota") ||
    lower.includes("too many requests")
  ) {
    return {
      status: 429,
      code: "RATE_LIMIT",
      message:
        "Groq free-tier rate limit reached. Please wait a few seconds before summarizing again.",
    };
  }

  if (
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("invalid_api_key") ||
    lower.includes("api key") ||
    lower.includes("not configured")
  ) {
    return {
      status: 401,
      code: "AUTH_ERROR",
      message:
        "Groq API key is missing or invalid. Please check GROQ_API_KEY in your environment secrets.",
    };
  }

  if (lower.includes("timeout") || lower.includes("timed out")) {
    return {
      status: 504,
      code: "TIMEOUT",
      message: "The AI service took too long to respond. Please try again.",
    };
  }

  return {
    status: 500,
    code: "API_ERROR",
    message:
      "The AI service returned an unexpected error. Please verify your input and try again.",
  };
}

export function validateSummarizePayload(body: unknown):
  | {
      ok: true;
      text: string;
      length: SummaryLength;
      perspective: Perspective;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
    } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid request payload. Expected a JSON object.",
    };
  }

  const record = body as Record<string, unknown>;
  if (typeof record.text !== "string") {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Please paste or enter some text before summarizing.",
    };
  }

  const sanitized = sanitizeInputText(record.text).trim();
  if (!sanitized) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Please paste or enter some text before summarizing.",
    };
  }

  if (sanitized.length > MAX_INPUT_LENGTH) {
    return {
      ok: false,
      status: 413,
      code: "INPUT_TOO_LONG",
      message: `Input exceeds maximum permitted length of ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
    };
  }

  const rawLength = record.length === undefined ? "medium" : record.length;
  if (typeof rawLength !== "string" || !VALID_LENGTHS.has(rawLength as SummaryLength)) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid summary length. Choose short, medium, or detailed.",
    };
  }

  const rawPerspective = record.perspective === undefined ? "professional" : record.perspective;
  if (
    typeof rawPerspective !== "string" ||
    !VALID_PERSPECTIVES.has(rawPerspective as Perspective)
  ) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid perspective. Choose student, researcher, or professional.",
    };
  }

  return {
    ok: true,
    text: sanitized,
    length: rawLength as SummaryLength,
    perspective: rawPerspective as Perspective,
  };
}

export function validateAnalyzePayload(body: unknown):
  | {
      ok: true;
      text: string;
      perspective: Perspective;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
    } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid request payload. Expected a JSON object.",
    };
  }

  const record = body as Record<string, unknown>;
  if (typeof record.text !== "string") {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Source text is required for analysis.",
    };
  }

  const sanitized = sanitizeInputText(record.text).trim();
  if (!sanitized) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Source text is required for analysis.",
    };
  }

  if (sanitized.length > MAX_INPUT_LENGTH) {
    return {
      ok: false,
      status: 413,
      code: "INPUT_TOO_LONG",
      message: `Input exceeds maximum permitted length of ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
    };
  }

  const rawPerspective = record.perspective === undefined ? "professional" : record.perspective;
  if (
    typeof rawPerspective !== "string" ||
    !VALID_PERSPECTIVES.has(rawPerspective as Perspective)
  ) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid perspective. Choose student, researcher, or professional.",
    };
  }

  return {
    ok: true,
    text: sanitized,
    perspective: rawPerspective as Perspective,
  };
}

function findMatchingQuoteInSource(sourceText: string, candidateQuote: string): string {
  const trimmedQuote = candidateQuote.trim();
  if (!trimmedQuote || !sourceText) return "";

  const exactIdx = sourceText.indexOf(trimmedQuote);
  if (exactIdx !== -1) {
    return sourceText.slice(exactIdx, exactIdx + trimmedQuote.length);
  }

  const lowerIdx = sourceText.toLowerCase().indexOf(trimmedQuote.toLowerCase());
  if (lowerIdx !== -1) {
    return sourceText.slice(lowerIdx, lowerIdx + trimmedQuote.length);
  }

  const stripped = trimmedQuote.replace(/^[•\-\s"']+|["'\s]+$/g, "").trim();
  if (stripped.length >= 12) {
    const strippedIdx = sourceText.toLowerCase().indexOf(stripped.toLowerCase());
    if (strippedIdx !== -1) {
      return sourceText.slice(strippedIdx, strippedIdx + stripped.length);
    }
  }

  const normalizeWithMap = (input: string) => {
    let norm = "";
    const map: number[] = [];
    let lastWasSpace = false;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (/\s/.test(ch)) {
        if (!lastWasSpace && norm.length > 0) {
          norm += " ";
          map.push(i);
          lastWasSpace = true;
        }
      } else {
        norm += ch.toLowerCase();
        map.push(i);
        lastWasSpace = false;
      }
    }
    return { norm: norm.trimEnd(), map };
  };

  const normSource = normalizeWithMap(sourceText);
  const normQuote = stripped.replace(/\s+/g, " ").trim().toLowerCase();
  if (normQuote.length >= 12) {
    const normIdx = normSource.norm.indexOf(normQuote);
    if (normIdx !== -1) {
      const startOrig = normSource.map[normIdx];
      const endOrig = normSource.map[normIdx + normQuote.length - 1];
      if (startOrig !== undefined && endOrig !== undefined) {
        return sourceText.slice(startOrig, endOrig + 1);
      }
    }
  }

  return "";
}

export function verifyAndNormalizeAnalysis(raw: unknown, sourceText: string): AnalysisRecord {
  const data = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const topics = Array.isArray(data.topics)
    ? data.topics
        .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
        .map((t) => t.trim())
        .slice(0, 3)
    : [];

  const rawInsights = Array.isArray(data.insights) ? data.insights : [];
  const insights: InsightRecord[] = rawInsights
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const candidateQuote = typeof item.exactQuote === "string" ? item.exactQuote : "";
      const verifiedQuote = findMatchingQuoteInSource(sourceText, candidateQuote);
      return {
        id: typeof item.id === "number" && Number.isFinite(item.id) ? item.id : idx + 1,
        category:
          typeof item.category === "string" && item.category.trim()
            ? item.category.trim()
            : "Key Finding",
        summary: typeof item.summary === "string" ? item.summary.trim() : "",
        exactQuote: verifiedQuote,
        hasEvidence: verifiedQuote.length > 0,
      };
    })
    .filter((item) => item.summary.length > 0)
    .slice(0, 4);

  const rawActions = (
    data.actions && typeof data.actions === "object" ? data.actions : {}
  ) as Record<string, unknown>;
  const cleanList = (val: unknown) =>
    Array.isArray(val)
      ? val
          .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
          .map((v) => v.trim())
      : [];

  const rawStudy = (data.study && typeof data.study === "object" ? data.study : {}) as Record<
    string,
    unknown
  >;
  const rawNotes = (
    rawStudy.notes && typeof rawStudy.notes === "object" ? rawStudy.notes : {}
  ) as Record<string, unknown>;

  const cleanNoteItems = (val: unknown) =>
    Array.isArray(val)
      ? val
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
          .map((item) => ({
            term: typeof item.term === "string" ? item.term.trim() : "",
            detail: typeof item.detail === "string" ? item.detail.trim() : "",
          }))
          .filter((item) => item.term.length > 0 && item.detail.length > 0)
      : [];

  const flashcards = Array.isArray(rawStudy.flashcards)
    ? rawStudy.flashcards
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item) => ({
          q: typeof item.q === "string" ? item.q.trim() : "",
          a: typeof item.a === "string" ? item.a.trim() : "",
        }))
        .filter((item) => item.q.length > 0 && item.a.length > 0)
    : [];

  const quiz = normalizeAndValidateQuizItems(rawStudy.quiz, DEFAULT_QUIZ_QUESTION_COUNT);

  return {
    topics,
    insights,
    actions: {
      tasks: cleanList(rawActions.tasks),
      decisions: cleanList(rawActions.decisions),
      recommendations: cleanList(rawActions.recommendations),
    },
    study: {
      notes: {
        leftTitle:
          typeof rawNotes.leftTitle === "string" && rawNotes.leftTitle.trim()
            ? rawNotes.leftTitle.trim()
            : "Core Concepts",
        leftItems: cleanNoteItems(rawNotes.leftItems),
        rightTitle:
          typeof rawNotes.rightTitle === "string" && rawNotes.rightTitle.trim()
            ? rawNotes.rightTitle.trim()
            : "Key Evidence",
        rightItems: cleanNoteItems(rawNotes.rightItems),
      },
      flashcards,
      quiz,
    },
  };
}

const QUIZ_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "this",
  "with",
  "from",
  "what",
  "which",
  "when",
  "where",
  "who",
  "why",
  "how",
  "does",
  "did",
  "are",
  "was",
  "were",
  "been",
  "being",
  "have",
  "has",
  "had",
  "into",
  "about",
  "according",
  "source",
  "text",
  "passage",
  "article",
  "document",
  "based",
]);

function normalizeQuestionText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractQuestionTokens(value: string): Set<string> {
  const tokens = normalizeQuestionText(value)
    .split(" ")
    .filter((token) => (token.length > 2 || /\d/.test(token)) && !QUIZ_STOPWORDS.has(token));
  return new Set(tokens);
}

function isNearDuplicateQuestion(candidate: string, existingQuestions: string[]): boolean {
  const normCandidate = normalizeQuestionText(candidate);
  if (!normCandidate) return true;
  const candidateTokens = extractQuestionTokens(candidate);

  for (const existing of existingQuestions) {
    const normExisting = normalizeQuestionText(existing);
    if (normCandidate === normExisting) return true;

    const shorterLen = Math.min(normCandidate.length, normExisting.length);
    if (
      shorterLen >= 20 &&
      (normCandidate.includes(normExisting) || normExisting.includes(normCandidate))
    ) {
      return true;
    }

    const existingTokens = extractQuestionTokens(existing);
    if (candidateTokens.size >= 3 && existingTokens.size >= 3) {
      let intersection = 0;
      for (const token of candidateTokens) {
        if (existingTokens.has(token)) intersection += 1;
      }
      const union = candidateTokens.size + existingTokens.size - intersection;
      if (union > 0 && intersection / union >= 0.8) {
        return true;
      }
    }
  }

  return false;
}

export function normalizeAndValidateQuizItems(
  rawQuiz: unknown,
  maxQuestions: number = DEFAULT_QUIZ_QUESTION_COUNT
): QuizRecord[] {
  if (!Array.isArray(rawQuiz)) return [];

  const accepted: QuizRecord[] = [];
  const acceptedQuestions: string[] = [];

  for (const item of rawQuiz) {
    if (accepted.length >= maxQuestions) break;
    if (!item || typeof item !== "object") continue;

    const record = item as Record<string, unknown>;
    const q = typeof record.q === "string" ? record.q.trim() : "";
    const explanation = typeof record.explanation === "string" ? record.explanation.trim() : "";
    const rawOptions = Array.isArray(record.options) ? record.options : [];
    const options = rawOptions
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim());

    if (!q || !explanation) continue;
    if (options.length !== REQUIRED_QUIZ_OPTIONS) continue;

    // Ensure all 4 options are distinct (case-insensitive) so there is a single unambiguous answer
    const uniqueOptionKeys = new Set(options.map((opt) => opt.toLowerCase()));
    if (uniqueOptionKeys.size !== REQUIRED_QUIZ_OPTIONS) continue;

    const correct =
      typeof record.correct === "number" && Number.isInteger(record.correct) ? record.correct : -1;
    if (correct < 0 || correct >= REQUIRED_QUIZ_OPTIONS) continue;

    if (isNearDuplicateQuestion(q, acceptedQuestions)) continue;

    accepted.push({ q, options, correct, explanation });
    acceptedQuestions.push(q);
  }

  return accepted;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const existing = (hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (existing.length >= options.maxRequests) {
      const oldest = existing[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        code: "RATE_LIMIT",
        message: "Rate limit exceeded. Please wait a few seconds before summarizing again.",
        retryAfterSeconds,
      });
      return;
    }

    existing.push(now);
    hits.set(key, existing);

    if (hits.size > 5000) {
      for (const [k, timestamps] of hits) {
        const fresh = timestamps.filter((ts) => ts > cutoff);
        if (fresh.length === 0) hits.delete(k);
        else hits.set(k, fresh);
      }
    }

    next();
  };
}

export function buildSummarySystemInstruction(
  length: SummaryLength,
  perspective: Perspective
): string {
  const lengthGuide: Record<SummaryLength, string> = {
    short:
      "Write a crisp 1-paragraph executive summary (2-3 sentences, roughly 20-30% of original length) capturing only the core thesis and single strongest proof point.",
    medium:
      "Write a balanced 2-paragraph summary (roughly 35-45% of original length) covering the core insight in paragraph 1 and key supporting evidence, metrics, and implications in paragraph 2.",
    detailed:
      "Write a comprehensive structured summary: start with a 1-paragraph overview, then a short lead-in sentence, followed by 3 clear bullet points prefixed with '• ' covering Architecture/Method, Key Findings/Economics, and Implications/Outlook.",
  };

  const perspectiveGuide: Record<Perspective, string> = {
    student:
      "Tailor tone for a student learning the material: prioritize clear definitions, cause-and-effect clarity, and memorable takeaways.",
    researcher:
      "Tailor tone for a researcher: foreground empirical methods, quantitative data points, sample sizes, and systemic limitations or standards.",
    professional:
      "Tailor tone for a busy professional: foreground strategic impact, ROI, operational feasibility, and decision-ready takeaways.",
  };

  return [
    "You are Briefly AI, a precision document summarization assistant.",
    lengthGuide[length],
    perspectiveGuide[perspective],
    "Stay strictly faithful to the provided source text. Do not invent facts or external citations. Return plain readable text only (no markdown headings or bold asterisks).",
  ].join(" ");
}

const ANALYZE_SYSTEM_INSTRUCTION = `You are Briefly AI's document intelligence engine.
Extract structured intelligence strictly grounded in the provided source text and return a single valid JSON object matching this exact schema:
{
  "topics": ["string (1-3 concise topic labels, 1-3 words each)"],
  "insights": [
    {
      "id": 1,
      "category": "Key Finding | Important Fact | Recommendation | Conclusion",
      "summary": "concise insight grounded in the text",
      "exactQuote": "exact verbatim sentence or clause copied character-for-character from the source text, or empty string if none exists"
    }
  ],
  "actions": {
    "tasks": ["actionable tasks stated or directly implied in the text; return [] if none exist"],
    "decisions": ["key decisions in the text; return [] if none exist"],
    "recommendations": ["recommendations in the text; return [] if none exist"]
  },
  "study": {
    "notes": {
      "leftTitle": "short section title (e.g. Core Concepts)",
      "leftItems": [{ "term": "short term", "detail": "concise explanation from text" }],
      "rightTitle": "short section title (e.g. Key Evidence)",
      "rightItems": [{ "term": "short term", "detail": "concise explanation from text" }]
    },
    "flashcards": [{ "q": "question grounded in text", "a": "concise accurate answer from text" }],
    "quiz": [
      {
        "q": "multiple-choice question grounded in the source text",
        "options": ["distinct option 0", "distinct option 1", "distinct option 2", "distinct option 3"],
        "correct": 0,
        "explanation": "brief explanation citing the source text"
      }
    ]
  }
}
Rules:
- Never fabricate facts, statistics, or quotes.
- Every "exactQuote" must be copied character-for-character from the source text (or "" if no verbatim match exists).
- Generate ${DEFAULT_QUIZ_QUESTION_COUNT} distinct multiple-choice questions in "quiz" covering different important concepts, facts, mechanisms, metrics, or implications from the source text (never repeat or paraphrase the same question).
- Every quiz item MUST have: a clear "q", exactly 4 distinct non-empty strings in "options", a 0-based integer "correct" index (0, 1, 2, or 3) pointing to the single factually accurate option (vary correct indices across questions), and a concise source-grounded "explanation".
- Every quiz question and answer must be strictly supported by the provided source text.
- Return valid JSON only with no markdown code fences or commentary.`;

const QUIZ_TOPUP_SYSTEM_INSTRUCTION = `You are Briefly AI's quiz generation engine.
Generate additional source-grounded multiple-choice questions and return a single valid JSON object matching this exact schema:
{
  "quiz": [
    {
      "q": "clear question grounded strictly in the source text",
      "options": ["distinct option 0", "distinct option 1", "distinct option 2", "distinct option 3"],
      "correct": 0,
      "explanation": "brief explanation citing the source text"
    }
  ]
}
Rules:
- Every question must test a DIFFERENT important concept, fact, metric, cause, or implication from the source text than the existing questions listed by the user.
- Never duplicate or closely paraphrase any existing question.
- Every item MUST have exactly 4 distinct non-empty strings in "options", exactly one factually accurate option indicated by integer "correct" (0, 1, 2, or 3), and a concise "explanation".
- Vary the "correct" index across 0, 1, 2, and 3.
- Stay strictly faithful to the provided source text; never invent facts.
- Return valid JSON only with no markdown code fences or commentary.`;

export interface CreateAppOptions {
  aiClientFactory?: () => GroqClientLike;
  rateLimit?: RateLimiterOptions;
}

export function createApiApp(options: CreateAppOptions = {}) {
  const app = express();
  app.set("trust proxy", 1);
  const resolveAiClient = options.aiClientFactory ?? getGroqClient;
  const rateLimiter = createRateLimiter(
    options.rateLimit ?? { windowMs: 60_000, maxRequests: 30 }
  );

  app.use("/api", (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });

  app.use(express.json({ limit: "512kb" }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === "object" && "type" in err) {
      const errType = (err as { type?: string }).type;
      if (errType === "entity.parse.failed") {
        res.status(400).json({
          code: "VALIDATION_ERROR",
          message: "Malformed JSON request body.",
        });
        return;
      }
      if (errType === "entity.too.large") {
        res.status(413).json({
          code: "INPUT_TOO_LONG",
          message: "Request body exceeds maximum permitted size.",
        });
        return;
      }
    }
    next(err);
  });

  app.post("/api/summarize/stream", rateLimiter, async (req, res) => {
    const validation = validateSummarizePayload(req.body);
    if (!validation.ok) {
      res.status(validation.status).json({
        code: validation.code,
        message: validation.message,
      });
      return;
    }

    const abortController = new AbortController();
    let clientDisconnected = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        abortController.abort();
      }
    });

    let stream: AsyncIterable<string>;
    try {
      const ai = resolveAiClient();
      stream = await ai.createChatStream({
        model: getGroqModel(),
        messages: [
          {
            role: "system",
            content: buildSummarySystemInstruction(validation.length, validation.perspective),
          },
          {
            role: "user",
            content: `Summarize the following text:\n\n${validation.text}`,
          },
        ],
        signal: abortController.signal,
      });
    } catch (err) {
      if (clientDisconnected) return;
      const parsed = parseApiError(err);
      res.status(parsed.status).json({
        code: parsed.code,
        message: parsed.message,
      });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!clientDisconnected && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      let fullText = "";
      for await (const piece of stream) {
        if (clientDisconnected) break;
        if (piece) {
          fullText += piece;
          sendEvent({ type: "chunk", text: piece });
        }
      }

      if (!clientDisconnected) {
        sendEvent({ type: "done", fullText });
        res.end();
      }
    } catch (err) {
      if (!clientDisconnected) {
        const parsed = parseApiError(err);
        sendEvent({
          type: "error",
          status: parsed.status,
          code: parsed.code,
          message: parsed.message,
        });
        if (!res.writableEnded) {
          res.end();
        }
      }
    }
  });

  app.post("/api/analyze", rateLimiter, async (req, res) => {
    const validation = validateAnalyzePayload(req.body);
    if (!validation.ok) {
      res.status(validation.status).json({
        code: validation.code,
        message: validation.message,
      });
      return;
    }

    const abortController = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    try {
      const ai = resolveAiClient();
      const rawJson = await ai.createJsonCompletion({
        model: getGroqModel(),
        messages: [
          {
            role: "system",
            content: ANALYZE_SYSTEM_INSTRUCTION,
          },
          {
            role: "user",
            content: `Analyze the following source text for a ${validation.perspective} reader and extract structured intelligence strictly grounded in the text. Generate ${DEFAULT_QUIZ_QUESTION_COUNT} distinct, non-duplicate multiple-choice quiz questions (each with exactly 4 distinct options, 1 valid correct index 0-3, and a brief explanation) covering different concepts from the text.\n\nSource text:\n${validation.text}`,
          },
        ],
        signal: abortController.signal,
      });

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        throw new GroqProviderError(
          502,
          "API_ERROR",
          "The AI service returned an unreadable structured response. Please try again."
        );
      }

      const verified = verifyAndNormalizeAnalysis(parsed, validation.text);

      // If the primary pass returned fewer than DEFAULT_QUIZ_QUESTION_COUNT valid distinct questions
      // for a substantive source text, perform at most one graceful top-up pass to complete the quiz.
      const missingQuizCount = DEFAULT_QUIZ_QUESTION_COUNT - verified.study.quiz.length;
      if (missingQuizCount > 0 && validation.text.length >= 120 && !abortController.signal.aborted) {
        try {
          const existingList = verified.study.quiz
            .map((item, idx) => `${idx + 1}. ${item.q}`)
            .join("\n");
          const topUpRaw = await ai.createJsonCompletion({
            model: getGroqModel(),
            messages: [
              {
                role: "system",
                content: QUIZ_TOPUP_SYSTEM_INSTRUCTION,
              },
              {
                role: "user",
                content: [
                  `Generate ${missingQuizCount} additional distinct multiple-choice quiz questions grounded strictly in the following source text for a ${validation.perspective} reader.`,
                  existingList
                    ? `Do NOT repeat or closely paraphrase any of these existing questions:\n${existingList}`
                    : "",
                  `Source text:\n${validation.text}`,
                ]
                  .filter(Boolean)
                  .join("\n\n"),
              },
            ],
            signal: abortController.signal,
          });

          const topUpParsed = JSON.parse(topUpRaw) as { quiz?: unknown };
          if (topUpParsed && Array.isArray(topUpParsed.quiz)) {
            verified.study.quiz = normalizeAndValidateQuizItems(
              [...verified.study.quiz, ...topUpParsed.quiz],
              DEFAULT_QUIZ_QUESTION_COUNT
            );
          }
        } catch {
          // Gracefully preserve already-validated quiz questions from the primary pass
        }
      }

      res.json(verified);
    } catch (err) {
      if (res.writableEnded) return;
      const parsed = parseApiError(err);
      res.status(parsed.status).json({
        code: parsed.code,
        message: parsed.message,
      });
    }
  });

  return app;
}

const app = createApiApp();
export default app;

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const publicPath = path.resolve(__dirname, "public");
    const distPath = path.resolve(__dirname, "dist");
    const staticPath = fs.existsSync(publicPath) ? publicPath : distPath;
    app.use(express.static(staticPath));
    app.get("*all", (_req, res) => {
      const indexFile = path.join(staticPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Briefly AI server running on http://0.0.0.0:${PORT}`);
  });
}

const isEntryPoint =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  startServer().catch((err) => {
    console.error("Failed to start Briefly AI server:", err);
    process.exit(1);
  });
}
