# Assumptions

## Technical Constraints

### YouTube Transcription
- **Most videos have subtitles** — Either manual or auto-generated
- **Subtitles are accurate enough** — For summarization purposes
- **Whisper fallback works** — When no subtitles available

### Notion Integration
- **Single Notion workspace per user** — No multi-workspace support
- **Notion database exists** — User has created the Mi Mente Online database
- **API access available** — Notion API integration enabled

### AI Providers
- **Groq/Cerebras availability** — Free tier sufficient for development
- **Rate limiting acceptable** — No real-time processing of hundreds of videos
- **Embedding quality** — Cohere/OpenAI embeddings are sufficient for RAG

## Known Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| YouTube blocks scraping | High | Use cookies; fallback to Whisper |
| Notion API rate limits | Medium | Queue system; retry logic |
| Supabase vector limits | Low | pgvector supports 2000+ dimensions |
| LLM hallucination | Medium | RAG always grounded in source content |

## Unknowns

1. **Long-video transcription** — May timeout on 2+ hour videos
2. **Multi-speaker accuracy** — Whisper may struggle with overlapping speech
3. **Category hierarchy depth** — How deeply should categories be nested?

## Dependencies

### External Services
- **Supabase** — PostgreSQL + pgvector (managed)
- **Notion** — Knowledge base storage
- **Groq/Cerebras** — LLM inference
- **YouTube** — Content source (third-party)

### Internal Services
- **api-bun** — Must be running for web to function
- **worker-py** — Must be running for transcription to work
- **web** — Astro frontend (can be static after build)

## Limitations

### Current
- Single-user only (no multi-tenant support)
- YouTube only (no TikTok, podcasts, etc.)
- Spanish and English primarily (other languages may work)
- Notion as sole knowledge output (no alternatives yet)

### Future
- See [Blueprint.md](./blueprint.md#planned)
