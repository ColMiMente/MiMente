import { cn } from "@/lib/utils";
import type { StreamPhase } from "@/hooks/useStreamingChat";

interface ThinkingIndicatorProps {
  className?: string;
  text?: string;
}

export function ThinkingIndicator({
  className,
  text = "Pensando...",
}: ThinkingIndicatorProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      {/* Animated Dots */}
      <div className="flex items-center gap-1">
        <span
          className="w-2 h-2 bg-linear-to-br from-primary-400 to-primary-600 rounded-full animate-bounce shadow-lg shadow-primary-500/30"
          style={{ animationDelay: "0ms", animationDuration: "600ms" }}
        />
        <span
          className="w-2 h-2 bg-linear-to-br from-primary-400 to-primary-600 rounded-full animate-bounce shadow-lg shadow-primary-500/30"
          style={{ animationDelay: "150ms", animationDuration: "600ms" }}
        />
        <span
          className="w-2 h-2 bg-linear-to-br from-primary-400 to-primary-600 rounded-full animate-bounce shadow-lg shadow-primary-500/30"
          style={{ animationDelay: "300ms", animationDuration: "600ms" }}
        />
      </div>

      {/* Text with subtle animation */}
      <span className="text-sm text-dark-400 animate-pulse">{text}</span>
    </div>
  );
}

export function StreamingCursor() {
  return (
    <span
      className={cn(
        "inline-block w-0.5 h-5 ml-0.5 align-middle rounded-full",
        "bg-linear-to-b from-primary-400 to-primary-600",
        "animate-pulse shadow-lg shadow-primary-500/50"
      )}
    />
  );
}

interface LoadingDotsProps {
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function LoadingDots({ className, size = "md" }: LoadingDotsProps) {
  const sizeClasses = {
    sm: "w-1.5 h-1.5",
    md: "w-2 h-2",
    lg: "w-2.5 h-2.5",
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      {[0, 150, 300].map((delay, i) => (
        <span
          key={i}
          className={cn(
            sizeClasses[size],
            "bg-current rounded-full animate-bounce"
          )}
          style={{ animationDelay: `${delay}ms`, animationDuration: "600ms" }}
        />
      ))}
    </div>
  );
}

interface TypingIndicatorProps {
  className?: string;
  name?: string;
}

export function TypingIndicator({
  className,
  name = "Mi Mente Online",
}: TypingIndicatorProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 px-4 py-3 rounded-2xl",
        "bg-dark-800/50 border border-dark-700/50",
        "max-w-fit animate-fade-in",
        className
      )}
    >
      <div className="flex items-center gap-1">
        <span
          className="w-2 h-2 bg-primary-400 rounded-full animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <span
          className="w-2 h-2 bg-primary-400 rounded-full animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <span
          className="w-2 h-2 bg-primary-400 rounded-full animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </div>
      <span className="text-xs text-dark-500">{name} está escribiendo</span>
    </div>
  );
}

// ─── Search Progress Indicator ───────────────────────────────────────────────

interface SearchStep {
  id: string;
  label: string;
  activeLabel: string;
  doneLabel: (sources?: number) => string;
}

const DIRECT_STEPS: SearchStep[] = [
  {
    id: "search",
    label: "Buscando en tus notas",
    activeLabel: "Buscando en tus notas...",
    doneLabel: (n) => `${n ?? 0} fuentes encontradas`,
  },
  {
    id: "context",
    label: "Preparando el contexto",
    activeLabel: "Preparando el contexto...",
    doneLabel: () => "Contexto listo",
  },
  {
    id: "generate",
    label: "Generando respuesta",
    activeLabel: "Generando respuesta...",
    doneLabel: () => "Respuesta lista",
  },
];

const SEMANTIC_STEPS: SearchStep[] = [
  {
    id: "search",
    label: "Buscando fragmentos relevantes",
    activeLabel: "Buscando fragmentos relevantes...",
    doneLabel: (n) => `${n ?? 0} fragmentos encontrados`,
  },
  {
    id: "generate",
    label: "Generando respuesta",
    activeLabel: "Generando respuesta...",
    doneLabel: () => "Respuesta lista",
  },
];

