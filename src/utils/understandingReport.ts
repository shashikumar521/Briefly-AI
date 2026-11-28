import type {
  DocumentAnalysis,
  GroundedFactItem,
  Perspective,
  SummaryLength,
} from '../types/workspace';
import { deriveDocumentTitle } from './history';
import { isValidQuizItem } from './quiz';

export interface UnderstandingReportInput {
  sourceText: string;
  summaryParagraphs: string[];
  summaryMeta: string;
  perspective: Perspective;
  summaryLength: SummaryLength;
  wordsCount: number;
  readingMinutes: number;
  analysis: DocumentAnalysis;
  generatedAt?: string;
}

export interface UnderstandingReport {
  title: string;
  generatedAt: string;
  metadata: {
    perspective: Perspective;
    summaryLength: SummaryLength;
    wordsCount: number;
    readingMinutes: number;
    summaryMeta: string;
  };
  summaryParagraphs: string[];
  topics: string[];
  supportedFacts: GroundedFactItem[];
  interpretations: string[];
  actions: {
    tasks: string[];
    decisions: string[];
    recommendations: string[];
  };
  informationGaps: string[];
  studyOverview: {
    leftTitle: string;
    leftItemsCount: number;
    rightTitle: string;
    rightItemsCount: number;
    flashcardsCount: number;
    quizCount: number;
  };
}

function normalizeDedupKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildUnderstandingReport(input: UnderstandingReportInput): UnderstandingReport {
  const { analysis } = input;
  const title = deriveDocumentTitle(input.sourceText, analysis.topics);

  // 1. Facts directly supported by the document (server-verified verbatim quotes only)
  const supportedFacts: GroundedFactItem[] = [];
  const seenFacts = new Set<string>();

  const addSupportedFact = (statement: string, exactQuote: string, hasEvidence: boolean) => {
    const cleanStatement = statement.trim();
    const cleanQuote = exactQuote.trim();
    if (!cleanStatement || !hasEvidence || !cleanQuote) return;
    const key = normalizeDedupKey(cleanStatement);
    if (!key || seenFacts.has(key)) return;
    seenFacts.add(key);
    supportedFacts.push({
      statement: cleanStatement,
      exactQuote: cleanQuote,
      hasEvidence: true,
    });
  };

  for (const fact of analysis.grounding?.supportedFacts ?? []) {
    addSupportedFact(fact.statement, fact.exactQuote, fact.hasEvidence);
  }
  for (const insight of analysis.insights) {
    const verified = Boolean(insight.exactQuote && insight.hasEvidence !== false);
    const isInferredRecommendation =
      insight.category.trim().toLowerCase() === 'inferred recommendation';
    if (verified && !isInferredRecommendation) {
      addSupportedFact(insight.summary, insight.exactQuote, true);
    }
  }

  // 2. AI-generated interpretations & synthesis (clearly distinguished from raw document facts)
  const interpretations: string[] = [];
  const seenInterpretations = new Set<string>();

  const addInterpretation = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const key = normalizeDedupKey(clean);
    if (!key || seenInterpretations.has(key) || seenFacts.has(key)) return;
    seenInterpretations.add(key);
    interpretations.push(clean);
  };

  for (const item of analysis.grounding?.interpretations ?? []) {
    addInterpretation(item);
  }
  // Any claimed facts or insights without a verbatim source match (or inferred recommendations) are surfaced as interpretive
  for (const fact of analysis.grounding?.supportedFacts ?? []) {
    if (!fact.hasEvidence || !fact.exactQuote.trim()) {
      addInterpretation(fact.statement);
    }
  }
  for (const insight of analysis.insights) {
    const verified = Boolean(insight.exactQuote && insight.hasEvidence !== false);
    const isInferredRecommendation =
      insight.category.trim().toLowerCase() === 'inferred recommendation';
    if (!verified || isInferredRecommendation) {
      addInterpretation(insight.summary);
    }
  }

  // 3. Uncertainties & information not established by the source
  const informationGaps: string[] = [];
  const seenGaps = new Set<string>();
  for (const gap of analysis.grounding?.informationGaps ?? []) {
    const clean = gap.trim();
    const key = normalizeDedupKey(clean);
    if (clean && key && !seenGaps.has(key)) {
      seenGaps.add(key);
      informationGaps.push(clean);
    }
  }

  const validQuizCount = analysis.study.quiz.filter(isValidQuizItem).length;

  return {
    title,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    metadata: {
      perspective: input.perspective,
      summaryLength: input.summaryLength,
      wordsCount: input.wordsCount,
      readingMinutes: input.readingMinutes,
      summaryMeta: input.summaryMeta,
    },
    summaryParagraphs: input.summaryParagraphs.filter((p) => p.trim().length > 0),
    topics: [...analysis.topics],
    supportedFacts,
    interpretations,
    actions: {
      tasks: [...analysis.actions.tasks],
      decisions: [...analysis.actions.decisions],
      recommendations: [...analysis.actions.recommendations],
    },
    informationGaps,
    studyOverview: {
      leftTitle: analysis.study.notes.leftTitle,
      leftItemsCount: analysis.study.notes.leftItems.length,
      rightTitle: analysis.study.notes.rightTitle,
      rightItemsCount: analysis.study.notes.rightItems.length,
      flashcardsCount: analysis.study.flashcards.length,
      quizCount: validQuizCount,
    },
  };
}

