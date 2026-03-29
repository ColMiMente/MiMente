"""
Unit tests for Transcription - Whisper Fallback (VPP-006)
"""
import pytest
import sys
import os
from unittest.mock import patch, MagicMock, mock_open
from pathlib import Path

# Add app to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'worker-py'))

from app.services.whisper_transcriber import WhisperTranscriber, TranscriptionSegment, TranscriptionResult


class TestWhisperFallback:
    """Tests for VPP-006: Transcription - Whisper Fallback"""

    @pytest.fixture
    def transcriber(self):
        return WhisperTranscriber(model_name='tiny')  # Use smallest model for faster tests

    def test_transcriber_initialization(self, transcriber):
        """Test WhisperTranscriber initializes correctly"""
        assert transcriber.model_name == 'tiny'
        assert transcriber.device in ['cuda', 'cpu']
        assert transcriber.compute_type in ['int8', 'float16']

    def test_transcribe_file_not_found(self, transcriber, tmp_path):
        """Test transcribe raises error when file doesn't exist"""
        nonexistent_file = str(tmp_path / "nonexistent.mp3")
        
        with pytest.raises(FileNotFoundError):
            transcriber.transcribe(nonexistent_file)

    @patch('faster_whisper.WhisperModel')
    def test_transcribe_success(self, mock_whisper_model, transcriber, tmp_path):
        """Test successful transcription with Whisper"""
        # Create a fake audio file
        audio_file = tmp_path / "test_audio.mp3"
        audio_file.write_bytes(b"fake audio content")
        
        # Mock Whisper model
        mock_model = MagicMock()
        mock_whisper_model.return_value = mock_model
        
        # Mock transcription result
        mock_segment1 = MagicMock()
        mock_segment1.start = 0.0
        mock_segment1.end = 5.0
        mock_segment1.text = "Hello world"
        
        mock_segment2 = MagicMock()
        mock_segment2.start = 5.0
        mock_segment2.end = 10.0
        mock_segment2.text = "This is a test"
        
        mock_info = MagicMock()
        mock_info.language = 'en'
        mock_info.duration = 10.0
        
        mock_model.transcribe.return_value = ([mock_segment1, mock_segment2], mock_info)
        
        result = transcriber.transcribe(str(audio_file))
        
        assert result is not None
        assert 'Hello world' in result.text
        assert 'This is a test' in result.text
        assert result.language == 'en'
        assert len(result.segments) == 2

    def test_transcription_segment_to_dict(self):
        """Test TranscriptionSegment to_dict method"""
        segment = TranscriptionSegment(
            start=0.0,
            end=5.0,
            text="Test segment"
        )
        
        result = segment.to_dict()
        
        assert result['start'] == 0.0
        assert result['end'] == 5.0
        assert result['text'] == "Test segment"

    def test_transcription_result_to_dict(self):
        """Test TranscriptionResult to_dict method"""
        segment = TranscriptionSegment(start=0.0, end=5.0, text="Test")
        result = TranscriptionResult(
            text="Test transcription",
            segments=[segment],
            language='en',
            duration=5.0
        )
        
        dict_result = result.to_dict()
        
        assert 'text' in dict_result
        assert 'segments' in dict_result
        assert dict_result['language'] == 'en'
        assert dict_result['duration'] == 5.0
        assert 'word_count' in dict_result

    def test_get_supported_languages(self, transcriber):
        """Test get_supported_languages returns list of languages"""
        languages = transcriber.get_supported_languages()
        
        assert isinstance(languages, list)
        assert 'en' in languages
        assert 'es' in languages
        assert len(languages) > 30  # Should have many languages

    def test_is_model_loaded_initially_false(self, transcriber):
        """Test is_model_loaded returns False before model is loaded"""
        assert transcriber.is_model_loaded() is False

    @patch('faster_whisper.WhisperModel')
    def test_unload_model(self, mock_whisper_model, transcriber):
        """Test unload_model releases the model"""
        # First load the model
        mock_model = MagicMock()
        mock_whisper_model.return_value = mock_model
        transcriber._load_model()
        
        assert transcriber.is_model_loaded() is True
        
        # Now unload
        transcriber.unload_model()
        
        assert transcriber.is_model_loaded() is False

    def test_detect_device_auto_with_cuda(self, transcriber):
        """Test device detection prefers CUDA when available"""
        with patch('builtins.__import__') as mock_import:
            mock_torch = MagicMock()
            mock_torch.cuda.is_available.return_value = True
            mock_import.return_value = mock_torch
            device = transcriber._detect_device('auto')
            assert device == 'cuda'

    def test_detect_device_auto_without_cuda(self, transcriber):
        """Test device detection falls back to CPU when CUDA unavailable"""
        with patch('builtins.__import__') as mock_import:
            mock_torch = MagicMock()
            mock_torch.cuda.is_available.return_value = False
            mock_import.return_value = mock_torch
            device = transcriber._detect_device('auto')
            assert device == 'cpu'

    def test_detect_device_explicit(self, transcriber):
        """Test explicit device selection is respected"""
        device = transcriber._detect_device('cpu')
        assert device == 'cpu'
