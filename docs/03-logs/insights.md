# Insights

## Key Learnings

### 1. Fallback Chains are Essential
YouTube's content is heterogeneous. A single transcription method won't work for all videos. The 3-layer approach ensures >90% success rate.

### 2. SSE > Polling for Streaming
Server-Sent Events provide a simpler, more efficient way to stream real-time updates compared to HTTP polling.

### 3. Clean Architecture Pays Off
Separating domain/application/infrastructure made it much easier to:
- Test business logic
- Debug issues
- Add new features (like job queue)

### 4. Notion as Knowledge Output
Storing processed content in Notion provides:
- Offline access
- Rich formatting
- Easy sharing
- Full-text search

## Gotchas

### Cookie File Location
Must be at `/app/cookies/cookies.txt` inside the Docker container, not the host filesystem.

### Environment Variables at Build Time
Astro's PUBLIC_* variables must be set at build time, not runtime. This is a Docker limitation.

### Supabase Connection Pooling
Use the pooler endpoint (`pooler.supabase.com`) for serverless environments to avoid connection limits.

## Future Considerations

- Consider adding a Redis cache layer for embeddings
- May need to implement webhook-based Notion sync instead of polling
- Whisper model selection could be dynamic based on audio length
