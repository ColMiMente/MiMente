"""
Unit tests for Transcription - Native API (VPP-004)
"""
import pytest
import sys
import os
from unittest.mock import patch, MagicMock

# Add app to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'worker-py'))

from app.services.youtube_transcript_service import YoutubeTranscriptService


class TestNativeTranscriptionApi:
    """Tests for VPP-004: Transcription - Native API"""

    @pytest.fixture
    def service(self):
        return YoutubeTranscriptService()

    @patch('app.services.youtube_transcript_service.YouTubeTranscriptApi')
    def test_fetch_with_transcript_api_success(self, mock_transcript_api, service):
        """Test successful transcript fetch via native API"""
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        # Mock transcript list and transcript data
        mock_transcript_list = MagicMock()
        mock_transcript_api.return_value.list.return_value = mock_transcript_list
        
        mock_transcript = MagicMock()
        mock_transcript.language_code = 'en'
        mock_transcript.fetch.return_value = [
            {'text': 'Hello world', 'start': 0.0, 'duration': 5.0},
            {'text': 'This is a test', 'start': 5.0, 'duration': 5.0}
        ]
        
        mock_transcript_list.find_manually_created_transcript.return_value = mock_transcript
        mock_transcript_list.find_generated_transcript.side_effect = Exception("Not found")
        
        result = service._fetch_with_transcript_api(video_id, languages)
        
        assert result is not None
        assert result.language == 'en'
        assert result.text
        assert len(result.segments) == 2

    @patch('app.services.youtube_transcript_service.YouTubeTranscriptApi')
    def test_fetch_with_transcript_api_no_transcript(self, mock_transcript_api, service):
        """Test when no transcript is available via native API"""
        from youtube_transcript_api._errors import NoTranscriptFound
        
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        mock_transcript_api.return_value.list.side_effect = NoTranscriptFound(video_id, languages, [])
        
        result = service._fetch_with_transcript_api(video_id, languages)
        
        assert result is None

    @patch('app.services.youtube_transcript_service.YouTubeTranscriptApi')
    def test_fetch_with_transcript_api_transcripts_disabled(self, mock_transcript_api, service):
        """Test when transcripts are disabled for a video"""
        from youtube_transcript_api._errors import TranscriptsDisabled
        
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        mock_transcript_api.return_value.list.side_effect = TranscriptsDisabled(video_id)
        
        result = service._fetch_with_transcript_api(video_id, languages)
        
        assert result is None

    @patch('app.services.youtube_transcript_service.YouTubeTranscriptApi')
    def test_fetch_with_transcript_api_video_unavailable(self, mock_transcript_api, service):
        """Test when video is unavailable"""
        from youtube_transcript_api._errors import VideoUnavailable
        
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        mock_transcript_api.return_value.list.side_effect = VideoUnavailable(video_id)
        
        result = service._fetch_with_transcript_api(video_id, languages)
        
        assert result is None

    def test_get_transcript_prefers_native_api(self, service):
        """Test that get_transcript tries native API first"""
        with patch.object(service, '_fetch_with_transcript_api') as mock_native:
            # Return a mock result to simulate native API success
            mock_result = MagicMock()
            mock_result.language = 'en'
            mock_result.text = 'Test transcript'
            mock_result.segments = []
            mock_native.return_value = mock_result
            
            result = service.get_transcript("https://youtu.be/dQw4w9WgXcQ")
            
            assert result is not None
            mock_native.assert_called_once()

    @patch('app.services.youtube_transcript_service.YouTubeTranscriptApi')
    def test_get_transcript_falls_back_when_native_fails(self, mock_transcript_api, service):
        """Test that get_transcript falls back to yt-dlp when native API fails"""
        with patch.object(service, '_fetch_with_transcript_api') as mock_native:
            mock_native.return_value = None  # Native API failed
            
            with patch.object(service, '_fetch_with_ytdlp') as mock_ytdlp:
                mock_result = MagicMock()
                mock_result.language = 'en'
                mock_result.text = 'Fallback transcript'
                mock_result.segments = []
                mock_ytdlp.return_value = mock_result
                
                result = service.get_transcript("https://youtu.be/dQw4w9WgXcQ")
                
                assert result is not None
                mock_ytdlp.assert_called_once()
