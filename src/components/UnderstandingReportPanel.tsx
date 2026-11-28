import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DocumentAnalysis, Perspective, SummaryLength } from '../types/workspace';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  buildReportFilename,
  buildUnderstandingReport,
  formatUnderstandingReportJson,
  formatUnderstandingReportMarkdown,
} from '../utils/understandingReport';

interface UnderstandingReportPanelProps {
  sourceText: string;
  summaryParagraphs: string[];
  summaryMeta: string;
  perspective: Perspective;
  summaryLength: SummaryLength;
  wordsCount: number;
  readingMinutes: number;
  analysis: DocumentAnalysis;
  onGoToStudyMode: () => void;
  onCopiedAction?: (label: string) => void;
}

function downloadTextFile(content: string, filename: string, mimeType: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderGroundedItemText(text: string) {
  const inferred = text.match(/^AI-inferred:\s*(.+)$/i);
  if (inferred) {
    return (
      <span className="min-w-0 break-words">
        <span className="font-semibold text-amber-700 mr-1.5">AI-inferred:</span>
        {inferred[1].trim()}
      </span>
    );
  }
  const explicit = text.match(/^Explicit:\s*(.+)$/i);
  if (explicit) {
    return (
      <span className="min-w-0 break-words">
        <span className="font-semibold text-violet-700 mr-1.5">Explicit:</span>
        {explicit[1].trim()}
      </span>
    );
  }
  const direct = text.match(/^Direct:\s*(.+)$/i);
  if (direct) {
    return (
      <span className="min-w-0 break-words">
        <span className="font-semibold text-emerald-700 mr-1.5">Direct:</span>
        {direct[1].trim()}
      </span>
    );
  }
  return <span className="min-w-0 break-words">{text}</span>;
}

export function UnderstandingReportPanel({
  sourceText,
  summaryParagraphs,
  summaryMeta,
  perspective,
  summaryLength,
  wordsCount,
  readingMinutes,
  analysis,
  onGoToStudyMode,
  onCopiedAction,
}: UnderstandingReportPanelProps) {
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  const report = useMemo(
    () =>
      buildUnderstandingReport({
        sourceText,
        summaryParagraphs,
        summaryMeta,
        perspective,
        summaryLength,
        wordsCount,
        readingMinutes,
        analysis,
      }),
    [
      sourceText,
      summaryParagraphs,
      summaryMeta,
      perspective,
      summaryLength,
      wordsCount,
      readingMinutes,
      analysis,
    ]
  );

  const handleCopyMarkdown = async () => {
    const markdown = formatUnderstandingReportMarkdown(report);
    const ok = await copyTextToClipboard(markdown);
    if (!ok) return;
    setCopiedMarkdown(true);
    onCopiedAction?.('Source-Grounded Understanding Report copied as Markdown');
    window.setTimeout(() => setCopiedMarkdown(false), 1800);
  };

  const handleDownloadMarkdown = () => {
    const markdown = formatUnderstandingReportMarkdown(report);
    downloadTextFile(
      markdown,
      buildReportFilename(report.title, 'md'),
      'text/markdown;charset=utf-8'
    );
    onCopiedAction?.('Downloaded Understanding Report (.md)');
  };

  const handleDownloadJson = () => {
    const json = formatUnderstandingReportJson(report);
    downloadTextFile(
      json,
      buildReportFilename(report.title, 'json'),
      'application/json;charset=utf-8'
    );
    onCopiedAction?.('Downloaded Understanding Report (.json)');
  };

  return (
    <div id="understanding-report" className="briefly-fade-up flex flex-col gap-6">
      {/* Report Toolbar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                Source-Grounded Understanding Report
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
              Synthesizes your existing summary, analysis, and study session while separating
              verbatim source facts from AI interpretations, recommendations, and unestablished
              gaps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className={`briefly-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer ${
                copiedMarkdown
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {copiedMarkdown ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedMarkdown ? 'Copied Markdown' : 'Copy Markdown'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="briefly-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-violet-700" aria-hidden="true" />
              <span>Export .md</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="briefly-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              <span>Export .json</span>
            </button>
          </div>
        </div>

        {/* Summary & Key Topics */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Concise Document Summary
              </h3>
            </div>
            {report.summaryParagraphs.length > 0 ? (
              <div className="flex flex-col gap-2.5 text-sm text-slate-700 leading-relaxed">
                {report.summaryParagraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                No summary text is attached yet. Generate a summary on the Summarizer page to
                include it alongside this report.
              </p>
            )}
          </div>

          <div className="lg:col-span-4 flex flex-col gap-2 lg:pl-6 lg:border-l lg:border-slate-100">
            <h3 className="font-display text-sm font-semibold text-slate-900">Key Topics</h3>
            {report.topics.length > 0 ? (
              <ul className="flex flex-col gap-1.5 text-sm text-slate-700">
                {report.topics.map((topic, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-violet-700 font-semibold" aria-hidden="true">
                      •
                    </span>
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No core topics extracted.</p>
            )}
          </div>
        </div>
      </section>

      {/* 1. Facts Directly Supported by the Document */}
      <section
        aria-labelledby="report-supported-facts-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <h3
              id="report-supported-facts-heading"
              className="font-display text-base font-bold text-slate-900"
            >
              1. Facts Directly Supported by the Document
            </h3>
          </div>
          <span className="font-mono text-xs text-emerald-800 tabular-nums">
            {report.supportedFacts.length} verified{' '}
            {report.supportedFacts.length === 1 ? 'claim' : 'claims'}
          </span>
        </div>

        {report.supportedFacts.length === 0 ? (
          <p className="text-sm text-slate-600">
            No verbatim source-matched factual claims were verified for this document.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {report.supportedFacts.map((fact, idx) => (
              <li
                key={idx}
                className="flex flex-col gap-1.5 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0"
              >
                <p className="text-sm font-medium text-slate-900 leading-relaxed break-words">
                  {fact.statement}
                </p>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed rounded-lg bg-slate-50/80 border border-slate-200/80 px-3.5 py-2.5 break-words">
                  &ldquo;{fact.exactQuote}&rdquo;
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. AI-Generated Interpretations & 4. Uncertainties / Information Not Available */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <section
          aria-labelledby="report-interpretations-heading"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
              <h3
                id="report-interpretations-heading"
                className="font-display text-base font-bold text-slate-900"
              >
                2. AI-Generated Interpretations
              </h3>
            </div>
            <span className="text-xs font-medium text-slate-500">Synthesis, not verbatim quote</span>
          </div>

          {report.interpretations.length === 0 ? (
            <p className="text-sm text-slate-600">
              No separate interpretive commentary was generated beyond the verified facts above.
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5 text-sm text-slate-700 leading-relaxed">
              {report.interpretations.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-violet-700 font-semibold mt-0.5" aria-hidden="true">
                    •
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="report-gaps-heading"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <h3
                id="report-gaps-heading"
                className="font-display text-base font-bold text-slate-900"
              >
                4. Information Not Established by the Source
              </h3>
            </div>
            <span className="text-xs font-medium text-slate-500">Scope &amp; uncertainties</span>
          </div>

          {report.informationGaps.length === 0 ? (
            <p className="text-sm text-slate-600 leading-relaxed">
              No explicit source gaps were recorded for this entry. Click{' '}
              <span className="font-semibold text-slate-800">Refresh Analysis</span> to extract
              uncertainties and missing source details.
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5 text-sm text-slate-700 leading-relaxed">
              {report.informationGaps.map((gap, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <HelpCircle
                    className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{gap}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 3. Recommendations, Action Items & Decisions */}
      <section
        aria-labelledby="report-recommendations-heading"
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <h3
              id="report-recommendations-heading"
              className="font-display text-base font-bold text-slate-900"
            >
              3. Recommendations, Action Items &amp; Decisions
            </h3>
          </div>
          <span className="text-xs font-medium text-slate-500">Actionable takeaways</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Lightbulb className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Recommendations ({report.actions.recommendations.length})</span>
            </div>
            {report.actions.recommendations.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500">
                No recommendations identified in this document.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-sm text-slate-700 leading-relaxed">
                {report.actions.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-emerald-700 font-semibold" aria-hidden="true">
                      •
                    </span>
                    {renderGroundedItemText(rec)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <CheckSquare className="w-3.5 h-3.5 text-violet-700 shrink-0" aria-hidden="true" />
              <span>Action Items ({report.actions.tasks.length})</span>
            </div>
            {report.actions.tasks.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500">
                No specific action items identified in this document.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-sm text-slate-700 leading-relaxed">
                {report.actions.tasks.map((task, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-violet-700 font-semibold" aria-hidden="true">
                      •
                    </span>
                    {renderGroundedItemText(task)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Scale className="w-3.5 h-3.5 text-slate-700 shrink-0" aria-hidden="true" />
              <span>Important Decisions ({report.actions.decisions.length})</span>
            </div>
            {report.actions.decisions.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500">
                No key decisions identified in this document.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-sm text-slate-700 leading-relaxed">
                {report.actions.decisions.map((decision, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-slate-500 font-semibold" aria-hidden="true">
                      •
                    </span>
                    <span>{decision}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Study Materials Summary Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-violet-700 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
              Linked Study Materials
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 font-mono tabular-nums">
            {report.studyOverview.leftItemsCount + report.studyOverview.rightItemsCount} revision
            note items · {report.studyOverview.flashcardsCount} flashcards ·{' '}
            {report.studyOverview.quizCount} quiz questions ready
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToStudyMode}
          className="group briefly-btn-press w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-[40px] rounded-lg bg-violet-700 text-white text-xs sm:text-sm font-semibold hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <GraduationCap className="w-4 h-4" aria-hidden="true" />
          <span>Open Smart Study Mode</span>
          <ArrowRight
            className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </button>
      </section>
    </div>
  );
}
