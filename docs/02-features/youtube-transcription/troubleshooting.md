# YouTube Transcription Troubleshooting

## Common Errors

### "Requested format is not available"

**Cause**: `yt-dlp` attempts to process unavailable video formats when downloading subtitles.

**Solution**: 
- Update `yt-dlp`: `pip install -U yt-dlp`
- The code includes `ignore_no_formats_error: True` and `format: None` to handle this

### "no element found: line 1, column 0"

**Cause**: YouTube returns empty responses or is blocking requests.

**Solution**:
- System automatically falls back to `yt-dlp`
- For persistent issues, configure cookies (see below)

### "Subtitles disabled for this video"

**Cause**: Video owner has disabled captions.

**Solution**:
- System falls back to Whisper transcription
- No user action required

### "Video unavailable"

**Cause**: Video is private, deleted, or region-restricted.

**Solution**:
- For private videos: Use cookies from an authenticated session
- For region restrictions: Use cookies with appropriate region

## Cookie Configuration

For better success rates with restricted content:

1. Install a cookie export extension (e.g., "Get cookies.txt" for Chrome)
2. Navigate to YouTube and log in
3. Export cookies in Netscape format
4. Save to: `apps/worker-py/cookies/cookies.txt`

The system automatically detects and uses the cookie file.

## Fallback Behavior

| Layer | Method | When Used |
|-------|--------|----------|
| 1 | youtube_transcript_api | Always tried first |
| 2 | yt-dlp subtitles | When Layer 1 fails |
| 3 | Whisper | When Layers 1 & 2 fail |

## Debugging

### Check Worker Logs
```bash
docker-compose logs -f worker-py
```

### Test Transcription Directly
```bash
curl -X POST http://localhost:8000/transcribe \
  -H "Content-Type: application/json" \
  -d '{"url": "https://www.youtube.com/watch?v=...", "include_timestamps": true}'
```

### Check Health
```bash
curl http://localhost:8000/health
```

## Known Limitations

| Issue | Workaround |
|-------|------------|
| Age-restricted videos | Use cookies |
| Region-blocked videos | Use cookies with VPN region |
| Very long videos (>2hrs) | May timeout; try in chunks |
| Poor audio quality | Lower Whisper accuracy |
| Multiple speakers | Use "tiny" or "base" Whisper model |
