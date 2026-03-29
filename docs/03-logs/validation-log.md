# Validation Log

## 2026-03-28: Gemini Quota & Prompt Validation

### Runtime Validation (Playwright + API)

| Check | Result | Status |
|------|--------|--------|
| Gemini mode active in Dashboard and Job Editor cards | Gemini connected and active | ✅ Pass |
| Free quota before `/api/ai/test` in Gemini mode | `used=0, remaining=10` | ✅ Pass |
| Free quota after `/api/ai/test` in Gemini mode | `used=0, remaining=10` | ✅ Pass |
| Job editor resummarize under Gemini mode | Resummary completed successfully | ✅ Pass |
| Backend logs for per-user Gemini path | `Per-User Gemini` routing entries present | ✅ Pass |

### Notes
- Validation confirmed no free quota increase in the exercised Gemini flows.
- Summary outputs remained structured and professional after prompt composition refactor.

## Test Results

### YouTube Transcription

| Test Case | URL | Expected | Actual | Status |
|-----------|-----|---------|--------|--------|
| Standard video with captions | Various | Transcription | ✓ | ✅ Pass |
| Auto-generated captions | Various | Transcription | ✓ | ✅ Pass |
| No captions | Various | Whisper fallback | ✓ | ✅ Pass |
| Invalid URL | - | Error message | ✓ | ✅ Pass |

### API Endpoints

| Endpoint | Method | Status |
|----------|--------|--------|
| `/health` | GET | ✅ Working |
| `/process/stream-preview` | GET | ✅ Working |
| `/process/save` | POST | ✅ Working |
| `/jobs/*` | GET/POST | ✅ Working |
| `/ask/*` | POST/GET | ✅ Working |
| `/search` | POST | ✅ Working |

### Integration Tests

| Integration | Status |
|-------------|--------|
| API → Worker communication | ✅ Working |
| API → Notion | ✅ Working |
| API → Supabase | ✅ Working |
| Frontend → API proxy | ✅ Working |

## Performance Benchmarks

| Operation | Target | Actual |
|-----------|--------|--------|
| Transcription (30min video) | < 5 min | ~2-3 min |
| Search latency | < 3s | ~1-2s |
| Page load | < 2s | ~1s |

## Security Validation

- ✅ No credentials in code
- ✅ API keys from environment only
- ✅ CORS properly configured
- ✅ Input validation on all endpoints