export function buildReportFilename(title: string, extension: 'md' | 'json'): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `briefly-understanding-report-${slug || 'document'}.${extension}`;
}

export function formatUnderstandingReportMarkdown(report: UnderstandingReport): string {
  const lines: string[] = [
    `# Source-Grounded Understanding Report`,
    ``,
    `**Document:** ${report.title}`,
    `**Audience:** ${report.metadata.perspective.charAt(0).toUpperCase() + report.metadata.perspective.slice(1)} | **Summary Length:** ${report.metadata.summaryLength.charAt(0).toUpperCase() + report.metadata.summaryLength.slice(1)} | **Source Length:** ${report.metadata.wordsCount.toLocaleString()} words (~${report.metadata.readingMinutes} min read)`,
    `**Generated:** ${report.generatedAt}`,
    ``,
    `---`,
    ``,
    `## Concise Document Summary`,
    ``,
  ];

  if (report.summaryParagraphs.length > 0) {
    for (const para of report.summaryParagraphs) {
      lines.push(para, ``);
    }
  } else {
    lines.push(
      `_No summary has been generated for this document yet. Generate a summary on the Summarizer page to include it here._`,
      ``
    );
  }

  lines.push(`## Key Topics`, ``);
  if (report.topics.length > 0) {
    lines.push(report.topics.map((t) => `- ${t}`).join('\n'), ``);
  } else {
    lines.push(`- No core topics extracted.`, ``);
  }

  lines.push(`## 1. Facts Directly Supported by the Document`, ``);
  if (report.supportedFacts.length > 0) {
    for (const fact of report.supportedFacts) {
      lines.push(`- **Fact:** ${fact.statement}`);
      lines.push(`  - *Verified Source Quote:* "${fact.exactQuote}"`);
    }
    lines.push(``);
  } else {
    lines.push(`- No verbatim source-verified facts were matched in this analysis.`, ``);
  }

  lines.push(`## 2. AI-Generated Interpretations`, ``);
  if (report.interpretations.length > 0) {
    for (const item of report.interpretations) {
      lines.push(`- ${item}`);
    }
    lines.push(``);
  } else {
    lines.push(`- No separate interpretive synthesis items were generated for this document.`, ``);
  }

  lines.push(`## 3. Action Items, Decisions & Recommendations`, ``);
  lines.push(`### Action Items`);
  lines.push(
    report.actions.tasks.length > 0
      ? report.actions.tasks.map((t) => `- ${t}`).join('\n')
      : `- None identified in the source text.`
  );
  lines.push(``, `### Important Decisions`);
  lines.push(
    report.actions.decisions.length > 0
      ? report.actions.decisions.map((d) => `- ${d}`).join('\n')
      : `- None identified in the source text.`
  );
  lines.push(``, `### Recommendations`);
  lines.push(
    report.actions.recommendations.length > 0
      ? report.actions.recommendations.map((r) => `- ${r}`).join('\n')
      : `- None identified in the source text.`
  );
  lines.push(``);

  lines.push(`## 4. Information Not Established by the Source`, ``);
  if (report.informationGaps.length > 0) {
    for (const gap of report.informationGaps) {
      lines.push(`- ${gap}`);
    }
    lines.push(``);
  } else {
    lines.push(
      `- No explicit source gaps were returned for this document. Refresh Analysis if this entry was saved before Source-Grounded Reporting was added.`,
      ``
    );
  }

  lines.push(`## Study Materials Overview`, ``);
  lines.push(
    `- **Revision Notes:** ${report.studyOverview.leftTitle} (${report.studyOverview.leftItemsCount} items), ${report.studyOverview.rightTitle} (${report.studyOverview.rightItemsCount} items)`,
    `- **Flashcards:** ${report.studyOverview.flashcardsCount} cards`,
    `- **Comprehension Quiz:** ${report.studyOverview.quizCount} source-grounded questions`,
    ``
  );

  return lines.join('\n');
}

export function formatUnderstandingReportJson(report: UnderstandingReport): string {
  return JSON.stringify(report, null, 2);
}
