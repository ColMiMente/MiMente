"""
Unit tests for Transcription Language Detection (VPP-007)
"""
import pytest
import sys
import os
from unittest.mock import patch, MagicMock

# Add app to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'worker-py'))

from app.services.youtube_transcript_service import YoutubeTranscriptService
from app.services.whisper_transcriber import WhisperTranscriber


class TestTranscriptionLanguageDetection:
    """Tests for VPP-007: Transcription Language Detection"""

    @pytest.fixture
    def transcript_service(self):
        return YoutubeTranscriptService()

    @pytest.fixture
    def whisper_transcriber(self):
        return WhisperTranscriber(model_name='tiny')

    def test_default_languages_include_common(self, transcript_service):
        """Test that default languages include Spanish and English"""
        # Test via get_transcript default parameter
        url = "https://youtu.be/dQw4w9WgXcQ"
        
        with patch.object(transcript_service, '_fetch_with_transcript_api') as mock_api:
            mock_api.return_value = None  # Force fallback
            
            with patch.object(transcript_service, '_fetch_with_ytdlp') as mock_ytdlp:
                mock_ytdlp.return_value = None
                
                # This will use default languages
                transcript_service.get_transcript(url)
                
                # Verify it was called with default languages
                mock_api.assert_called_once()
                call_args = mock_api.call_args
                languages = call_args[0][1]  # Second arg is languages list
                assert 'es' in languages
                assert 'en' in languages

    def test_language_preference_respected(self, transcript_service):
        """Test that specified language preference is respected"""
        url = "https://youtu.be/dQw4w9WgXcQ"
        preferred_languages = ['fr', 'de', 'en']  # French first
        
        with patch.object(transcript_service, '_fetch_with_transcript_api') as mock_api:
            mock_api.return_value = None
            
            with patch.object(transcript_service, '_fetch_with_ytdlp') as mock_ytdlp:
                mock_ytdlp.return_value = None
                
                transcript_service.get_transcript(url, languages=preferred_languages)
                
                mock_api.assert_called_once_with("dQw4w9WgXcQ", preferred_languages)

    def test_language_detection_in_result(self, transcript_service):
        """Test that language is properly set in transcription result"""
        url = "https://youtu.be/dQw4w9WgXcQ"
        
        with patch.object(transcript_service, '_fetch_with_transcript_api') as mock_api:
            mock_result = MagicMock()
            mock_result.language = 'es'  # Spanish
            mock_result.text = 'Hola mundo'
            mock_result.segments = []
            mock_api.return_value = mock_result
            
            result = transcript_service.get_transcript(url, languages=['es', 'en'])
            
            assert result is not None
            assert result.language == 'es'

    @patch('app.services.youtube_transcript_service.YouTubeTranscriptApi')
    def test_finds_transcript_in_preferred_language(self, mock_transcript_api, transcript_service):
        """Test that preferred language is tried first when finding transcript"""
        video_id = "dQw4w9WgXcQ"
        languages = ['es', 'en']
        
        # Mock transcript list
        mock_transcript_list = MagicMock()
        mock_transcript_api.return_value.list.return_value = mock_transcript_list
        
        # Create two mock transcripts - one Spanish, one English
        mock_spanish_transcript = MagicMock()
        mock_spanish_transcript.language_code = 'es'
        mock_spanish_transcript.fetch.return_value = [
            {'text': 'Hola mundo', 'start': 0.0, 'duration': 5.0}
        ]
        
        # find_manually_created_transcript returns Spanish when requested
        def find_manual_lang(langs):
            if 'es' in langs:
                return mock_spanish_transcript
            raise Exception("Not found")
        
        mock_transcript_list.find_manually_created_transcript.side_effect = find_manual_lang
        mock_transcript_list.find_generated_transcript.side_effect = Exception("Not found")
        
        result = transcript_service._fetch_with_transcript_api(video_id, languages)
        
        assert result is not None
        assert result.language == 'es'

    def test_parse_time_str_various_formats(self, transcript_service):
        """Test time string parsing handles various formats"""
        # HH:MM:SS.mmm format
        assert transcript_service._parse_time_str("01:30:45.500") == pytest.approx(5445.5)
        
        # MM:SS.mmm format
        assert transcript_service._parse_time_str("05:30.500") == pytest.approx(330.5)
        
        # Simple seconds
        assert transcript_service._parse_time_str("60") == 60.0

    def test_parse_time_str_invalid_format(self, transcript_service):
        """Test time string parsing handles invalid input"""
        # Should return 0.0 for invalid input
        assert transcript_service._parse_time_str("invalid") == 0.0
        assert transcript_service._parse_time_str("") == 0.0
