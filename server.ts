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
export const VALID_QUIZ_COUNTS = [10, 15, 20] as const;
export type QuizQuestionCount = (typeof VALID_QUIZ_COUNTS)[number];
export const DEFAULT_QUIZ_QUESTION_COUNT: QuizQuestionCount = 10;
export const REQUIRED_QUIZ_OPTIONS = 4;
const VALID_QUIZ_COUNT_SET = new Set<number>(VALID_QUIZ_COUNTS);
const MAX_QUIZ_CONTINUATION_ATTEMPTS = 4;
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

export interface GroundedFactRecord {
  statement: string;
  exactQuote: string;
  hasEvidence: boolean;
}

export interface DocumentGroundingRecord {
  supportedFacts: GroundedFactRecord[];
  interpretations: string[];
  informationGaps: string[];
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
    quizMeta?: QuizMetadata;
  };
  grounding: DocumentGroundingRecord;
}

export interface QuizRecord {
  q: string;
  options: string[];
  correct: number;
  explanation: string;
}

export interface QuizMetadata {
  requestedCount: QuizQuestionCount;
  generatedCount: number;
  isComplete: boolean;
  insufficientSource: boolean;
  notice: string | null;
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

function createRequestSignal(
  externalSignal?: AbortSignal,
  timeoutMs: number = GROQ_TIMEOUT_MS
): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(
      new GroqProviderError(504, "TIMEOUT", "The AI request timed out. Please try again.")
    );
  }, timeoutMs);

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
        } catch (err) {
          if (combinedSignal.reason instanceof GroqProviderError) {
            throw combinedSignal.reason;
          }
          throw err;
        } finally {
          cleanup();
          reader.releaseLock();
        }
      }

      return streamChunks();
    },

    async createJsonCompletion({ model, messages, signal }) {
      const maxAttempts = 2; // At most 1 bounded retry for transient 502/503 upstream failures
      let lastError: unknown;

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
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
              max_completion_tokens: 6144,
              response_format: { type: "json_object" },
              ...buildGroqModelOptions(model),
            }),
            signal: combinedSignal,
          });

          if (!response.ok) {
            const mapped = mapGroqHttpStatusToError(response.status);
            const isTransientUpstream = response.status === 502 || response.status === 503;
            if (isTransientUpstream && attempt < maxAttempts && !signal?.aborted) {
              lastError = mapped;
              continue;
            }
            throw mapped;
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
          if (err instanceof GroqProviderError || signal?.aborted) {
            throw err;
          }
          lastError = err;
          if (attempt >= maxAttempts) {
            throw err;
          }
        } finally {
          cleanup();
        }
      }

      throw lastError ?? new GroqProviderError(502, "API_ERROR", "The AI service returned an unexpected error.");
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
      quizCount: QuizQuestionCount;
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

  const rawQuizCount =
    record.quizCount === undefined ? DEFAULT_QUIZ_QUESTION_COUNT : record.quizCount;
  if (
    typeof rawQuizCount !== "number" ||
    !Number.isInteger(rawQuizCount) ||
    !VALID_QUIZ_COUNT_SET.has(rawQuizCount)
  ) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid quiz question count. Choose 10, 15, or 20 questions.",
    };
  }

  return {
    ok: true,
    text: sanitized,
    perspective: rawPerspective as Perspective,
    quizCount: rawQuizCount as QuizQuestionCount,
  };
}

export function validateQuizPayload(body: unknown):
  | {
      ok: true;
      text: string;
      perspective: Perspective;
      count: QuizQuestionCount;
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
  const countCandidate =
    record.count !== undefined
      ? record.count
      : record.quizCount !== undefined
        ? record.quizCount
        : DEFAULT_QUIZ_QUESTION_COUNT;

  const baseValidation = validateAnalyzePayload({
    text: record.text,
    perspective: record.perspective,
    quizCount: countCandidate,
  });

  if (!baseValidation.ok) {
    return baseValidation;
  }

  return {
    ok: true,
    text: baseValidation.text,
    perspective: baseValidation.perspective,
    count: baseValidation.quizCount,
  };
}

