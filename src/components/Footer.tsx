import { useInViewOnce } from '../utils/motion';

export function Footer() {
  const [footerRef, footerVisible] = useInViewOnce<HTMLElement>({
    threshold: 0.08,
    rootMargin: '0px 0px -12px 0px',
  });

  const stack = ['React', 'TypeScript', 'Express.js', 'Groq API', 'Server-Sent Events (SSE)'];

  return (
    <footer ref={footerRef} className="bg-slate-900 text-slate-300 border-t border-slate-800">
      <div
        data-visible={footerVisible}
        className="briefly-reveal max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-8 border-b border-slate-800">
          {/* Brand Summary */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="inline-flex items-center gap-2.5">
              <span
                className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-violet-300 flex items-center justify-center"
                aria-hidden="true"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="8" y1="13" x2="14" y2="13" />
                  <line x1="8" y1="17" x2="11" y2="17" />
                </svg>
              </span>
              <span className="font-display text-lg font-bold text-white">Briefly AI</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              AI-powered text intelligence workspace built for students, researchers, and
              professionals who need verified summaries and structured takeaways.
            </p>
          </div>

          {/* Product Links */}
          <div className="lg:col-span-2 flex flex-col gap-2.5">
            <h3 className="font-display text-xs font-semibold tracking-wider text-slate-400">
              Product
            </h3>
            <ul className="flex flex-col gap-2 text-sm">
              <li>
                <a
                  href="#home"
                  className="inline-block text-slate-300 hover:text-white hover:translate-x-0.5 transition-[color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded"
                >
                  Home
                </a>
              </li>
              <li>
                <a
                  href="#workspace"
                  className="inline-block text-slate-300 hover:text-white hover:translate-x-0.5 transition-[color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded"
                >
                  Workspace
                </a>
              </li>
              <li>
                <a
                  href="#how-it-works"
                  className="inline-block text-slate-300 hover:text-white hover:translate-x-0.5 transition-[color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded"
                >
                  How It Works
                </a>
              </li>
            </ul>
          </div>

          {/* Features Links */}
          <div className="lg:col-span-3 flex flex-col gap-2.5">
            <h3 className="font-display text-xs font-semibold tracking-wider text-slate-400">
              Features
            </h3>
            <ul className="flex flex-col gap-2 text-sm">
              <li>
                <a
                  href="#features"
                  className="inline-block text-slate-300 hover:text-white hover:translate-x-0.5 transition-[color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded"
                >
                  Real-Time Summarization
                </a>
              </li>
              <li>
                <a
                  href="#features"
                  className="inline-block text-slate-300 hover:text-white hover:translate-x-0.5 transition-[color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded"
                >
                  Insight Trace Verification
                </a>
              </li>
              <li>
                <a
                  href="#features"
                  className="inline-block text-slate-300 hover:text-white hover:translate-x-0.5 transition-[color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded"
                >
                  Actionable &amp; Study Modes
                </a>
              </li>
            </ul>
          </div>

          {/* Accurate Technology Stack */}
          <div className="lg:col-span-3 flex flex-col gap-2.5">
            <h3 className="font-display text-xs font-semibold tracking-wider text-slate-400">
              Technology
            </h3>
            <ul className="flex flex-wrap gap-x-3 gap-y-1.5 text-sm text-slate-300">
              {stack.map((tech, idx) => (
                <li key={tech} className="inline-flex items-center gap-3">
                  {idx > 0 && (
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <span>{tech}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
          <p>© 2026 Briefly AI. All rights reserved.</p>
          <p>Server-side Groq inference with live SSE streaming.</p>
        </div>
      </div>
    </footer>
  );
}
