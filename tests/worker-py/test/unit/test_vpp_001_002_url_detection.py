"""
Unit tests for YouTube URL Detection (VPP-001)
"""
import pytest
import sys
import os
from unittest.mock import patch, MagicMock

# Add app to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'worker-py'))

from app.services.youtube_transcript_service import YoutubeTranscriptService


class TestYoutubeUrlDetection:
    """Tests for VPP-001: YouTube URL Detection"""

    @pytest.fixture
    def service(self):
        return YoutubeTranscriptService()

    @pytest.mark.parametrize("url,expected", [
        # Standard watch URLs
        ("https://www.youtube.com/watch?v=dQw4w9WgXcQ", True),
        ("https://youtube.com/watch?v=dQw4w9WgXcQ", True),
        ("http://youtube.com/watch?v=dQw4w9WgXcQ", True),
        ("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=playlist", True),
        ("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=120", True),
        
        # Short URLs (youtu.be)
        ("https://youtu.be/dQw4w9WgXcQ", True),
        ("https://youtu.be/dQw4w9WgXcQ?t=60", True),
        
        # Embed URLs
        ("https://www.youtube.com/embed/dQw4w9WgXcQ", True),
        ("https://youtube.com/embed/dQw4w9WgXcQ", True),
        
        # Shorts URLs
        ("https://www.youtube.com/shorts/dQw4w9WgXcQ", True),
        ("https://youtube.com/shorts/dQw4w9WgXcQ", True),
        
        # Live URLs
        ("https://www.youtube.com/live/dQw4w9WgXcQ", True),
        ("https://youtube.com/live/dQw4w9WgXcQ", True),
        
        # Mobile URLs
        ("https://m.youtube.com/watch?v=dQw4w9WgXcQ", True),
        
        # URLs with extra parameters
        ("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=playlist123&index=5", True),
    ])
    def test_youtube_url_detection_returns_true(self, service, url, expected):
        """Test that YouTube URLs are correctly identified"""
        result = service.extract_video_id(url)
        assert result is not None, f"Failed to extract video ID from {url}"
        assert result == "dQw4w9WgXcQ" or len(result) == 11

    @pytest.mark.parametrize("url", [
        # Non-YouTube URLs
        "https://www.google.com",
        "https://vimeo.com/video/123456789",
        "https://twitter.com/user/status/123",
        "https://tiktok.com/@creator/video/123",
        "https://example.com/video",
        "",
        "not a url",
    ])
    def test_non_youtube_urls_return_none(self, service, url):
        """Test that non-YouTube URLs return None for video ID"""
        result = service.extract_video_id(url)
        assert result is None, f"Should return None for non-YouTube URL: {url}"
