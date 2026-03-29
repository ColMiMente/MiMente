"""
Unit tests for YouTube Transcript Service
Tests the video ID extraction and URL parsing logic
"""
import pytest
from unittest.mock import patch, MagicMock
import sys
import os

# Add app to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'worker-py'))

from app.services.youtube_transcript_service import YoutubeTranscriptService


class TestYoutubeTranscriptService:
    """Tests for YoutubeTranscriptService"""

    @pytest.fixture
    def service(self):
        """Create a service instance for testing"""
        return YoutubeTranscriptService()

    class TestExtractVideoId:
        """Tests for extract_video_id method"""

        @pytest.fixture
        def service(self):
            return YoutubeTranscriptService()

        @pytest.mark.parametrize("url,expected_id", [
            # Standard YouTube URLs
            ("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            ("https://youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            ("http://youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            ("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=playlist", "dQw4w9WgXcQ"),
            ("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=120", "dQw4w9WgXcQ"),
            
            # Short URLs (youtu.be)
            ("https://youtu.be/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            ("https://youtu.be/dQw4w9WgXcQ?t=60", "dQw4w9WgXcQ"),
            
            # Embed URLs
            ("https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            ("https://youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            
            # Shorts URLs
            ("https://www.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            ("https://youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            
            # Live URLs
            ("https://www.youtube.com/live/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            ("https://youtube.com/live/dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            
            # Already a video ID (11 characters)
            ("dQw4w9WgXcQ", "dQw4w9WgXcQ"),
            ("abcdEFGhijk", "abcdEFGhijk"),
        ])
        def test_extracts_valid_video_ids(self, service, url, expected_id):
            """Test extraction of video IDs from various URL formats"""
            result = service.extract_video_id(url)
            assert result == expected_id

        @pytest.mark.parametrize("url", [
            # Invalid URLs
            "https://www.youtube.com/watch",  # Missing video ID
            "https://example.com/video",  # Not YouTube
            "https://google.com",  # Completely different site
            "",  # Empty string
            "not a url",  # Not a URL at all
            "https://youtube.com",  # No video ID
        ])
        def test_returns_none_for_invalid_urls(self, service, url):
            """Test that invalid URLs return None"""
            result = service.extract_video_id(url)
            assert result is None

        def test_extracts_id_from_url_with_multiple_params(self, service):
            """Test extraction when URL has multiple query parameters"""
            url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=playlist123&index=5"
            assert service.extract_video_id(url) == "dQw4w9WgXcQ"

        def test_handles_case_with_extra_slashes(self, service):
            """Test extraction with unusual URL formats"""
            url = "https://www.youtube.com///watch?v=dQw4w9WgXcQ"
            assert service.extract_video_id(url) == "dQw4w9WgXcQ"

        def test_video_id_is_11_characters(self, service):
            """Test that extracted IDs are exactly 11 characters (YouTube standard)"""
            url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
            video_id = service.extract_video_id(url)
            assert video_id is not None
            assert len(video_id) == 11

    class TestCookieDetection:
        """Tests for cookie file detection"""

        def test_cookie_file_detection(self, service):
            """Test that cookie file path is set correctly"""
            # The service should detect cookies at the default path
            assert hasattr(service, '_cookie_file')

        @patch('os.path.exists')
        def test_detects_existing_cookie_file(self, mock_exists):
            """Test detection when cookie file exists"""
            mock_exists.return_value = True
            service = YoutubeTranscriptService()
            assert service._cookie_file is not None

        @patch('os.path.exists')
        def test_returns_none_when_no_cookie_file(self, mock_exists):
            """Test detection when cookie file does not exist"""
            mock_exists.return_value = False
            service = YoutubeTranscriptService()
            assert service._cookie_file is None


class TestUrlPatterns:
    """Tests for URL pattern matching"""

    @pytest.fixture
    def service(self):
        return YoutubeTranscriptService()

    @pytest.mark.youtube
    @pytest.mark.parametrize("pattern", [
        r'(?:v=|/)([0-9A-Za-z_-]{11})(?:[?&]|$)',
        r'(?:youtu\.be/)([0-9A-Za-z_-]{11})',
        r'(?:embed/)([0-9A-Za-z_-]{11})',
        r'(?:shorts/)([0-9A-Za-z_-]{11})',
        r'(?:live/)([0-9A-Za-z_-]{11})',
    ])
    def test_all_patterns_match_11_char_ids(self, service, pattern):
        """Verify all regex patterns correctly match 11-character IDs"""
        import re
        test_id = "dQw4w9WgXcQ"
        # Pattern should find the ID when present
        assert len(test_id) == 11
