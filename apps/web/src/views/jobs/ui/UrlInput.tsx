import { useState } from 'react';
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";


interface UrlInputProps {
  onSubmit: (url: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
  disabledLabel?: string;
}

export function UrlInput({ onSubmit, isLoading = false, disabled = false, disabledLabel }: UrlInputProps) {
  const [url, setUrl] = useState('');
  const [isValid, setIsValid] = useState<boolean | null>(null);

  const validateUrl = (value: string) => {
    const youtubePattern = /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)/;
    return youtubePattern.test(value);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setUrl(value);
    setIsValid(value.length > 0 ? validateUrl(value) : null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url && isValid && !isLoading && !disabled) {
      onSubmit(url);
    }
  };

  const getPlatformIcon = () => {
    if (url.includes('youtube') || url.includes('youtu.be')) {
      return (
        <svg className="w-5 h-5 text-red-500" viewBox="0 0 24 24" fill="currentColor">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    }
    return (
      <svg className="w-5 h-5 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
      </svg>
    );
  };

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="flex flex-col sm:relative gap-4 sm:gap-0">
        {/* Input container */}
        <div className="relative flex-1">
          {/* Platform icon */}
          <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-10">
            {getPlatformIcon()}
          </div>

          <Input
            type="url"
            value={url}
            onChange={handleChange}
            placeholder="Pega un link de YouTube..."
            disabled={disabled || isLoading}
            className={cn(
              "pl-12 pr-4 sm:pr-32 py-6 text-lg rounded-xl transition-all",
              isValid === false ? "border-red-500/50 focus-visible:ring-red-500/50" :
                isValid === true ? "border-emerald-500/50 focus-visible:ring-emerald-500/50" : ""
            )}
          />
        </div>

        {/* Submit button */}
        <div className="sm:absolute sm:right-2 sm:top-1/2 sm:-translate-y-1/2">
          <Button
            type="submit"
            disabled={!isValid || isLoading || disabled}
            className={cn(
              "w-full sm:w-auto font-medium transition-all duration-300 py-6 sm:py-2",
              isValid && !isLoading && !disabled
                ? "bg-gradient-to-r from-primary-600 to-primary-500 shadow-lg hover:shadow-xl hover:shadow-primary-500/30 font-bold"
                : ""
            )}
          >
            {isLoading ? (
              <div className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Procesando...</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>{disabled && disabledLabel ? disabledLabel : 'Procesar'}</span>
              </div>
            )}
          </Button>
        </div>
      </div>

      {/* Validation message */}
      {isValid === false && url.length > 0 && (
        <p className="mt-2 text-sm text-red-400 flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          URL no valida. Ingresa un link de YouTube.
        </p>
      )}
    </form>
  );
}
