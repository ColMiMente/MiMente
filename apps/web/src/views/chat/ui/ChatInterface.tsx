import { useState, useEffect } from "react";
import type { AppSetting } from "@/types";
import { apiFetch } from "@/lib/api-client";
import { useAuth } from "@views/auth";
import { CategorySelector, useCategories } from "@views/categories";
import { useStreamingChat } from "@/hooks/useStreamingChat";
import { ChatMessages } from "./chat/ChatMessages";
import { ChatInput } from "./chat/ChatInput";
import { ChatHeader } from "./chat/ChatHeader";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: {
    id: string;
    title: string;
    url?: string;
    notionUrl?: string;
    jobId?: string;
    jobHref?: string;
    category?: string;
    similarity?: number;
    excerpt?: string;
    excerpts?: string[];
  }[];
  metadata?: {
    tokensUsed?: number;
    provider?: string;
    processingTimeMs?: number;
    searchMethod?: "semantic" | "notion_direct";
    chunksRetrieved?: number;
    pagesUsed?: number;
    chunksUsed?: number;
    method?: "semantic" | "notion_direct";
  };
}

interface Category {
  id: string;
  name: string;
  parent_id: string | null;
}

const DEFAULT_SEMANTIC_THRESHOLD = 0.2;
const LEGACY_STRICT_THRESHOLD = 0.8;

function normalizeSemanticThreshold(value: number | null | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return DEFAULT_SEMANTIC_THRESHOLD;
  }

  if (value === LEGACY_STRICT_THRESHOLD) {
    return DEFAULT_SEMANTIC_THRESHOLD;
  }

  return Math.min(0.9, Math.max(0.1, value));
}

export function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([]);
  const [useSemanticSearch, setUseSemanticSearch] = useState(true);
  const [threshold, setThreshold] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("semanticThreshold");
      return normalizeSemanticThreshold(saved ? parseFloat(saved) : DEFAULT_SEMANTIC_THRESHOLD);
    }
    return DEFAULT_SEMANTIC_THRESHOLD;
  });
  const [showThresholdSlider, setShowThresholdSlider] = useState(false);

  // Use centralized auth hook instead of local auth state
  // Use isReady which is more reliable than isLoading for checking if auth is initialized
  const { isAuthenticated, userId, isReady: isAuthReady } = useAuth();

  // Use centralized categories hook with caching
  // Only fetch when auth is ready AND user is authenticated
  const { categories } = useCategories({
    autoFetch: isAuthReady && isAuthenticated
  });

  useEffect(() => {
    const fetchSettings = async () => {
      if (typeof window !== "undefined") {
        try {
          const savedThreshold = localStorage.getItem("semanticThreshold");

          if (savedThreshold && normalizeSemanticThreshold(parseFloat(savedThreshold)) !== DEFAULT_SEMANTIC_THRESHOLD) {
            return;
          }

          const res = await apiFetch('/settings');
          const data = await res.json();
          const setting = data.settings?.find(
            (s: AppSetting) => s.key === "search.default_threshold"
          );
          if (setting) setThreshold(normalizeSemanticThreshold(Number(setting.value)));
        } catch (e) {
          // Ignore errors
        }
      }
    };
    fetchSettings();
  }, []);

  const {
    startStream,
    isStreaming,
    streamedContent,
    sources,
    metadata,
    error: streamError,
    streamPhase,
    reset: resetStream,
  } = useStreamingChat({
    useSemantic: useSemanticSearch,
    threshold,
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("semanticThreshold", String(threshold));
    }
  }, [threshold]);

  useEffect(() => {
    if (!isStreaming && streamedContent) {
      const assistantMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: streamedContent,
        sources: sources,
        metadata: metadata || undefined,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      resetStream();
    } else if (!isStreaming && streamError) {
      const errorMessage: Message = {
        id: Date.now().toString(),
        role: "assistant",
        content: `❌ Error: ${streamError}`,
      };
      setMessages((prev) => [...prev, errorMessage]);
      resetStream();
    }
  }, [isStreaming, streamedContent, sources, metadata, streamError, resetStream]);

  const handleSubmit = (input: string) => {
    if (!input.trim() || isStreaming) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
    };

    setMessages((prev) => [...prev, userMessage]);

    const categoryId = selectedCategories.length > 0 ? selectedCategories[0].id : undefined;
    startStream(input, categoryId, threshold);
  };

  const clearChat = () => {
    setMessages([]);
    resetStream();
  };

  return (
    <div
      className={cn(
        "flex flex-col",
        "h-[calc(100dvh-8rem)] lg:h-[calc(100dvh-10rem)]",
        "min-h-[400px] md:min-h-[500px]",
        "bg-dark-950/50 backdrop-blur-xl",
        "rounded-2xl border border-dark-800/50",
        "shadow-2xl shadow-dark-950/50",
        "overflow-hidden"
      )}
    >
      {/* Header */}
      <ChatHeader
        useSemanticSearch={useSemanticSearch}
        onToggleSemantic={() => setUseSemanticSearch(!useSemanticSearch)}
        threshold={threshold}
        onThresholdChange={setThreshold}
        showThresholdSlider={showThresholdSlider}
        onToggleThresholdSlider={() => setShowThresholdSlider(!showThresholdSlider)}
        onClearChat={clearChat}
        hasMessages={messages.length > 0}
        categorySelector={
          <CategorySelector
            categories={categories}
            selected={selectedCategories}
            onSelect={setSelectedCategories}
            multiple={true}
          />
        }
      />

      {/* Messages */}
      <ChatMessages
        messages={messages}
        isStreaming={isStreaming}
        streamingContent={streamedContent}
        streamingSources={sources}
        streamPhase={streamPhase}
        useSemantic={useSemanticSearch}
        onSuggestionSelect={handleSubmit}
        className="flex-1"
      />

      {/* Error Display */}
      {streamError && !isStreaming && messages.length === 0 && (
        <div className="mx-4 mb-4">
          <div
            className={cn(
              "p-4 rounded-xl",
              "bg-red-500/10 border border-red-500/20",
              "text-sm text-red-400"
            )}
          >
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center flex-shrink-0">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <div>
                <p className="font-medium">Error de conexión</p>
                <p className="text-xs text-red-400/70 mt-1">{streamError}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Input */}
      <ChatInput
        onSubmit={handleSubmit}
        isLoading={isStreaming}
        disabled={isAuthReady && !isAuthenticated}
        placeholder={
          !isAuthReady
            ? "Cargando..."
            : isAuthenticated
              ? "Pregunta sobre tus notas..."
              : "Inicia sesión para chatear"
        }
      />
    </div>
  );
}