function findMatchingQuoteInSource(sourceText: string, candidateQuote: string): string {
  const trimmedQuote = candidateQuote.trim();
  if (!trimmedQuote || !sourceText) return "";

  const minLength = Math.min(10, sourceText.trim().length);
  if (trimmedQuote.length < minLength) return "";

  const exactIdx = sourceText.indexOf(trimmedQuote);
  if (exactIdx !== -1) {
    return sourceText.slice(exactIdx, exactIdx + trimmedQuote.length);
  }

  const lowerIdx = sourceText.toLowerCase().indexOf(trimmedQuote.toLowerCase());
  if (lowerIdx !== -1) {
    return sourceText.slice(lowerIdx, lowerIdx + trimmedQuote.length);
  }

  const stripped = trimmedQuote.replace(/^[•\-\s"'\u201C\u201D]+|["'\u201C\u201D\s]+$/g, "").trim();
  if (stripped.length >= Math.max(12, minLength)) {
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

const ANALYSIS_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "this",
  "with",
  "from",
  "into",
  "over",
  "under",
  "above",
  "below",
  "within",
  "through",
  "while",
  "where",
  "when",
  "which",
  "what",
  "more",
  "less",
  "most",
  "also",
  "such",
  "than",
  "then",
  "should",
  "must",
  "could",
  "would",
  "will",
  "shall",
  "have",
  "has",
  "had",
  "been",
  "being",
  "were",
  "was",
  "are",
  "not",
  "only",
  "very",
  "just",
  "can",
  "may",
  "might",
  "about",
  "across",
  "after",
  "before",
  "between",
  "against",
  "based",
  "using",
  "use",
  "used",
  "ensure",
  "consider",
  "review",
  "evaluate",
  "audit",
  "model",
  "target",
  "adopt",
  "deploy",
  "implement",
  "prioritize",
  "create",
  "develop",
  "establish",
  "update",
  "verify",
  "check",
  "monitor",
  "assess",
  "analyze",
  "plan",
  "prepare",
  "align",
  "seeking",
  "inferred",
  "explicit",
  "direct",
  "source",
  "stated",
  "recommendation",
  "action",
  "decision",
  "task",
  "item",
  "document",
  "text",
  "approach",
  "strategy",
  "process",
  "data",
  "results",
  "findings",
  "report",
]);

const TOKEN_ALIAS_MAP: Record<string, string[]> = {
  pv: ["photovoltaic", "solar"],
  photovoltaic: ["pv", "solar"],
  storm: ["weather", "severe"],
  outages: ["outage", "downtime"],
  payback: ["offset", "recovery", "years"],
  recovery: ["offset", "payback"],
  permits: ["permitting", "interconnection"],
  municipal: ["municipalities"],
  batteries: ["battery"],
};

const NUMBER_WORD_MAP: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
  fifteen: "15",
  twenty: "20",
  thirty: "30",
  forty: "40",
  fifty: "50",
  sixty: "60",
  seventy: "70",
  eighty: "80",
  ninety: "90",
  hundred: "100",
  thousand: "1000",
  million: "1000000",
  billion: "1000000000",
};

const EXPLICIT_ACTION_REGEX =
  /\b(must|shall|should|needs?\s+to|required\s+to|have\s+to|has\s+to|action\s+item|next\s+step|please\s+\w+|be\s+sure\s+to|make\s+sure\s+to|is\s+responsible\s+for|are\s+responsible\s+for|assigned\s+to|tasked\s+with|deadline|due\s+by|submit\b|complete\s+by|ensure\s+that|follow\s+up\s+by|deliver\s+by|instruct(?:s|ed)?\s+\w+\s+to)\b/i;

const DIRECT_RECOMMENDATION_REGEX =
  /\b(recommend(?:s|ed|ing|ations?)?|advise(?:s|d)?|advisable|urge(?:s|d)?|propose(?:s|d|als?)?|should\s+(?:adopt|deploy|use|pair|prioritize|implement|consider|invest|update|focus|co-locate|avoid|reduce|increase|maintain|review|transition|expand|upgrade|establish|build|include|target|evaluate|leverage)|ought\s+to|encourage(?:s|d)?\s+\w+\s+to|calls?\s+for|best\s+practice|strongly\s+suggest(?:s|ed)?|suggest(?:s|ed)?\s+(?:that|adopting|using|pairing|deploying|implementing|prioritizing|investing|evaluating))\b/i;

const EXPLICIT_DECISION_REGEX =
  /\b(decided\s+(?:to|that|on|against)|decision\s+(?:was|to|has\s+been|made)|approved\s+(?:the|a|an|to|funding|moving|migrating|launching|deploying)|voted\s+to|resolved\s+to|committed\s+to|agreed\s+to|selected\s+(?:the|a|an|to|[A-Z][\w-]+)|chose\s+(?:to|the|a|an)|chosen\s+(?:to|as)|adopted\s+(?:a|an|the)|mandated\s+(?:that|the|a|an)|enacted\s+(?:a|an|the)|finalized\s+(?:the|a|an)|ruled\s+(?:that|to|in\s+favor)|officially\s+(?:launched|approved|adopted|selected|discontinued|canceled|cancelled)|will\s+(?:proceed\s+with|transition\s+to|migrate\s+to|discontinue|deprecate|phase\s+out|replace|invest\s+\$))\b/i;

const IMPERATIVE_RECOMMENDATION_START_REGEX =
  /^(?:ai-inferred:\s*)?(pair|deploy|adopt|implement|prioritize|co-locate|colocate|invest\s+in|use|consider|target|shift\s+to|transition\s+to|expand|install|build)\b/i;

const UNSUPPORTED_ECONOMIC_TERM_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "tax credit", regex: /\btax\s+credits?\b/i },
  { label: "carbon credit", regex: /\bcarbon\s+credits?\b/i },
  { label: "subsidy", regex: /\b(?:federal|government|state)?\s*subsid(?:y|ies)\b/i },
  { label: "grant", regex: /\b(?:federal|government|state)\s+grants?\b/i },
  { label: "rebate", regex: /\brebates?\b/i },
  { label: "roi", regex: /\b(?:roi|return\s+on\s+investment)\b/i },
  { label: "irr", regex: /\b(?:irr|internal\s+rate\s+of\s+return)\b/i },
  { label: "npv", regex: /\b(?:npv|net\s+present\s+value)\b/i },
  { label: "bond financing", regex: /\b(?:bond\s+financing|municipal\s+bonds?)\b/i },
  { label: "revenue stream", regex: /\brevenue\s+streams?\b/i },
  { label: "profit margin", regex: /\bprofit\s+margins?\b/i },
  { label: "shareholder", regex: /\bshareholder\s+value\b/i },
  { label: "guaranteed savings", regex: /\bguaranteed\s+(?:savings?|returns?|cost\s+reduction)\b/i },
  { label: "capex/opex", regex: /\b(?:capex|opex|ebitda)\b/i },
];

const UNSUPPORTED_TECHNICAL_OPERATIONAL_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "blockchain", regex: /\bblockchain\b/i },
  { label: "kubernetes", regex: /\bkubernetes\b/i },
  { label: "microservices", regex: /\bmicroservices?\b/i },
  { label: "zero-downtime", regex: /\bzero[- ]downtime\b/i },
  { label: "sla", regex: /\b(?:sla|service[- ]level\s+agreements?)\b/i },
  { label: "iso 27001", regex: /\biso\s*27001\b/i },
  { label: "soc 2", regex: /\bsoc\s*2\b/i },
  { label: "hipaa", regex: /\bhipaa\b/i },
  { label: "gdpr", regex: /\bgdpr\b/i },
  { label: "uptime guarantee", regex: /\b99\.\d+%\s*uptime\b/i },
  { label: "predictive ai", regex: /\bpredictive\s+ai\b/i },
  { label: "quantum computing", regex: /\bquantum\s+comput(?:ing|ers?)\b/i },
];

function stemToken(token: string): string {
  return token.length >= 6 ? token.slice(0, 5) : token;
}

const SHORT_DOMAIN_TOKENS = new Set(["pv", "ai", "ev", "kw", "mw", "gw", "ac", "dc", "co2", "ml", "uk", "us", "eu"]);

function extractContentTokens(text: string): string[] {
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9.\s-]/g, " ")
    .split(/[\s-]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter(
      (t) =>
        !ANALYSIS_STOPWORDS.has(t) &&
        (t.length >= 3 || /^\d+(?:\.\d+)?$/.test(t) || SHORT_DOMAIN_TOKENS.has(t))
    );
  return Array.from(new Set(rawTokens));
}

