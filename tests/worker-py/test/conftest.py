"""
pytest configuration and fixtures for worker-py tests
"""
import pytest
import sys
import os
from pathlib import Path

# Add the app directory to Python path
app_path = Path(__file__).parent.parent.parent / "apps" / "worker-py"
sys.path.insert(0, str(app_path))


@pytest.fixture
def sample_youtube_urls():
    """Fixture providing various YouTube URL formats for testing"""
    return {
        "standard": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "short": "https://youtu.be/dQw4w9WgXcQ",
        "embed": "https://www.youtube.com/embed/dQw4w9WgXcQ",
        "shorts": "https://www.youtube.com/shorts/dQw4w9WgXcQ",
        "live": "https://www.youtube.com/live/dQw4w9WgXcQ",
        "with_params": "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=playlist123&t=60",
    }


@pytest.fixture
def sample_video_id():
    """Standard YouTube video ID for testing"""
    return "dQw4w9WgXcQ"


@pytest.fixture
def mock_transcript_result():
    """Mock transcript result from YouTube API"""
    return {
        "video_id": "dQw4w9WgXcQ",
        "language": "en",
        "is_generated": False,
        "transcript": [
            {"start": 0.0, "duration": 5.0, "text": "Hello"},
            {"start": 5.0, "duration": 5.0, "text": "World"},
        ]
    }


@pytest.fixture
def mock_transcription_result():
    """Mock Whisper transcription result"""
    return {
        "text": "Hello World",
        "segments": [
            {"start": 0.0, "end": 5.0, "text": "Hello"},
            {"start": 5.0, "end": 10.0, "text": "World"}
        ],
        "language": "en"
    }
