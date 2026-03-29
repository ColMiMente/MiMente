/**
 * PromptInput Component
 * Input para instrucciones personalizadas a la IA
 */

import { useState } from 'react';
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils";


interface PromptInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

const PROMPT_SUGGESTIONS = [
  'Céntrate en los puntos técnicos y omite las bromas',
  'Resume en formato bullet points',
  'Extrae las lecciones principales para aplicar',
  'Incluye ejemplos de código si los hay',
  'Hazlo simple, para alguien que empieza',
];

export function PromptInput({ value, onChange, disabled = false }: PromptInputProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const handleSuggestionClick = (suggestion: string) => {
    onChange(suggestion);
  };

  return (
    <div className="space-y-2">
      {/* Header collapsible */}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 text-dark-400 hover:text-dark-200 p-0 h-auto sm:h-auto min-h-[44px] sm:min-h-0 hover:bg-transparent w-full justify-start"
        disabled={disabled}
      >
        <svg
          className={`w-5 h-5 sm:w-4 sm:h-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        <span className="font-semibold text-sm sm:text-base">✨ Instrucciones para la IA (opcional)</span>
      </Button>

      {/* Content */}
      {isExpanded && (
        <div className="space-y-4 pl-0 sm:pl-6 animate-in fade-in slide-in-from-top-1 duration-200">
          {/* Textarea */}
          <Textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Ej: Céntrate en los aspectos prácticos, incluye ejemplos..."
            disabled={disabled}
            rows={3}
            className={cn(
              "text-base sm:text-sm resize-y min-h-[100px] sm:min-h-[80px] bg-dark-800/30 border-dark-700",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          />

          {/* Suggestions */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-dark-500 uppercase tracking-wider">Sugerencias rápidas:</p>
            <div className="flex flex-wrap gap-3 sm:gap-2">
              {PROMPT_SUGGESTIONS.map((suggestion, i) => (
                <Button
                  key={i}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSuggestionClick(suggestion)}
                  disabled={disabled}
                  className="min-h-[40px] sm:min-h-0 h-auto sm:h-8 text-xs bg-dark-800/50 border-dark-700 hover:bg-dark-700 hover:border-primary-500/50 text-dark-300 px-4 sm:px-3 rounded-lg transition-all"
                >
                  {suggestion.length > 40 ? suggestion.slice(0, 40) + '...' : suggestion}
                </Button>
              ))}
            </div>
          </div>

          {/* Help text */}
          <div className="flex items-start gap-2 p-3 rounded-lg bg-primary-500/5 border border-primary-500/10">
            <span className="text-sm">💡</span>
            <p className="text-xs text-dark-400 leading-relaxed">
              Estas instrucciones se añadirán al prompt del sistema cuando la IA genere el resumen. No olvides ser específico para obtener mejores resultados.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
