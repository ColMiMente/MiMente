"""
Unit tests for Audio Download (VPP-008)
"""
import pytest
import sys
import os
from unittest.mock import patch, MagicMock, mock_open
from pathlib import Path

# Add app to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'apps', 'worker-py'))

from app.services.youtube_downloader import YoutubeDownloader


class TestAudioDownload:
    """Tests for VPP-008: Audio Download"""

    @pytest.fixture
    def downloader(self, tmp_path):
        return YoutubeDownloader(output_dir=tmp_path)

    def test_download_audio_invalid_url(self, downloader):
        """Test download_audio raises error for invalid URL"""
        with pytest.raises(ValueError, match="URL no válida"):
            downloader.download_audio("https://google.com")

    @patch('yt_dlp.YoutubeDL')
    def test_download_audio_success(self, mock_yt_dlp, downloader, tmp_path):
        """Test successful audio download"""
        url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        
        # Mock video info
        mock_info = {
            'id': 'dQw4w9WgXcQ',
            'title': 'Test Video',
            'duration': 180,
            'channel': 'Test Channel'
        }
        
        # Create mock YoutubeDL context manager
        mock_ydl_instance = MagicMock()
        mock_yt_dlp.return_value.__enter__.return_value = mock_ydl_instance
        mock_yt_dlp.return_value.__exit__.return_value = None
        mock_ydl_instance.extract_info.return_value = mock_info
        
        # Create a fake downloaded file
        audio_file = tmp_path / "test.mp3"
        audio_file.write_bytes(b"fake mp3 content")
        
        with patch.object(downloader, 'output_dir', tmp_path):
            with patch('pathlib.Path.glob', return_value=[audio_file]):
                result = downloader.download_audio(url)
        
        assert result is not None
        assert 'video_info' in result
        assert result['video_info']['id'] == 'dQw4w9WgXcQ'

    @patch('yt_dlp.YoutubeDL')
    def test_download_audio_creates_file(self, mock_yt_dlp, downloader, tmp_path):
        """Test download_audio creates file in output directory"""
        url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        
        mock_info = {
            'id': 'dQw4w9WgXcQ',
            'title': 'Test Video',
            'duration': 180,
            'channel': 'Test Channel'
        }
        
        mock_ydl_instance = MagicMock()
        mock_yt_dlp.return_value.__enter__.return_value = mock_ydl_instance
        mock_yt_dlp.return_value.__exit__.return_value = None
        mock_ydl_instance.extract_info.return_value = mock_info
        
        # Simulate file creation
        audio_file = tmp_path / "abc123.mp3"
        audio_file.write_bytes(b"fake mp3 content")
        
        with patch.object(downloader, 'output_dir', tmp_path):
            with patch('pathlib.Path.glob', return_value=[audio_file]):
                with patch.object(downloader, '_get_download_options', return_value={}):
                    result = downloader.download_audio(url)
        
        assert 'file_path' in result

    def test_cleanup_removes_file(self, downloader, tmp_path):
        """Test cleanup removes audio file"""
        # Create a test file
        test_file = tmp_path / "test_audio.mp3"
        test_file.write_bytes(b"fake audio")
        
        assert test_file.exists()
        
        result = downloader.cleanup(str(test_file))
        
        assert result is True
        assert not test_file.exists()

    def test_cleanup_nonexistent_file(self, downloader):
        """Test cleanup handles nonexistent file"""
        result = downloader.cleanup("/nonexistent/path/audio.mp3")
        
        assert result is False

    def test_cleanup_old_files(self, downloader, tmp_path):
        """Test cleanup_old_files removes old files"""
        import time
        
        # Create old file
        old_file = tmp_path / "old_audio.mp3"
        old_file.write_bytes(b"old content")
        
        # Make it appear old (modification time 25 hours ago)
        old_time = time.time() - (25 * 3600)
        old_file.touch()
        import os
        os.utime(old_file, (old_time, old_time))
        
        # Create new file
        new_file = tmp_path / "new_audio.mp3"
        new_file.write_bytes(b"new content")
        
        deleted = downloader.cleanup_old_files(max_age_hours=24)
        
        assert deleted >= 1
        assert not old_file.exists()
        assert new_file.exists()  # New file should remain

    def test_base_ydl_options_includes_headers(self, downloader):
        """Test base YT-DLP options include necessary headers"""
        opts = downloader._base_ydl_options()
        
        assert 'http_headers' in opts
        assert 'User-Agent' in opts['http_headers']
        assert 'Accept-Language' in opts['http_headers']

    def test_get_download_options_format_audio(self, downloader, tmp_path):
        """Test download options specify audio format"""
        output_path = str(tmp_path / "test")
        opts = downloader._get_download_options(output_path)
        
        assert 'format' in opts
        assert 'bestaudio' in opts['format'] or 'best' in opts['format']
        assert 'postprocessors' in opts

    @patch('yt_dlp.YoutubeDL')
    def test_download_audio_empty_file_raises_error(self, mock_yt_dlp, downloader, tmp_path):
        """Test download raises error when file is empty"""
        url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        
        mock_info = {
            'id': 'dQw4w9WgXcQ',
            'title': 'Test Video',
            'duration': 180,
            'channel': 'Test Channel'
        }
        
        mock_ydl_instance = MagicMock()
        mock_yt_dlp.return_value.__enter__.return_value = mock_ydl_instance
        mock_yt_dlp.return_value.__exit__.return_value = None
        mock_ydl_instance.extract_info.return_value = mock_info
        
        # Create an empty file
        empty_file = tmp_path / "empty.mp3"
        empty_file.write_bytes(b"")  # 0 bytes
        
        with patch.object(downloader, 'output_dir', tmp_path):
            with patch('pathlib.Path.glob', return_value=[empty_file]):
                with pytest.raises(RuntimeError, match="0 bytes"):
                    downloader.download_audio(url)