function phaseToStepIndex(phase: NonNullable<StreamPhase>, isDirect: boolean): number {
  if (isDirect) {
    if (phase === "searching") return 0;
    if (phase === "found") return 1;
    return 2; // generating
  } else {
    if (phase === "searching") return 0;
    return 1; // found or generating
  }
}

interface SearchProgressIndicatorProps {
  phase: NonNullable<StreamPhase>;
  sourcesCount?: number;
  useSemantic?: boolean;
  sources?: Array<{ id: string; title: string }>;
  className?: string;
}

export function SearchProgressIndicator({
  phase,
  sourcesCount = 0,
  useSemantic = false,
  sources = [],
  className,
}: SearchProgressIndicatorProps) {
  const steps = useSemantic ? SEMANTIC_STEPS : DIRECT_STEPS;
  const activeIndex = phaseToStepIndex(phase, !useSemantic);

  return (
    <div className={cn("space-y-3 animate-fade-in", className)}>
      {/* Steps timeline */}
      <div className="space-y-2">
        {steps.map((step, i) => {
          const isDone = i < activeIndex;
          const isActive = i === activeIndex;
          const isPending = i > activeIndex;

          return (
            <div key={step.id} className="flex items-start gap-3">
              {/* Step icon */}
              <div className="flex flex-col items-center mt-0.5 shrink-0">
                <div
                  className={cn(
                    "w-5 h-5 rounded-full flex items-center justify-center transition-all duration-500 shrink-0",
                    isDone && "bg-emerald-500/20 border border-emerald-500/50",
                    isActive && "bg-primary-500/20 border border-primary-500/60 shadow-sm shadow-primary-500/30",
                    isPending && "bg-dark-800 border border-dark-700"
                  )}
                >
                  {isDone ? (
                    <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : isActive ? (
                    <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-dark-600" />
                  )}
                </div>
                {/* Connector line */}
                {i < steps.length - 1 && (
                  <div
                    className={cn(
                      "w-px mt-1 transition-all duration-700",
                      isDone ? "h-4 bg-emerald-500/40" : "h-4 bg-dark-700"
                    )}
                  />
                )}
              </div>

              {/* Step label */}
              <div className="flex-1 pb-1 min-w-0">
                <span
                  className={cn(
                    "text-sm leading-tight transition-colors duration-300",
                    isDone && "text-emerald-400",
                    isActive && "text-dark-200 font-medium",
                    isPending && "text-dark-600"
                  )}
                >
                  {isDone
                    ? step.doneLabel(sourcesCount)
                    : isActive
                      ? step.activeLabel
                      : step.label}
                </span>

                {/* Animated bar for active step */}
                {isActive && (
                  <div className="mt-1.5 h-0.5 rounded-full bg-dark-800 overflow-hidden w-32 relative">
                    <div className="absolute inset-0 bg-linear-to-r from-transparent via-primary-500 to-transparent bg-size-[200%_100%] animate-[shimmer_1.5s_ease-in-out_infinite]" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Source previews when found */}
      {(phase === "found" || phase === "generating") && sources.length > 0 && (() => {
        const unique = Array.from(new Map(sources.map(s => [s.id, s])).values());
        return (
          <div className="ml-8 flex flex-wrap gap-1.5 animate-fade-in">
            {unique.slice(0, 3).map((src) => (
              <span
                key={src.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-dark-800/80 border border-dark-700/60 text-dark-400 max-w-45 truncate"
              >
                <span className="text-[10px]">📄</span>
                <span className="truncate">{src.title}</span>
              </span>
            ))}
            {unique.length > 3 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] bg-dark-800/80 border border-dark-700/60 text-dark-500">
                +{unique.length - 3} más
              </span>
            )}
          </div>
        );
      })()}
    </div>
  );
}