function buildSourceTokenLookup(sourceText: string): { exact: Set<string>; stems: Set<string> } {
  const tokens = extractContentTokens(sourceText);
  const exact = new Set<string>();
  const stems = new Set<string>();
  for (const token of tokens) {
    exact.add(token);
    stems.add(stemToken(token));
    const aliases = TOKEN_ALIAS_MAP[token];
    if (aliases) {
      for (const alias of aliases) {
        exact.add(alias);
        stems.add(stemToken(alias));
      }
    }
  }
  return { exact, stems };
}

function countTokenOverlap(
  claimTokens: string[],
  sourceLookup: { exact: Set<string>; stems: Set<string> }
): number {
  let overlap = 0;
  for (const token of claimTokens) {
    if (sourceLookup.exact.has(token) || sourceLookup.stems.has(stemToken(token))) {
      overlap += 1;
      continue;
    }
    const aliases = TOKEN_ALIAS_MAP[token];
    if (
      aliases &&
      aliases.some((alias) => sourceLookup.exact.has(alias) || sourceLookup.stems.has(stemToken(alias)))
    ) {
      overlap += 1;
    }
  }
  return overlap;
}

function extractNormalizedNumbers(text: string): Set<string> {
  const found = new Set<string>();
  const digitMatches = text.match(/\b\d+(?:,\d{3})*(?:\.\d+)?\b/g) ?? [];
  for (const raw of digitMatches) {
    found.add(raw.replace(/,/g, ""));
  }
  const lower = text.toLowerCase();
  for (const [word, digit] of Object.entries(NUMBER_WORD_MAP)) {
    if (new RegExp(`\\b${word}\\b`, "i").test(lower)) {
      found.add(digit);
    }
  }
  return found;
}

function containsUnsupportedNumericOrEconomicClaim(claimText: string, sourceText: string): boolean {
  // 1. Currency symbols or currency codes not present in the source
  const currencyRegex = /[$€£¥]|\b(?:USD|EUR|GBP|dollars?|euros?|pounds?)\b/i;
  if (currencyRegex.test(claimText) && !currencyRegex.test(sourceText)) {
    return true;
  }

  // 2. Numeric quantities / percentages not present in the source
  const sourceNumbers = extractNormalizedNumbers(sourceText);
  const claimDigitMatches = claimText.match(/\b\d+(?:,\d{3})*(?:\.\d+)?\b/g) ?? [];
  for (const raw of claimDigitMatches) {
    const normalized = raw.replace(/,/g, "");
    if (!sourceNumbers.has(normalized)) {
      return true;
    }
  }

  // 3. Invented financial/economic terms not present in the source
  for (const { regex } of UNSUPPORTED_ECONOMIC_TERM_PATTERNS) {
    if (regex.test(claimText) && !regex.test(sourceText)) {
      return true;
    }
  }

  // 4. Invented technical/operational claims not present in the source
  for (const { regex } of UNSUPPORTED_TECHNICAL_OPERATIONAL_PATTERNS) {
    if (regex.test(claimText) && !regex.test(sourceText)) {
      return true;
    }
  }

  return false;
}

