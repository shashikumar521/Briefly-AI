export const BRIEFLY_LOGO_FULL_SRC = '/src/assets/brand/briefly-logo-full.png';
export const BRIEFLY_LOGO_MARK_SRC = '/src/assets/brand/briefly-logo-mark.png';

type LogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'hero';

interface BrieflyLogoMarkProps {
  size?: Exclude<LogoSize, 'hero'>;
  surface?: 'light' | 'dark';
  animated?: boolean;
  processing?: boolean;
  className?: string;
  alt?: string;
}

const MARK_SIZE_CLASSES: Record<Exclude<LogoSize, 'hero'>, string> = {
  xs: 'w-6 h-6 p-0.5 rounded-md',
  sm: 'w-8 h-8 sm:w-9 sm:h-9 p-0.5 rounded-lg',
  md: 'w-10 h-10 p-1 rounded-xl',
  lg: 'w-12 h-12 p-1.5 rounded-xl',
};

/**
 * Official Briefly AI flowing-B + lightning symbol mark.
 * Uses the exact supplied original artwork without redrawing, distorting, or rotating it.
 */
export function BrieflyLogoMark({
  size = 'sm',
  surface = 'light',
  animated = false,
  processing = false,
  className = '',
  alt = '',
}: BrieflyLogoMarkProps) {
  const isDecorative = alt === '';
  const frameClass =
    surface === 'dark'
      ? 'bg-white/95 ring-1 ring-white/25 shadow-xs'
      : processing
        ? 'bg-white ring-1 ring-violet-200/90 shadow-xs'
        : 'bg-transparent';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${MARK_SIZE_CLASSES[size]} ${frameClass} ${
        animated ? 'briefly-logo-hover' : ''
      } ${className}`}
      aria-hidden={isDecorative ? true : undefined}
    >
      {/* Subtle blue-purple aura inspired by the logo's gradient & lightning bolt */}
      {(animated || processing) && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 rounded-xl ${
            processing ? 'briefly-logo-processing-ring' : 'briefly-logo-aura'
          }`}
        />
      )}

      <img
        src={BRIEFLY_LOGO_MARK_SRC}
        alt={alt}
        width={400}
        height={400}
        decoding="async"
        referrerPolicy="no-referrer"
        className={`relative z-10 w-full h-full object-contain ${
          processing ? 'briefly-logo-processing-img' : ''
        }`}
      />
    </span>
  );
}

interface BrieflyLogoFullProps {
  className?: string;
  animated?: boolean;
}

/**
 * Full official Briefly AI lockup (symbol + wordmark) for primary brand showcase on Home.
 * Preserves exact 616:544 aspect ratio and original artwork without stretching or wobbling.
 */
export function BrieflyLogoFull({ className = '', animated = true }: BrieflyLogoFullProps) {
  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${
        animated ? 'briefly-logo-enter' : ''
      } ${className}`}
    >
      {/* Soft blue-purple energy glow behind the symbol area */}
      {animated && (
        <span
          aria-hidden="true"
          className="briefly-logo-hero-glow pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 w-[72%] h-[56%] rounded-full blur-2xl"
        />
      )}
      {/* Restrained localized energy pulse aligned with the lightning bolt on the right */}
      {animated && (
        <span
          aria-hidden="true"
          className="briefly-bolt-pulse pointer-events-none absolute top-[22%] right-[16%] w-[26%] h-[36%] rounded-full blur-lg"
        />
      )}

      <img
        src={BRIEFLY_LOGO_FULL_SRC}
        alt="Briefly AI"
        width={616}
        height={544}
        decoding="async"
        fetchPriority="high"
        referrerPolicy="no-referrer"
        className="relative z-10 w-28 sm:w-32 lg:w-36 h-auto aspect-[616/544] object-contain briefly-logo-hover"
      />
    </div>
  );
}
