# Per-User AI Provider Selection

## Context
Currently the AI system uses a global round-robin strategy between free providers (Groq, Cerebras). Gemini was recently added as a system-level provider. Users need the ability to choose between free AI (round-robin) or Google Gemini with their own API key, and select which Gemini model to use.

## Objective
Allow each user to:
1. Use free AI by default (Groq/Cerebras round-robin)
2. Optionally connect Google Gemini with their own API key
3. Choose a Gemini model (free or paid) from the dashboard
4. Generate summaries using their selected provider/model

## Expected Flow
1. User registers and enters dashboard → free mode active by default
2. User sees an AI provider selector card on dashboard
3. Toggle to "Google Gemini" → prompted for API key
4. Key validated → model selector appears with popular models
5. Summaries generated using the user's Gemini config

## Implementation Plan

### Phase 1: Backend - Gemini Integration Service
- [x] Create `user-gemini-service.ts` following Notion integration pattern
- [x] Store encrypted Gemini API key in `user_integrations` (provider: 'gemini')
- [x] Store selected model in `config` JSON field
- [x] Validate key by making test API call to Gemini
- [x] Cache per-user Gemini config with TTL

### Phase 2: Backend - API Routes
- [x] `POST /integrations/gemini` — connect (apiKey + model)
- [x] `GET /integrations/gemini` — status + current model
- [x] `PUT /integrations/gemini` — update model selection
- [x] `DELETE /integrations/gemini` — disconnect (revert to free)
- [x] `POST /integrations/gemini/test` — validate API key
- [x] `GET /integrations/gemini/models` — list available models

### Phase 3: Backend - Per-User AI Selection
- [x] Modify `summarize()` and `streamSummarize()` to accept userId
- [x] Check user's Gemini integration status
- [x] If connected: use user's own Gemini API key + selected model
- [x] If not connected: use free round-robin (Groq/Cerebras)
- [x] Fallback to free if user's Gemini key fails

### Phase 4: Frontend - AI Config Card
- [x] Create `AiProviderCard` component for dashboard
- [x] Toggle between "Free" and "Google Gemini"
- [x] API key input field with validation
- [x] Model dropdown selector (free and paid options)
- [x] Status indicators (connected/disconnected)

### Phase 5: Integration & Testing
- [x] Add AiProviderCard to dashboard page
- [x] E2E test: full flow from free → connect Gemini → select model → generate

## Gemini Models Available
| Model | Tier | Best For |
|-------|------|----------|
| gemini-2.0-flash | Free | Fast, general purpose |
| gemini-2.5-flash | Free | Latest flash, good balance |
| gemini-2.5-flash-lite | Free | Lightweight, fastest |
| gemini-3.1-flash-lite-preview | Free | Newest, experimental |
| gemini-2.5-pro | Paid | Best quality |
| gemini-3.1-pro-preview | Paid | Cutting edge |

## Status
🚧 In Progress
