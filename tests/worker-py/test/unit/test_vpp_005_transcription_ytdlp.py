"""
Unit tests for Transcription - yt-dlp Fallback (VPP-005)
"""
import pytest
import sys
import os
from unittest.mock import patch, MagicMock, mock_open
from pathlib import Path

# Add app to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'worker-py'))

from app.services.youtube_transcript_service import YoutubeTranscriptService


class TestYtdlpFallback:
    """Tests for VPP-005: Transcription - yt-dlp Fallback"""

    @pytest.fixture
    def service(self):
        return YoutubeTranscriptService()

    @patch('yt_dlp.YoutubeDL')
    def test_fetch_with_ytdlp_success(self, mock_yt_dlp, service):
        """Test successful transcript fetch via yt-dlp fallback"""
        url = "https://youtu.be/dQw4w9WgXcQ"
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        # Mock video info with subtitles
        mock_info = {
            'id': video_id,
            'title': 'Test Video',
            'subtitles': {
                'en': [{'ext': 'vtt', 'url': 'https://example.com/en.vtt'}]
            },
            'automatic_captions': {}
        }
        
        mock_ydl_instance = MagicMock()
        mock_yt_dlp.return_value.__enter__.return_value = mock_ydl_instance
        mock_yt_dlp.return_value.__exit__.return_value = None
        mock_ydl_instance.extract_info.return_value = mock_info
        
        # Mock the VTT content
        vtt_content = """WEBVTT

00:00:00.000 --> 00:00:05.000
Hello world

00:00:05.000 --> 00:00:10.000
This is a test
"""
        
        with patch('urllib.request.urlopen') as mock_urlopen:
            mock_response = MagicMock()
            mock_response.read.return_value = vtt_content.encode('utf-8')
            mock_urlopen.return_value.__enter__.return_value = mock_response
            mock_urlopen.return_value.__exit__.return_value = None
            
            result = service._fetch_with_ytdlp(url, video_id, languages)
            
            assert result is not None
            assert 'Hello world' in result.text

    @patch('yt_dlp.YoutubeDL')
    def test_fetch_with_ytdlp_no_subtitles(self, mock_yt_dlp, service):
        """Test yt-dlp fallback when no subtitles available"""
        url = "https://youtu.be/dQw4w9WgXcQ"
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        # Mock video info without subtitles
        mock_info = {
            'id': video_id,
            'title': 'Test Video',
            'subtitles': {},
            'automatic_captions': {}
        }
        
        mock_ydl_instance = MagicMock()
        mock_yt_dlp.return_value.__enter__.return_value = mock_ydl_instance
        mock_yt_dlp.return_value.__exit__.return_value = None
        mock_ydl_instance.extract_info.return_value = mock_info
        
        result = service._fetch_with_ytdlp(url, video_id, languages)
        
        assert result is None

    @patch('yt_dlp.YoutubeDL')
    def test_fetch_with_ytdlp_extracts_automatic_captions(self, mock_yt_dlp, service):
        """Test yt-dlp fallback uses automatic captions when manual unavailable"""
        url = "https://youtu.be/dQw4w9WgXcQ"
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        # Mock video info with only automatic captions
        mock_info = {
            'id': video_id,
            'title': 'Test Video',
            'subtitles': {},
            'automatic_captions': {
                'en': [{'ext': 'vtt', 'url': 'https://example.com/en.vtt'}]
            }
        }
        
        mock_ydl_instance = MagicMock()
        mock_yt_dlp.return_value.__enter__.return_value = mock_ydl_instance
        mock_yt_dlp.return_value.__exit__.return_value = None
        mock_ydl_instance.extract_info.return_value = mock_info
        
        vtt_content = """WEBVTT

00:00:00.000 --> 00:00:05.000
Automatic captions
"""
        
        with patch('urllib.request.urlopen') as mock_urlopen:
            mock_response = MagicMock()
            mock_response.read.return_value = vtt_content.encode('utf-8')
            mock_urlopen.return_value.__enter__.return_value = mock_response
            mock_urlopen.return_value.__exit__.return_value = None
            
            result = service._fetch_with_ytdlp(url, video_id, languages)
            
            assert result is not None
            assert 'Automatic captions' in result.text

    def test_parse_vtt_content_standard_format(self, service):
        """Test VTT parsing with standard format"""
        vtt_content = """WEBVTT

00:00:00.000 --> 00:00:05.000
Hello world

00:00:05.000 --> 00:00:10.000
This is a test
"""
        
        result = service._parse_vtt_content(vtt_content, 'en')
        
        assert result is not None
        assert 'Hello world' in result.text
        assert 'This is a test' in result.text
        assert len(result.segments) == 2

    def test_parse_vtt_content_karaoke_format(self, service):
        """Test VTT parsing with karaoke-style format (common on YouTube)"""
        vtt_content = """WEBVTT

00:00:00.000 --> 00:00:03.000
<c.colorCCCCCC><c.bgyellow>Hello</c.bgyellow></c.colorCCCCCC>
<c.colorCCCCCC><c.bgyellow>world</c.bgyellow></c.colorCCCCCC>

00:00:03.000 --> 00:00:06.000
<c.colorE5E5E5>Testing</c.colorE5E5E5>
"""
        
        result = service._parse_vtt_content(vtt_content, 'en')
        
        assert result is not None
        # Should have cleaned up tags
        assert 'Hello' in result.text or 'world' in result.text

    def test_parse_vtt_content_empty_content(self, service):
        """Test VTT parsing with empty content"""
        vtt_content = """WEBVTT

00:00:00.000 --> 00:00:00.000
"""
        
        result = service._parse_vtt_content(vtt_content, 'en')
        
        assert result is None

    @patch('yt_dlp.YoutubeDL')
    def test_fetch_with_ytdlp_handles_exception(self, mock_yt_dlp, service):
        """Test yt-dlp fallback handles exceptions gracefully"""
        url = "https://youtu.be/dQw4w9WgXcQ"
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        mock_yt_dlp.return_value.__enter__.side_effect = Exception("Network error")
        
        result = service._fetch_with_ytdlp(url, video_id, languages)
        
        assert result is None
