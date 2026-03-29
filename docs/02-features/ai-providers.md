# Multi-Provider AI Architecture

## Context
Mi Mente Online relies heavily on LLMs to summarize transcripts, suggest tags for Notion, and operate the Semantic Chat (`/ask`). A static, hardcoded AI configuration was deprecated in favor of a Multi-Provider Strategy (Gemini, Groq, Cerebras) defined via User Preferences.

## Provider Logic

1. **System vs User LLMs**: `system_settings` defines fallback/default fast-inference keys (like a global Groq API key). Meanwhile, users configure their preferred providers (such as their personal Gemini key) internally in `user_settings` or `user_integrations`.
2. **AI Client Factory**: The `/infrastructure/ai-client.ts` layer abstracts calls like `generateSummary(transcript)` or `reSummarizeJob(job, instruction)`. It inspects the `user_id` context to define the target Endpoint dynamically.
3. **Fallback Mechanism**: To guarantee stability during video ingestions, the architecture allows routing to secondary providers (e.g., Groq) if the primary per-user provider (e.g., Gemini) reaches quota limits.

## Use Case: Jobs Resummarize AI

In the **Jobs Editor** (`/jobs/:id`), when a user views a draft, they are presented with an AI instruction field ("e.g., Generate a 5 bullet-point summary focusing on SEO").
Upon action:
- `POST /jobs/:id/resummarize` fires.
- The backend fetches the raw transcript from Supabase `processing_jobs`.
- It streams the prompt to the preferred dynamic AI provider along with the instruction.
- A new `summary_markdown` and `ai_tags` are generated and patched in the Job draft without triggering Notion saves yet. No full page reload is executed in the UI.

## Use Case: Research Summaries from Dashboard Topic Prompt

Users can switch Dashboard creation mode to Research and submit:
- `topic` (required)
- `customPrompt` (optional)

Flow:
- `POST /jobs/research` creates a queued research job.
- The backend aggregates documentary sources from Crossref, OpenAlex, and Wikipedia.
- AI generation uses `ai.prompt.research` as the base instruction policy.
- The result (`summary_markdown`, `key_points`, `ai_tags`) is stored as a ready job.
- The user edits the result in the same `/jobs/:id` editor workflow.

Prompt behavior:
- `ai.prompt.research` defines the baseline research behavior (precision, references, uncertainty handling).
- `customPrompt` is appended as an extra instruction for that specific job.
