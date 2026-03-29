# 🤖 Python AI & Media Worker

This stateless microservice is strictly responsible for heavy processing tasks: downloading YouTube media, extracting audio streams, executing speech-to-text algorithms, and providing data structures to the Bun Orchestrator. 

## 🛠️ Core Technology
- **Runtime**: `Python 3.10+`
- **API Engine**: `FastAPI` (launched with `uvicorn`)
- **Key Modules**: `faster-whisper`, `yt-dlp`, `youtube-transcript-api`

## 🗂️ Architectural Rules
1. **3-Layer Transcription Fallback** (in `youtube_transcript_service.py`):
   - Always prefer obtaining XML transcripts via `youtube-transcript-api` to avoid I/O blocking.
   - Fall back to passing `yt-dlp` subtitles.
   - Only execute `faster-whisper` ML decoding when absolute necessity arises or raw video ingestion lacks captions.
2. **Stateless Operation**: This worker has no DB connection. All required context (such as custom instructions) must be passed directly in the HTTP payload from Bun.
3. **Rigorous Typing**: Strict Type hinting is mandatory across the FastAPI endpoints and data contracts to prevent failure points.
4. **Emoji Logging Paradigm**: Operations inside `/services` heavily utilize emojis to generate scannable terminal logs for instant Docker-Compose stream debugging.

## 💻 Dev Environment
Execute within `apps/worker-py`:
- Install dependencies: `pip install -r requirements.txt`
- Run Server hot-reload mode: `uvicorn app.main:app --reload`
