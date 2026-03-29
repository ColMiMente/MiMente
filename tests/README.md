# Test Suite - mi-cerebro

> Testing infrastructure for the mi-cerebro monorepo

## Structure

```
test/
├── api-bun/          # TypeScript/Bun API tests (Vitest)
├── worker-py/       # Python FastAPI worker tests (pytest)
├── web/             # Web component tests (future)
└── e2e/             # End-to-end Playwright tests
```

## Quick Start

### API Tests (api-bun)

```bash
cd test/api-bun
bun install
bun test          # Run all tests
bun test --run     # Run once (no watch)
bun test:coverage  # With coverage report
```

### Worker Tests (worker-py)

```bash
cd test/worker-py
pip install -e ".[dev]"   # Install with dev dependencies
pytest                     # Run all tests
pytest -m unit            # Unit tests only
pytest --cov=app         # With coverage
```

## Test Plan

See [TEST_PLAN.md](./TEST_PLAN.md) for full documentation.

## Writing Tests

### TypeScript (api-bun)

```typescript
import { describe, it, expect } from 'vitest';
import type { Transcript } from '@/domain/entities';

describe('Transcript', () => {
  it('should validate transcript structure', () => {
    const transcript: Transcript = {
      id: 'test-123',
      url: 'https://youtube.com/watch?v=test',
      platform: 'youtube',
      title: 'Test',
      duration: 100,
      language: 'en',
      text: 'Hello',
      createdAt: new Date()
    };
    expect(transcript.platform).toBe('youtube');
  });
});
```

### Python (worker-py)

```python
import pytest
from app.services.youtube_transcript_service import YoutubeTranscriptService

class TestYoutubeTranscriptService:
    def test_extract_video_id(self):
        service = YoutubeTranscriptService()
        result = service.extract_video_id("https://youtube.com/watch?v=dQw4w9WgXcQ")
        assert result == "dQw4w9WgXcQ"
```

## CI/CD

Tests run automatically on push via GitHub Actions. See `TEST_PLAN.md` for workflow configuration.
