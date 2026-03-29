"""
Unit tests for Video Info Extraction (VPP-003)
"""
import pytest
import sys
import os
from unittest.mock import patch, MagicMock, mock_open

# Add app to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'worker-py'))

from app.services.youtube_downloader import YoutubeDownloader


class TestVideoInfoExtraction:
    """Tests for VPP-003: Video Info Extraction"""

    @pytest.fixture
    def downloader(self):
        return YoutubeDownloader()

    def test_validate_url_with_valid_youtube_urls(self, downloader):
        """Test URL validation for various YouTube URL formats"""
        valid_urls = [
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "https://youtu.be/dQw4w9WgXcQ",
            "https://youtube.com/shorts/dQw4w9WgXcQ",
            "https://www.youtube.com/live/dQw4w9WgXcQ",
        ]
        
        for url in valid_urls:
            assert downloader.validate_url(url) is True, f"Should validate: {url}"

    def test_validate_url_with_invalid_urls(self, downloader):
        """Test URL validation rejects non-YouTube URLs"""
        invalid_urls = [
            "https://www.google.com",
            "https://vimeo.com/video/123",
            "https://tiktok.com/@creator/video/123",
            "https://example.com",
        ]
        
        for url in invalid_urls:
            assert downloader.validate_url(url) is False, f"Should reject: {url}"

    def test_extract_video_id_standard_url(self, downloader):
        """Test video ID extraction from standard watch URL"""
        url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        assert downloader.extract_video_id(url) == "dQw4w9WgXcQ"

    def test_extract_video_id_short_url(self, downloader):
        """Test video ID extraction from youtu.be short URL"""
        url = "https://youtu.be/dQw4w9WgXcQ"
        assert downloader.extract_video_id(url) == "dQw4w9WgXcQ"

    def test_extract_video_id_shorts_url(self, downloader):
        """Test video ID extraction from YouTube Shorts URL"""
        url = "https://youtube.com/shorts/dQw4w9WgXcQ"
        assert downloader.extract_video_id(url) == "dQw4w9WgXcQ"

    def test_extract_video_id_live_url(self, downloader):
        """Test video ID extraction from YouTube Live URL"""
        url = "https://www.youtube.com/live/dQw4w9WgXcQ"
        assert downloader.extract_video_id(url) == "dQw4w9WgXcQ"

    def test_extract_video_id_with_parameters(self, downloader):
        """Test video ID extraction ignores URL parameters"""
        url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=playlist123&t=60"
        assert downloader.extract_video_id(url) == "dQw4w9WgXcQ"

    def test_extract_video_id_invalid_url(self, downloader):
        """Test video ID extraction returns None for invalid URLs"""
        invalid_urls = [
            "",
            "https://google.com",
            "not a url",
            "https://youtube.com",  # No video ID
        ]
        
        for url in invalid_urls:
            result = downloader.extract_video_id(url)
            assert result is None, f"Should return None for: {url}"

    @patch('yt_dlp.YoutubeDL')
    def test_get_video_info_success(self, mock_yt_dlp, downloader):
        """Test successful video info extraction"""
        # Mock yt-dlp response
        mock_info = {
            'id': 'dQw4w9WgXcQ',
            'title': 'Test Video Title',
            'duration': 3600,
            'channel': 'Test Channel',
            'upload_date': '20240101',
            'view_count': 1000000,
            'description': 'Test description',
            'thumbnail': 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg'
        }
        
        mock_ydl_instance = MagicMock()
        mock_yt_dlp.return_value.__enter__.return_value = mock_ydl_instance
        mock_yt_dlp.return_value.__exit__.return_value = None
        mock_ydl_instance.extract_info.return_value = mock_info
        
        url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        result = downloader.get_video_info(url)
        
        assert result['id'] == 'dQw4w9WgXcQ'
        assert result['title'] == 'Test Video Title'
        assert result['duration'] == 3600
        assert result['channel'] == 'Test Channel'

    def test_get_video_info_invalid_url(self, downloader):
        """Test video info extraction raises error for invalid URL"""
        with pytest.raises(ValueError, match="URL no válida"):
            downloader.get_video_info("https://google.com")

    @patch('yt_dlp.YoutubeDL')
    def test_get_video_info_safe_returns_none_on_error(self, mock_yt_dlp, downloader):
        """Test get_video_info_safe returns None on error"""
        mock_yt_dlp.return_value.__enter__.return_value.extract_info.side_effect = Exception("Network error")
        
        result = downloader.get_video_info_safe("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
        # Should return fallback info with just the video ID
        assert result is not None
        assert result['id'] == 'dQw4w9WgXcQ'
        assert 'title' in result
