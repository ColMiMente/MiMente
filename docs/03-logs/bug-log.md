# Bug Log

## Resolved Issues

### "Requested format is not available" Error

**Date**: 2026-01-26  
**Severity**: High  
**Status**: ✅ Resolved

**Root Cause**: `yt-dlp` was trying to process video formats when only requesting subtitles.

**Solution**:
```python
ydl_opts = {
    'skip_download': True,
    'ignore_no_formats_error': True,
    # ... other options
}
```

---

### youtube_transcript_api Exception Handling

**Date**: 2026-01-26  
**Severity**: Medium  
**Status**: ✅ Resolved

**Root Cause**: Generic `Exception` was catching but not handling specific errors properly.

**Solution**: Added specific exception handlers for:
- `TranscriptsDisabled`
- `NoTranscriptFound`
- `VideoUnavailable`

---

## Known Limitations

These are not bugs but known limitations:

1. **Age-restricted videos** - Requires cookie authentication
2. **Region-blocked videos** - May require VPN + cookies
3. **Very long videos** - May timeout on >2hr content
