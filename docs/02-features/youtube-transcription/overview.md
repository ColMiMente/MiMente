# YouTube Transcription System

Mi Mente Online uses a **3-layer fallback architecture** to maximize transcription success rate while minimizing costs.

## Architecture Overview

```
URL Input
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│  Layer 1: youtube_transcript_api (Fast & Free)             │
│  ─────────────────────────────────────────────────────────  │
│  • Direct API calls to YouTube's transcript service         │
│  • Best for: Videos with manual or auto-generated captions  │
│  • Speed: ~1-2 seconds                                    │
│  • Cost: Free                                             │
└─────────────────────────────────────────────────────────────┘
    │ (Fallback if no transcript found)
    ▼
┌─────────────────────────────────────────────────────────────┐
│  Layer 2: yt-dlp Subtitles (Robust Fallback)              │
│  ─────────────────────────────────────────────────────────  │
│  • Downloads subtitles without video                        │
│  • Best for: Videos with hardcoded/subtle captions          │
│  • Speed: ~5-10 seconds                                   │
│  • Cost: Free                                             │
└─────────────────────────────────────────────────────────────┘
    │ (Fallback if no subtitles)
    ▼
┌─────────────────────────────────────────────────────────────┐
│  Layer 3: Faster-Whisper (Last Resort)                    │
│  ─────────────────────────────────────────────────────────  │
│  • Audio download + ML transcription                       │
│  • Best for: Videos without any captions                   │
│  • Speed: ~30-60 seconds per minute of audio              │
│  • Cost: Local compute (no API)                            │
└─────────────────────────────────────────────────────────────┘
    │
    ▼
Transcription Result (text + segments with timestamps)
```

## Services

### 1. YoutubeTranscriptService
**Location**: `apps/worker-py/app/services/youtube_transcript_service.py`

Handles Layers 1 and 2:
- `get_transcript()` — Main entry point with fallback logic
- `_fetch_with_transcript_api()` — Layer 1 implementation
- `_fetch_with_ytdlp()` — Layer 2 implementation
- `extract_video_id()` — Parse YouTube URLs

### 2. YoutubeDownloader
**Location**: `apps/worker-py/app/services/youtube_downloader.py`

Handles Layer 3 audio download:
- `download_audio()` — Download audio to temp file
- `get_video_info()` — Fetch video metadata
- `cleanup()` — Remove temp files

### 3. WhisperTranscriber
**Location**: `apps/worker-py/app/services/whisper_transcriber.py`

Handles Layer 3 transcription:
- `transcribe()` — ML transcription with timestamps
- Uses `faster-whisper` for speed

## Configuration

### Cookie File
Located at `/app/cookies/cookies.txt` in the worker container.

Required for:
- Age-restricted videos
- Region-blocked content
- Private videos (if accessible)

### Language Preferences
Default order: `['es', 'en', 'es-419', 'en-US']`

Configurable per-request via `language` parameter.

## API Reference

### Worker Endpoints

#### `POST /transcribe`
Main transcription endpoint with automatic fallback.

```json
{
  "url": "https://www.youtube.com/watch?v=...",
  "platform": "youtube",
  "language": "es",       // optional, auto-detect if null
  "include_timestamps": true
}
```

Response:
```json
{
  "success": true,
  "text": "Full transcription...",
  "segments": [
    {"start": 0.0, "end": 5.5, "text": "Hello..."},
    {"start": 5.5, "end": 12.3, "text": "Welcome..."}
  ],
  "language": "es",
  "duration": 1234.5,
  "word_count": 1234,
  "video_info": {"id": "...", "title": "...", "duration": 1234},
  "processing_time": 2.34,
  "method": "youtube-native"  // or "whisper-base"
}
```

#### `POST /video/info`
Get video metadata without downloading.

```json
{
  "url": "https://www.youtube.com/watch?v=..."
}
```

#### `POST /model/load`
Pre-load Whisper model to reduce first-request latency.

## Troubleshooting

See [troubleshooting.md](./troubleshooting.md) for common issues.

## Flow Diagram

```
Client Request
     │
     ▼
Check: YouTube URL?
     │
     ├── No → Error: Unsupported platform
     │
     └── Yes → Layer 1: youtube_transcript_api
                    │
                    ├── Success → Return result
                    │
                    └── No transcript → Layer 2: yt-dlp subtitles
                                          │
                                          ├── Success → Return result
                                          │
                                          └── No subtitles → Layer 3: Whisper
                                                                │
                                                                ├── Success → Return result
                                                                │
                                                                └── Error → Return error
```