function findBestSupportingSentence(sourceText: string, claimText: string): string {
  const sentences = (sourceText.match(/[^.!?\n]+[.!?]?/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);
  if (sentences.length === 0) return "";

  const claimTokens = extractContentTokens(claimText);
  if (claimTokens.length === 0) return "";

  let bestSentence = "";
  let bestScore = 0;
  for (const sentence of sentences) {
    const lookup = buildSourceTokenLookup(sentence);
    const score = countTokenOverlap(claimTokens, lookup);
    if (score > bestScore) {
      bestScore = score;
      bestSentence = sentence;
    }
  }

  return bestScore >= 1 ? bestSentence : "";
}

function hasSourceSupport(
  claimText: string,
  verifiedQuote: string,
  sourceText: string,
  sourceLookup: { exact: Set<string>; stems: Set<string> }
): boolean {
  if (!claimText || containsUnsupportedNumericOrEconomicClaim(claimText, sourceText)) {
    return false;
  }
  const claimTokens = extractContentTokens(claimText);
  if (claimTokens.length === 0) return false;
  const overlap = countTokenOverlap(claimTokens, sourceLookup);
  if (verifiedQuote.length > 0) {
    return overlap >= 1;
  }
  if (claimTokens.length >= 5) {
    return overlap >= 2;
  }
  return overlap >= 1;
}

export function normalizeInsightCategory(
  rawCategory: string,
  summary: string,
  verifiedQuote: string
): "Key Finding" | "Important Fact" | "Direct Recommendation" | "Inferred Recommendation" | "Conclusion" {
  const normalized = rawCategory.trim().toLowerCase();
  const quoteIsPrescriptive = verifiedQuote.length > 0 && DIRECT_RECOMMENDATION_REGEX.test(verifiedQuote);
  const summaryIsImperative =
    IMPERATIVE_RECOMMENDATION_START_REGEX.test(summary.trim()) ||
    /\b(?:should|recommend(?:ed)?|consider\s+\w+ing)\b/i.test(summary);

  if (
    normalized === "inferred recommendation" ||
    normalized === "implied recommendation" ||
    normalized === "ai-inferred recommendation" ||
    normalized === "suggested recommendation"
  ) {
    return "Inferred Recommendation";
  }

  if (
    normalized === "recommendation" ||
    normalized === "direct recommendation" ||
    normalized === "explicit recommendation" ||
    normalized === "source recommendation"
  ) {
    return quoteIsPrescriptive ? "Direct Recommendation" : "Inferred Recommendation";
  }

  if (summaryIsImperative && !quoteIsPrescriptive) {
    return "Inferred Recommendation";
  }

  if (
    normalized === "important fact" ||
    normalized === "fact" ||
    normalized === "key fact" ||
    normalized === "evidence" ||
    normalized === "statistic" ||
    normalized === "metric" ||
    normalized === "data point"
  ) {
    return "Important Fact";
  }

  if (
    normalized === "conclusion" ||
    normalized === "summary" ||
    normalized === "outlook" ||
    normalized === "implication"
  ) {
    return "Conclusion";
  }

  if (
    normalized === "key finding" ||
    normalized === "finding" ||
    normalized === "main finding" ||
    normalized === "primary finding" ||
    normalized === "key takeaway"
  ) {
    return "Key Finding";
  }

  return "Key Finding";
}

interface ParsedActionCandidate {
  text: string;
  claimedBasis: "explicit" | "direct" | "inferred" | "unspecified";
  rawQuote: string;
}

function stripActionPrefix(raw: string): {
  text: string;
  prefixBasis: "explicit" | "direct" | "inferred" | "unspecified";
} {
  const trimmed = raw.trim();
  const inferredMatch = trimmed.match(/^(?:ai[- ]inferred|inferred(?:\s+(?:action|task|recommendation))?)\s*:\s*(.+)$/i);
  if (inferredMatch) {
    return { text: inferredMatch[1].trim(), prefixBasis: "inferred" };
  }
  const explicitMatch = trimmed.match(/^(?:explicit(?:\s+(?:action|task))?|source[- ]stated)\s*:\s*(.+)$/i);
  if (explicitMatch) {
    return { text: explicitMatch[1].trim(), prefixBasis: "explicit" };
  }
  const directMatch = trimmed.match(/^(?:direct(?:\s+recommendation)?)\s*:\s*(.+)$/i);
  if (directMatch) {
    return { text: directMatch[1].trim(), prefixBasis: "direct" };
  }
  return { text: trimmed, prefixBasis: "unspecified" };
}

function parseActionCandidate(entry: unknown): ParsedActionCandidate | null {
  if (typeof entry === "string") {
    const { text, prefixBasis } = stripActionPrefix(entry);
    if (!text) return null;
    return { text, claimedBasis: prefixBasis, rawQuote: "" };
  }
  if (entry && typeof entry === "object") {
    const record = entry as Record<string, unknown>;
    const rawText =
      typeof record.text === "string"
        ? record.text
        : typeof record.item === "string"
          ? record.item
          : typeof record.summary === "string"
            ? record.summary
            : "";
    const { text, prefixBasis } = stripActionPrefix(rawText);
    if (!text) return null;

    const rawBasis = typeof record.basis === "string" ? record.basis.trim().toLowerCase() : "";
    let claimedBasis: ParsedActionCandidate["claimedBasis"] = prefixBasis;
    if (rawBasis === "inferred" || rawBasis === "ai-inferred" || rawBasis === "implied") {
      claimedBasis = "inferred";
    } else if (rawBasis === "explicit" || rawBasis === "source-stated") {
      claimedBasis = "explicit";
    } else if (rawBasis === "direct") {
      claimedBasis = "direct";
    }

    const rawQuote = typeof record.exactQuote === "string" ? record.exactQuote.trim() : "";
    return { text, claimedBasis, rawQuote };
  }
  return null;
}

function normalizeGroundedActionItems(
  rawItems: unknown,
  sourceText: string,
  kind: "task" | "recommendation"
): string[] {
  if (!Array.isArray(rawItems)) return [];
  const sourceLookup = buildSourceTokenLookup(sourceText);
  const results: string[] = [];
  const seen = new Set<string>();

  for (const entry of rawItems) {
    const parsed = parseActionCandidate(entry);
    if (!parsed) continue;

    const verifiedQuote = parsed.rawQuote
      ? findMatchingQuoteInSource(sourceText, parsed.rawQuote)
      : "";

    if (!hasSourceSupport(parsed.text, verifiedQuote, sourceText, sourceLookup)) {
      continue;
    }

    const hasProvidedQuote = parsed.rawQuote.length > 0;
    const supportingPassage = verifiedQuote || findBestSupportingSentence(sourceText, parsed.text);
    // If a quote was supplied but failed verbatim verification, never certify as Explicit/Direct via fallback
    const certificationPassage = hasProvidedQuote ? verifiedQuote : supportingPassage;
    const dedupKey = parsed.text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!dedupKey || seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    if (kind === "task") {
      const isExplicitInSource =
        parsed.claimedBasis !== "inferred" &&
        certificationPassage.length > 0 &&
        EXPLICIT_ACTION_REGEX.test(certificationPassage);
      results.push(isExplicitInSource ? `Explicit: ${parsed.text}` : `AI-inferred: ${parsed.text}`);
    } else {
      const isDirectInSource =
        parsed.claimedBasis !== "inferred" &&
        certificationPassage.length > 0 &&
        DIRECT_RECOMMENDATION_REGEX.test(certificationPassage);
      results.push(isDirectInSource ? `Direct: ${parsed.text}` : `AI-inferred: ${parsed.text}`);
    }

    if (results.length >= 5) break;
  }

  return results;
}

function normalizeGroundedDecisions(rawDecisions: unknown, sourceText: string): string[] {
  if (!Array.isArray(rawDecisions)) return [];
  // Short-circuit: if the source text contains no actual decision/commitment phrasing at all,
  // never return fabricated decisions.
  if (!EXPLICIT_DECISION_REGEX.test(sourceText)) {
    return [];
  }

  const sourceLookup = buildSourceTokenLookup(sourceText);
  const results: string[] = [];
  const seen = new Set<string>();

  for (const entry of rawDecisions) {
    const parsed = parseActionCandidate(entry);
    if (!parsed || parsed.claimedBasis === "inferred") continue;

    const verifiedQuote = parsed.rawQuote
      ? findMatchingQuoteInSource(sourceText, parsed.rawQuote)
      : "";

    if (!hasSourceSupport(parsed.text, verifiedQuote, sourceText, sourceLookup)) {
      continue;
    }

    const supportingPassage = verifiedQuote || findBestSupportingSentence(sourceText, parsed.text);
    if (!supportingPassage || !EXPLICIT_DECISION_REGEX.test(supportingPassage)) {
      continue;
    }

    const dedupKey = parsed.text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!dedupKey || seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    results.push(parsed.text);
    if (results.length >= 5) break;
  }

  return results;
}

export function verifyAndNormalizeAnalysis(
  raw: unknown,
  sourceText: string,
  requestedQuizCount: QuizQuestionCount = DEFAULT_QUIZ_QUESTION_COUNT
): AnalysisRecord {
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
      const matchedQuote = findMatchingQuoteInSource(sourceText, candidateQuote);
      const summary = typeof item.summary === "string" ? item.summary.trim() : "";
      const hasUnsupportedClaim =
        summary.length > 0 && containsUnsupportedNumericOrEconomicClaim(summary, sourceText);
      const exactQuote =
        !hasUnsupportedClaim && matchedQuote.length > 0 && sourceText.includes(matchedQuote)
          ? matchedQuote
          : "";
      const rawCategory =
        typeof item.category === "string" && item.category.trim()
          ? item.category.trim()
          : "Key Finding";
      return {
        id: typeof item.id === "number" && Number.isFinite(item.id) ? item.id : idx + 1,
        category: normalizeInsightCategory(rawCategory, summary, exactQuote),
        summary,
        exactQuote,
        hasEvidence: exactQuote.length > 0,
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

  const tasks = normalizeGroundedActionItems(rawActions.tasks, sourceText, "task");
  const decisions = normalizeGroundedDecisions(rawActions.decisions, sourceText);
  const recommendations = normalizeGroundedActionItems(
    rawActions.recommendations,
    sourceText,
    "recommendation"
  );

  const rawStudy = (data.study && typeof data.study === "object" ? data.study : {}) as Record<
    string,
    unknown
  >;
  const rawNotes = (
    rawStudy.notes && typeof rawStudy.notes === "object" ? rawStudy.notes : {}
  ) as Record<string, unknown>;

  const cleanNoteItems = (val: unknown) => {
    if (!Array.isArray(val)) return [];
    const seenTerms = new Set<string>();
    const items: Array<{ term: string; detail: string }> = [];
    for (const item of val) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const term = typeof rec.term === "string" ? rec.term.trim() : "";
      const detail = typeof rec.detail === "string" ? rec.detail.trim() : "";
      if (!term || !detail) continue;
      const key = normalizeQuestionText(`${term} ${detail}`);
      if (!key || seenTerms.has(key)) continue;
      seenTerms.add(key);
      items.push({ term, detail });
    }
    return items;
  };

  const flashcards = normalizeAndValidateFlashcards(rawStudy.flashcards, sourceText);

  const quizCandidates = extractQuizCandidates(rawStudy.quiz ?? rawStudy.questions ?? data.quiz);
  const quiz = normalizeAndValidateQuizItems(quizCandidates, requestedQuizCount);

  const rawGrounding = (
    data.grounding && typeof data.grounding === "object" ? data.grounding : {}
  ) as Record<string, unknown>;

  const supportedFacts: GroundedFactRecord[] = Array.isArray(rawGrounding.supportedFacts)
    ? rawGrounding.supportedFacts
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item) => {
          const statement = typeof item.statement === "string" ? item.statement.trim() : "";
          const candidateQuote = typeof item.exactQuote === "string" ? item.exactQuote : "";
          const matchedQuote = findMatchingQuoteInSource(sourceText, candidateQuote);
          const hasUnsupportedClaim =
            statement.length > 0 && containsUnsupportedNumericOrEconomicClaim(statement, sourceText);
          const exactQuote =
            !hasUnsupportedClaim && matchedQuote.length > 0 && sourceText.includes(matchedQuote)
              ? matchedQuote
              : "";
          return {
            statement,
            exactQuote,
            hasEvidence: exactQuote.length > 0,
          };
        })
        .filter((item) => item.statement.length > 0)
        .slice(0, 6)
    : [];

  const interpretations = cleanList(rawGrounding.interpretations).slice(0, 5);
  const informationGaps = cleanList(rawGrounding.informationGaps).slice(0, 5);

  return {
    topics,
    insights,
    actions: {
      tasks,
      decisions,
      recommendations,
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
      quizMeta: buildQuizMetadata(requestedQuizCount, quiz.length, false),
    },
    grounding: {
      supportedFacts,
      interpretations,
      informationGaps,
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

export function extractQuizCandidates(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const obj = payload as Record<string, unknown>;
  if (Array.isArray(obj.quiz)) return obj.quiz;
  if (Array.isArray(obj.questions)) return obj.questions;
  if (obj.study && typeof obj.study === "object") {
    const study = obj.study as Record<string, unknown>;
    if (Array.isArray(study.quiz)) return study.quiz;
    if (Array.isArray(study.questions)) return study.questions;
  }
  return [];
}

export function calculateTargetFlashcardCount(sourceText: string): number {
  const words = sourceText
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (words < 80) return 4;
  if (words < 250) return 6;
  if (words < 600) return 8;
  return 10;
}

export function normalizeAndValidateFlashcards(
  rawFlashcards: unknown,
  sourceText: string = "",
  maxCards: number = 12
): Array<{ q: string; a: string }> {
  if (!Array.isArray(rawFlashcards)) return [];

  const accepted: Array<{ q: string; a: string }> = [];
  const acceptedQuestions: string[] = [];
  const seenPairs = new Set<string>();
  const trimmedSource = sourceText.trim();

  for (const item of rawFlashcards) {
    if (accepted.length >= maxCards) break;
    if (!item || typeof item !== "object") continue;

    const rec = item as Record<string, unknown>;
    const rawQ =
      typeof rec.q === "string"
        ? rec.q
        : typeof rec.question === "string"
          ? rec.question
          : typeof rec.front === "string"
            ? rec.front
            : "";
    const rawA =
      typeof rec.a === "string"
        ? rec.a
        : typeof rec.answer === "string"
          ? rec.answer
          : typeof rec.back === "string"
            ? rec.back
            : "";

    const q = rawQ.trim();
    const a = rawA.trim();
    if (!q || !a) continue;

    const normQ = normalizeQuestionText(q);
    const normA = normalizeQuestionText(a);
    if (!normQ || !normA || normQ === normA) continue;

    if (trimmedSource.length > 0 && containsUnsupportedNumericOrEconomicClaim(`${q} ${a}`, trimmedSource)) {
      continue;
    }

    const pairKey = `${normQ}::${normA}`;
    if (seenPairs.has(pairKey) || isNearDuplicateQuestion(q, acceptedQuestions)) {
      continue;
    }

    seenPairs.add(pairKey);
    acceptedQuestions.push(q);
    accepted.push({ q, a });
  }

  return accepted;
}

function cleanQuizOptionText(raw: string): string {
  return raw.trim().replace(/^[A-Da-d][\.\):]\s+/, "").trim();
}

function normalizeQuizOptionKey(option: string): string {
  return cleanQuizOptionText(option)
    .toLowerCase()
    .replace(/[.,;:!?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseCorrectIndex(record: Record<string, unknown>, options: string[]): number {
  const raw =
    record.correct !== undefined
      ? record.correct
      : record.correctAnswerIndex !== undefined
        ? record.correctAnswerIndex
        : record.correctIndex !== undefined
          ? record.correctIndex
          : record.answerIndex;

  let resolvedIndex = -1;

  if (typeof raw === "number" && Number.isInteger(raw)) {
    resolvedIndex = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (/^[0-3]$/.test(trimmed)) {
      resolvedIndex = Number(trimmed);
    } else if (/^[A-Da-d]$/.test(trimmed)) {
      resolvedIndex = trimmed.toUpperCase().charCodeAt(0) - 65;
    }
  }

  const rawAnswerText =
    typeof record.correctAnswer === "string"
      ? record.correctAnswer.trim()
      : typeof record.answer === "string"
        ? record.answer.trim()
        : "";

  if (rawAnswerText) {
    const letterMatch = rawAnswerText.match(/^([A-Da-d])(?:[\.\):])?$/);
    let textMatchedIndex = -1;
    if (letterMatch) {
      textMatchedIndex = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    } else {
      const targetKey = normalizeQuizOptionKey(rawAnswerText);
      textMatchedIndex = options.findIndex((opt) => normalizeQuizOptionKey(opt) === targetKey);
    }

    if (resolvedIndex >= 0 && resolvedIndex < options.length) {
      // If both numeric index and explicit answer text are provided, they MUST agree
      if (textMatchedIndex !== -1 && textMatchedIndex !== resolvedIndex) {
        return -1;
      }
    } else if (textMatchedIndex !== -1) {
      resolvedIndex = textMatchedIndex;
    }
  }

  return resolvedIndex;
}

export function buildQuizMetadata(
  requestedCount: QuizQuestionCount,
  generatedCount: number,
  insufficientSource: boolean,
  customNotice?: string | null
): QuizMetadata {
  const isComplete = generatedCount >= requestedCount;
  let notice: string | null = customNotice ?? null;

  if (!isComplete && !notice) {
    if (generatedCount === 0) {
      notice = `The source text does not contain enough distinct factual information to generate a ${requestedCount}-question quiz without inventing facts. Provide a longer or more detailed document and try again.`;
    } else if (insufficientSource) {
      notice = `Your source text only had enough distinct factual details to generate ${generatedCount} of the ${requestedCount} requested questions without inventing facts. Add more source material or choose a smaller question count.`;
    } else {
      notice = `Generated ${generatedCount} of ${requestedCount} requested questions grounded in your source text. You can retry or select a smaller question count.`;
    }
  }

  return {
    requestedCount,
    generatedCount,
    isComplete,
    insufficientSource: !isComplete && insufficientSource,
    notice,
  };
}

export function normalizeAndValidateQuizItems(
  rawQuiz: unknown,
  maxQuestions: number = DEFAULT_QUIZ_QUESTION_COUNT
): QuizRecord[] {
  const candidates = extractQuizCandidates(rawQuiz);
  if (candidates.length === 0) return [];

  const accepted: QuizRecord[] = [];
  const acceptedQuestions: string[] = [];

  for (const item of candidates) {
    if (accepted.length >= maxQuestions) break;
    if (!item || typeof item !== "object") continue;

    const record = item as Record<string, unknown>;
    const rawQuestion =
      typeof record.q === "string"
        ? record.q
        : typeof record.question === "string"
          ? record.question
          : "";
    const q = rawQuestion.trim();

    const rawExplanation =
      typeof record.explanation === "string"
        ? record.explanation
        : typeof record.rationale === "string"
          ? record.rationale
          : "";
    const explanation = rawExplanation.trim();

    const rawOptions = Array.isArray(record.options)
      ? record.options
      : Array.isArray(record.choices)
        ? record.choices
        : [];
    const options = rawOptions
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => cleanQuizOptionText(v))
      .filter((v) => v.length > 0 && !/^[\W_]+$/.test(v));

    if (!q || !explanation) continue;
    if (options.length !== REQUIRED_QUIZ_OPTIONS) continue;

    // Ensure all 4 options are distinct (case-, prefix-, and trailing-punctuation-insensitive)
    const uniqueOptionKeys = new Set(options.map((opt) => normalizeQuizOptionKey(opt)));
    if (uniqueOptionKeys.size !== REQUIRED_QUIZ_OPTIONS) continue;

    const correct = parseCorrectIndex(record, options);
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

function buildAnalyzeSystemInstruction(
  quizCount: QuizQuestionCount,
  targetFlashcardCount: number = 6
): string {
  return `You are Briefly AI's document intelligence engine.
Extract structured intelligence strictly grounded in the provided source text and return a single valid JSON object matching this exact schema:
{
  "topics": ["string (1-3 concise topic labels, 1-3 words each)"],
  "insights": [
    {
      "id": 1,
      "category": "Key Finding | Important Fact | Direct Recommendation | Inferred Recommendation | Conclusion",
      "summary": "concise insight strictly grounded in the text",
      "exactQuote": "exact verbatim sentence or clause copied character-for-character from the source text, or empty string if none exists"
    }
  ],
  "actions": {
    "tasks": [
      {
        "text": "concise actionable task grounded in the source",
        "basis": "explicit | inferred",
        "exactQuote": "exact verbatim sentence or clause from the source supporting this action"
      }
    ],
    "decisions": [
      {
        "text": "actual decision explicitly stated or committed in the source text",
        "exactQuote": "exact verbatim quote proving the decision was actually made"
      }
    ],
    "recommendations": [
      {
        "text": "evidence-grounded recommendation with zero invented economic, technical, or operational claims",
        "basis": "direct | inferred",
        "exactQuote": "exact verbatim sentence or clause from the source supporting this recommendation"
      }
    ]
  },
  "study": {
    "notes": {
      "leftTitle": "short section title (e.g. Core Concepts)",
      "leftItems": [{ "term": "short term", "detail": "concise explanation from text" }],
      "rightTitle": "short section title (e.g. Key Evidence)",
      "rightItems": [{ "term": "short term", "detail": "concise explanation from text" }]
    },
    "flashcards": [
      { "q": "question 1 grounded in text", "a": "concise accurate answer 1 from text" },
      { "q": "question 2 grounded in text", "a": "concise accurate answer 2 from text" }
    ],
    "quiz": [
      {
        "q": "Question 1 grounded in a specific fact from the source text",
        "options": ["distinct option A", "distinct option B", "distinct option C", "distinct option D"],
        "correct": 1,
        "explanation": "brief source-grounded explanation"
      },
      {
        "q": "Question 2 testing a completely different concept from the source text",
        "options": ["distinct option A", "distinct option B", "distinct option C", "distinct option D"],
        "correct": 2,
        "explanation": "brief source-grounded explanation"
      }
    ]
  },
  "grounding": {
    "supportedFacts": [
      {
        "statement": "concise factual claim explicitly stated in the document",
        "exactQuote": "exact verbatim sentence or clause copied character-for-character from the source text"
      }
    ],
    "interpretations": ["concise AI-generated synthesis or implication clearly derived from, but not verbatim in, the source"],
    "informationGaps": ["specific detail, metric, timeframe, or question NOT established by the source text"]
  }
}
CRITICAL Rules:
- Never fabricate facts, statistics, quotes, economic claims, technical specifications, or operational claims.
- Every "exactQuote" in "insights", "actions", and "grounding.supportedFacts" MUST be copied character-for-character verbatim from the source text (or "" if no verbatim match exists).
- Insight Trace categories:
  * Use "Key Finding" for primary findings/outcomes reported by the source.
  * Use "Important Fact" for concrete facts, metrics, mechanisms, or policy/contextual updates stated in the source.
  * Use "Direct Recommendation" ONLY when the source text explicitly recommends, advises, urges, or prescribes a course of action.
  * Use "Inferred Recommendation" when a recommendation is logically inferred from descriptive facts in the source rather than directly advised by the source.
  * Use "Conclusion" for overarching takeaways stated by the source.
- Explicit vs Inferred Actions ("actions.tasks"):
  * Set "basis": "explicit" ONLY if the source text directly instructs or mandates that action.
  * Set "basis": "inferred" for any logical next step inferred from descriptive source findings. NEVER present an inferred action as an instruction explicitly given by the source.
  * Return [] if no grounded actions apply.
- Grounded Recommendations ("actions.recommendations"):
  * Every recommendation MUST be supported by source evidence ("exactQuote").
  * Set "basis": "direct" ONLY if the source explicitly recommends or advises it; otherwise set "basis": "inferred".
  * NEVER invent economic claims (e.g. unstated cost savings, ROI, tax credits, subsidies, revenue, payback figures), technical claims, or operational claims not present in the source.
- Strict Decision Extraction ("actions.decisions"):
  * Return [] whenever NO actual decision is explicitly stated or committed in the source text (e.g., descriptive research reports, summaries, or technical overviews).
  * NEVER invent decisions to populate the section, and NEVER turn findings or recommendations into decisions.
- Clearly separate verbatim source facts ("grounding.supportedFacts"), AI synthesis ("grounding.interpretations"), and missing/unestablished context ("grounding.informationGaps").
- Flashcards ("study.flashcards"): Generate up to ${targetFlashcardCount} distinct, non-repetitive flashcards calibrated to the document's length and factual content. Each card must focus on a different concept, term, metric, or takeaway strictly supported by the source text; return fewer cards if the source is short rather than repeating or inventing facts.
- Generate ${quizCount} distinct multiple-choice questions in "quiz" covering different important concepts, facts, mechanisms, metrics, causes, or implications from the source text. Do NOT stop at 1 question and NEVER repeat or closely paraphrase a question.
- Every quiz item MUST have: a clear "q", exactly 4 meaningful distinct non-empty strings in "options" (no duplicate or letter-prefixed choices), a 0-based integer "correct" index (0, 1, 2, or 3) pointing to the single factually accurate option matching the explanation (vary correct indices across 0, 1, 2, and 3), and a concise source-grounded "explanation".
- Every quiz question and answer must be strictly supported by the provided source text.
- Return valid JSON only with no markdown code fences or commentary.`;
}

function buildQuizGenerationSystemInstruction(targetCount: number): string {
  return `You are Briefly AI's dedicated multiple-choice quiz generation engine.
Generate EXACTLY ${targetCount} distinct, non-duplicate multiple-choice questions strictly grounded in the provided source text and return a single valid JSON object matching this exact schema:
{
  "quiz": [
    {
      "q": "Question 1 testing concept A from the source text",
      "options": ["distinct option A", "distinct option B", "distinct option C", "distinct option D"],
      "correct": 0,
      "explanation": "brief explanation citing the source text"
    },
    {
      "q": "Question 2 testing concept B from the source text",
      "options": ["distinct option A", "distinct option B", "distinct option C", "distinct option D"],
      "correct": 2,
      "explanation": "brief explanation citing the source text"
    }
  ],
  "insufficientSource": false,
  "reason": ""
}
CRITICAL Rules:
- You MUST output an array of ${targetCount} distinct questions unless the source text genuinely lacks enough distinct factual details to create ${targetCount} meaningful questions without inventing facts.
- If the source text does NOT contain enough distinct information for ${targetCount} grounded questions, set "insufficientSource": true, explain briefly in "reason", and return only the genuinely supported questions. Never invent facts not in the source text.
- Each question must test a DIFFERENT concept, fact, metric, mechanism, comparison, cause, or implication from the source text. Never repeat or closely paraphrase any question already listed by the user or earlier in your array.
- Every item MUST have: a clear "q", exactly 4 meaningful, plausible, distinct non-empty strings in "options" (no duplicates and no leading "A."/"B." prefixes), a 0-based integer "correct" index (0, 1, 2, or 3) pointing directly to the single factually accurate option verified by "explanation", and a concise source-grounded "explanation".
- Double-check that options[correct] is unambiguously the right answer described in "explanation". Vary the "correct" index across 0, 1, 2, and 3.
- Return valid JSON only with no markdown code fences or commentary.`;
}

async function completeQuizQuestions(params: {
  ai: GroqClientLike;
  sourceText: string;
  perspective: Perspective;
  requestedCount: QuizQuestionCount;
  initialQuiz: QuizRecord[];
  signal: AbortSignal;
  maxAttempts?: number;
}): Promise<{ quiz: QuizRecord[]; quizMeta: QuizMetadata }> {
  const { ai, sourceText, perspective, requestedCount, signal } = params;
  const maxAttempts = params.maxAttempts ?? MAX_QUIZ_CONTINUATION_ATTEMPTS;

  let collected = normalizeAndValidateQuizItems(params.initialQuiz, requestedCount);
  let aiFlaggedInsufficient = false;
  let customReason: string | null = null;

  // For ultra-short snippets (<120 chars), do not force continuation passes that would encourage fabrication
  if (sourceText.length < 120 && collected.length < requestedCount) {
    return {
      quiz: collected,
      quizMeta: buildQuizMetadata(requestedCount, collected.length, true),
    };
  }

  let attempts = 0;
  while (collected.length < requestedCount && attempts < maxAttempts && !signal.aborted) {
    attempts += 1;
    const missingCount = requestedCount - collected.length;
    const existingList = collected
      .map((item, idx) => `${idx + 1}. ${item.q}`)
      .join("\n");

    let rawResponse: string;
    try {
      rawResponse = await ai.createJsonCompletion({
        model: getGroqModel(),
        messages: [
          {
            role: "system",
            content: buildQuizGenerationSystemInstruction(missingCount),
          },
          {
            role: "user",
            content: [
              `Generate ${missingCount} distinct multiple-choice quiz questions grounded strictly in the following source text for a ${perspective} reader.`,
              `Return a JSON object whose "quiz" array contains ${missingCount} valid questions (4 distinct options each, integer "correct" 0-3, concise "explanation").`,
              existingList
                ? `Do NOT repeat, overlap, or closely paraphrase any of these ${collected.length} already-generated questions:\n${existingList}`
                : "",
              `Source text:\n${sourceText}`,
            ]
              .filter(Boolean)
              .join("\n\n"),
          },
        ],
        signal,
      });
    } catch (err) {
      // If we already have validated questions from earlier passes, preserve them gracefully;
      // if nothing has been generated yet, surface the provider error.
      if (collected.length === 0) {
        throw err;
      }
      break;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawResponse);
    } catch {
      if (collected.length === 0 && attempts >= maxAttempts) {
        throw new GroqProviderError(
          502,
          "API_ERROR",
          "The AI service returned an unreadable quiz response. Please try again."
        );
      }
      continue;
    }

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      if (obj.insufficientSource === true) {
        aiFlaggedInsufficient = true;
        if (typeof obj.reason === "string" && obj.reason.trim()) {
          customReason = obj.reason.trim();
        }
      }
    }

    const candidates = extractQuizCandidates(parsed);
    const beforeCount = collected.length;
    collected = normalizeAndValidateQuizItems([...collected, ...candidates], requestedCount);
    const addedCount = collected.length - beforeCount;

    if (aiFlaggedInsufficient) {
      break;
    }
    if (addedCount === 0 && attempts >= 2) {
      aiFlaggedInsufficient = true;
      break;
    }
  }

  const insufficient =
    collected.length < requestedCount && (aiFlaggedInsufficient || attempts >= maxAttempts);
  const quizMeta = buildQuizMetadata(
    requestedCount,
    collected.length,
    insufficient,
    collected.length < requestedCount ? customReason : null
  );

  return { quiz: collected, quizMeta };
}

export interface CreateAppOptions {
  aiClientFactory?: () => GroqClientLike;
  rateLimit?: RateLimiterOptions;
}

export function createApiApp(options: CreateAppOptions = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  const resolveAiClient = options.aiClientFactory ?? getGroqClient;
  const rateLimiter = createRateLimiter(
    options.rateLimit ?? { windowMs: 60_000, maxRequests: 30 }
  );

  app.use("/api", (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Pragma", "no-cache");
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      groqConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
      model: getGroqModel(),
    });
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
        if (!fullText.trim()) {
          sendEvent({
            type: "error",
            status: 502,
            code: "API_ERROR",
            message: "The AI service returned an empty summary stream. Please try again.",
          });
        } else {
          sendEvent({ type: "done", fullText });
        }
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
      const targetFlashcards = calculateTargetFlashcardCount(validation.text);
      const rawJson = await ai.createJsonCompletion({
        model: getGroqModel(),
        messages: [
          {
            role: "system",
            content: buildAnalyzeSystemInstruction(validation.quizCount, targetFlashcards),
          },
          {
            role: "user",
            content: `Analyze the following source text for a ${validation.perspective} reader and extract structured intelligence strictly grounded in the text. Generate ${validation.quizCount} distinct, non-duplicate multiple-choice quiz questions (each with exactly 4 meaningful distinct options, 1 valid correct index 0-3 matching the explanation, and a brief explanation) covering different concepts from the text, along with up to ${targetFlashcards} distinct, non-repetitive flashcards calibrated to the document's content.\n\nSource text:\n${validation.text}`,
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

      const verified = verifyAndNormalizeAnalysis(parsed, validation.text, validation.quizCount);

      if (verified.study.quiz.length < validation.quizCount && !abortController.signal.aborted) {
        const completed = await completeQuizQuestions({
          ai,
          sourceText: validation.text,
          perspective: validation.perspective,
          requestedCount: validation.quizCount,
          initialQuiz: verified.study.quiz,
          signal: abortController.signal,
        });
        verified.study.quiz = completed.quiz;
        verified.study.quizMeta = completed.quizMeta;
      } else {
        verified.study.quizMeta = buildQuizMetadata(
          validation.quizCount,
          verified.study.quiz.length,
          false
        );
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

  app.post("/api/quiz", rateLimiter, async (req, res) => {
    const validation = validateQuizPayload(req.body);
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
      const result = await completeQuizQuestions({
        ai,
        sourceText: validation.text,
        perspective: validation.perspective,
        requestedCount: validation.count,
        initialQuiz: [],
        signal: abortController.signal,
      });

      res.json(result);
    } catch (err) {
      if (res.writableEnded) return;
      const parsed = parseApiError(err);
      res.status(parsed.status).json({
        code: parsed.code,
        message: parsed.message,
      });
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({
      code: "NOT_FOUND",
      message: "Requested API endpoint does not exist.",
    });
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
