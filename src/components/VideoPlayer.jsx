import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, Pause, Volume2, VolumeX, Maximize, Minimize, 
  RotateCcw, Settings, Loader2, AlertTriangle, Film, Tv
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

const VideoPlayer = ({ videoUrl, poster }) => {
  const { t } = useTranslation();
  const videoRef = useRef(null);
  const containerRef = useRef(null);

  // States for player controls
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isSpeedOpen, setIsSpeedOpen] = useState(false);
  const [pipSupported, setPipSupported] = useState(false);

  const controlsTimeoutRef = useRef(null);

  // Parse if it's a YouTube URL
  const isYouTube = (url) => {
    if (!url || typeof url !== 'string') return false;
    return /youtube\.com\/watch|youtu\.be\/|youtube\.com\/embed/.test(url);
  };

  const getYouTubeEmbedUrl = (url) => {
    try {
      let videoId = null;
      const patterns = [
        /youtu\.be\/([a-zA-Z0-9_-]{6,})/,
        /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{6,})/,
        /youtube\.com\/embed\/([a-zA-Z0-9_-]{6,})/
      ];
      for (let pattern of patterns) {
        const match = url.match(pattern);
        if (match) {
          videoId = match[1];
          break;
        }
      }
      if (!videoId) {
        const fallback = url.match(/([a-zA-Z0-9_-]{6,})/);
        if (fallback) videoId = fallback[1];
      }
      return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
    } catch (e) {
      console.warn('YouTube URL parse warning:', e.message);
      return null;
    }
  };

  // Convert absolute local paths (e.g. from backend) to relative to prevent CORS/CSP blocks
  const getCleanVideoUrl = (url) => {
    if (!url) return '';
    if (isYouTube(url)) return url;

    if (url.includes('/uploads/')) {
      try {
        const index = url.indexOf('/uploads/');
        return url.substring(index);
      } catch (e) {
        return url;
      }
    }
    return url;
  };

  const cleanUrl = getCleanVideoUrl(videoUrl);

  // Check Picture-in-Picture support
  useEffect(() => {
    if (document.pictureInPictureEnabled) {
      setPipSupported(true);
    }
  }, []);

  // Track video elements events
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    const handleDurationChange = () => setDuration(video.duration);
    const handleWaiting = () => setIsLoading(true);
    const handlePlaying = () => {
      setIsLoading(false);
      setHasError(false);
    };
    const handleLoadStart = () => {
      setIsLoading(true);
      setHasError(false);
    };
    const handleLoadedMetadata = () => {
      setIsLoading(false);
      setDuration(video.duration);
    };
    const handleError = () => {
      setIsLoading(false);
      // Only set error if we actually have a url (prevent flash error on change)
      if (video.src) {
        setHasError(true);
      }
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('playing', handlePlaying);
    video.addEventListener('loadstart', handleLoadStart);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('error', handleError);

    // Reset speed on source changes
    video.playbackRate = playbackSpeed;

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('durationchange', handleDurationChange);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('loadstart', handleLoadStart);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('error', handleError);
    };
  }, [cleanUrl]);

  // Handle auto-hiding controls during playback
  const handleMouseMove = () => {
    setShowControls(true);
    clearTimeout(controlsTimeoutRef.current);
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
        setIsSpeedOpen(false);
      }, 2500);
    }
  };

  useEffect(() => {
    if (!isPlaying) {
      setShowControls(true);
      clearTimeout(controlsTimeoutRef.current);
    }
  }, [isPlaying]);

  // Playback handlers
  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      video.play().catch(err => {
        console.warn('Playback failed:', err);
      });
    }
  };

  const handleReplay = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.play().catch(e => console.warn(e));
  };

  const handleSeekChange = (e) => {
    const video = videoRef.current;
    if (!video) return;
    const newTime = parseFloat(e.target.value);
    video.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (e) => {
    const video = videoRef.current;
    if (!video) return;
    const newVolume = parseFloat(e.target.value);
    video.volume = newVolume;
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      video.volume = 0.5;
      setVolume(0.5);
    }
  };

  const changeSpeed = (rate) => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = rate;
    setPlaybackSpeed(rate);
    setIsSpeedOpen(false);
  };

  const togglePip = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch (e) {
      console.warn('Picture in Picture failed:', e);
    }
  };

  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(err => console.warn(err));
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      }).catch(err => console.warn(err));
    }
  };

  // Sync fullscreen change states
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleRetry = () => {
    const video = videoRef.current;
    if (!video) return;
    setHasError(false);
    setIsLoading(true);
    video.load();
  };

  // Helper formatting mm:ss
  const formatVideoTime = (timeInSeconds) => {
    if (isNaN(timeInSeconds)) return '00:00';
    const mins = Math.floor(timeInSeconds / 60);
    const secs = Math.floor(timeInSeconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // 1. YouTube Player
  if (isYouTube(videoUrl)) {
    const embedUrl = getYouTubeEmbedUrl(videoUrl);
    if (embedUrl) {
      return (
        <div className="player-iframe-wrapper">
          <iframe
            src={embedUrl}
            title="Exercise Tutorial"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          ></iframe>
          <style>{`
            .player-iframe-wrapper {
              position: relative;
              width: 100%;
              aspect-ratio: 16 / 9;
              overflow: hidden;
              border-radius: var(--radius-lg);
              border: 1px solid var(--border-accent);
              box-shadow: var(--shadow-lg);
            }
            .player-iframe-wrapper iframe {
              position: absolute;
              top: 0;
              left: 0;
              width: 100%;
              height: 100%;
            }
          `}</style>
        </div>
      );
    }
  }

  // 2. Empty Placeholder State
  if (!videoUrl) {
    return (
      <div className="video-placeholder-premium">
        <Film size={48} className="placeholder-icon animate-pulse-slow" />
        <h3>{t('player.noVideoTitle') || 'Tutorial Video'}</h3>
        <p>{t('player.noVideoDesc') || 'No workout video has been uploaded yet.'}</p>
        
        <style>{`
          .video-placeholder-premium {
            width: 100%;
            aspect-ratio: 16 / 9;
            background: linear-gradient(135deg, rgba(15, 23, 36, 0.95), rgba(17, 24, 39, 0.7));
            border: 2px dashed var(--border-accent);
            border-radius: var(--radius-lg);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            color: var(--text-muted);
            padding: 2.5rem;
            text-align: center;
            box-shadow: var(--card-shadow);
            border-color: rgba(59, 130, 246, 0.3);
          }
          .placeholder-icon {
            color: var(--accent-blue-light);
            margin-bottom: 1.25rem;
            opacity: 0.8;
          }
          .video-placeholder-premium h3 {
            font-size: 1.2rem;
            font-weight: 800;
            color: var(--text-primary);
            margin-bottom: 0.5rem;
            letter-spacing: -0.01em;
          }
          .video-placeholder-premium p {
            font-size: 0.95rem;
            color: var(--text-secondary);
            max-width: 320px;
            line-height: 1.5;
          }
          .animate-pulse-slow {
            animation: pulse 3s infinite ease-in-out;
          }
        `}</style>
      </div>
    );
  }

  // 3. Custom HTML5 Player
  return (
    <div 
      className={`premium-player-container ${isFullscreen ? 'fullscreen' : ''}`}
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => {
        if (isPlaying) {
          setShowControls(false);
          setIsSpeedOpen(false);
        }
      }}
    >
      {/* Actual HTML5 Video element */}
      <video
        ref={videoRef}
        src={cleanUrl}
        preload="metadata"
        poster={poster}
        onClick={togglePlay}
        playsInline
        className="premium-video-element"
      >
        Your browser does not support the video tag.
      </video>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="player-overlay loading-overlay">
          <Loader2 className="spinner spinner-icon" size={48} />
        </div>
      )}

      {/* Error Overlay */}
      {hasError && (
        <div className="player-overlay error-overlay">
          <AlertTriangle size={48} className="error-icon" />
          <h4>{t('player.videoLoadError') || 'Video Playback Error'}</h4>
          <p>{t('player.videoLoadErrorDesc') || 'Failed to stream the exercise file. Please check your network connection.'}</p>
          <button onClick={handleRetry} className="btn-retry">
            <RotateCcw size={16} /> {t('player.retry') || 'Retry'}
          </button>
        </div>
      )}

      {/* Play/Pause Center Indicator (Animates on click) */}
      {!isLoading && !hasError && (
        <div 
          className={`center-play-button ${!isPlaying ? 'visible' : ''}`}
          onClick={togglePlay}
        >
          <div className="circle-btn">
            {currentTime === duration && duration > 0 ? (
              <RotateCcw size={28} style={{ color: 'white' }} />
            ) : isPlaying ? (
              <Pause size={28} fill="white" style={{ color: 'white' }} />
            ) : (
              <Play size={28} fill="white" style={{ color: 'white', marginLeft: '4px' }} />
            )}
          </div>
        </div>
      )}

      {/* Controls Bar Overlay */}
      <div className={`premium-controls-bar ${showControls ? 'show' : ''}`}>
        
        {/* Progress Bar Container */}
        <div className="progress-bar-container">
          <input 
            type="range"
            min="0"
            max={duration || 100}
            value={currentTime}
            onChange={handleSeekChange}
            className="progress-slider"
            style={{
              background: `linear-gradient(to right, var(--accent-blue-light) ${(currentTime / (duration || 100)) * 100}%, rgba(255,255,255,0.15) ${(currentTime / (duration || 100)) * 100}%)`
            }}
          />
        </div>

        {/* Action Controls Row */}
        <div className="controls-row">
          
          <div className="left-controls">
            {/* Play Button */}
            <button className="control-btn" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>
              {currentTime === duration && duration > 0 ? (
                <RotateCcw size={20} />
              ) : isPlaying ? (
                <Pause size={20} fill="currentColor" />
              ) : (
                <Play size={20} fill="currentColor" />
              )}
            </button>

            {/* Volume control */}
            <div className="volume-control-wrapper">
              <button className="control-btn" onClick={toggleMute} aria-label={isMuted ? 'Unmute' : 'Mute'}>
                {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
              </button>
              <input 
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="volume-slider"
              />
            </div>

            {/* Time labels */}
            <div className="time-display">
              <span className="current-time">{formatVideoTime(currentTime)}</span>
              <span className="time-separator">/</span>
              <span className="duration-time">{formatVideoTime(duration)}</span>
            </div>
          </div>

          <div className="right-controls">
            {/* Speed controller */}
            <div className="speed-dropdown-wrapper">
              <button 
                className="control-btn speed-btn" 
                onClick={() => setIsSpeedOpen(!isSpeedOpen)}
                aria-label="Playback Speed"
              >
                <span>{playbackSpeed === 1 ? '1x' : `${playbackSpeed}x`}</span>
                <Settings size={14} className="speed-icon-cog" />
              </button>

              {isSpeedOpen && (
                <div className="speed-menu">
                  {[0.5, 1, 1.25, 1.5, 2].map((rate) => (
                    <button
                      key={rate}
                      className={`speed-option ${playbackSpeed === rate ? 'active' : ''}`}
                      onClick={() => changeSpeed(rate)}
                    >
                      {rate === 1 ? 'Normal' : `${rate}x`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* PiP Button */}
            {pipSupported && (
              <button className="control-btn" onClick={togglePip} title="Picture in Picture" aria-label="Picture in Picture">
                <Tv size={18} />
              </button>
            )}

            {/* Fullscreen Button */}
            <button className="control-btn" onClick={toggleFullscreen} aria-label="Fullscreen">
              {isFullscreen ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          </div>

        </div>
      </div>

      <style>{`
        .premium-player-container {
          position: relative;
          width: 100%;
          aspect-ratio: 16 / 9;
          background: #000;
          border-radius: var(--radius-lg);
          overflow: hidden;
          box-shadow: var(--shadow-lg);
          user-select: none;
          transition: border-color var(--transition-base);
          border: 1px solid var(--border-accent);
        }

        .premium-player-container:hover {
          border-color: rgba(59, 130, 246, 0.35);
        }

        .premium-player-container.fullscreen {
          width: 100vw !important;
          height: 100vh !important;
          aspect-ratio: auto !important;
          border-radius: 0 !important;
          border: none !important;
        }

        .premium-video-element {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
          cursor: pointer;
        }

        /* Overlays */
        .player-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background: rgba(7, 10, 19, 0.85);
          backdrop-filter: blur(4px);
          z-index: 4;
          text-align: center;
          padding: 24px;
        }

        .loading-overlay {
          background: rgba(7, 10, 19, 0.6);
        }

        .spinner-icon {
          color: var(--accent-blue-light);
        }

        .error-overlay {
          color: var(--text-primary);
        }

        .error-icon {
          color: var(--danger);
          margin-bottom: 16px;
        }

        .error-overlay h4 {
          font-size: 1.25rem;
          font-weight: 800;
          margin-bottom: 8px;
        }

        .error-overlay p {
          font-size: 0.9rem;
          color: var(--text-secondary);
          max-width: 380px;
          margin-bottom: 24px;
          line-height: 1.5;
        }

        .btn-retry {
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid var(--border-light);
          color: var(--text-primary);
          padding: 8px 20px;
          border-radius: var(--radius-full);
          font-size: 0.85rem;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.2s;
        }

        .btn-retry:hover {
          background: var(--accent-blue);
          border-color: var(--accent-blue-light);
          transform: translateY(-1px);
        }

        /* Center Play Button */
        .center-play-button {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          z-index: 3;
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.25s, transform 0.25s;
        }

        .center-play-button.visible {
          opacity: 1;
          pointer-events: auto;
        }

        .center-play-button .circle-btn {
          width: 70px;
          height: 70px;
          border-radius: 50%;
          background: rgba(15, 23, 36, 0.75);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          box-shadow: 0 10px 30px rgba(0,0,0,0.5);
          transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }

        .center-play-button .circle-btn:hover {
          transform: scale(1.1);
          background: rgba(37, 99, 235, 0.9);
          border-color: var(--accent-blue-light);
        }

        /* Custom controls bar */
        .premium-controls-bar {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          z-index: 5;
          background: linear-gradient(to top, rgba(7, 10, 19, 0.95) 0%, rgba(7, 10, 19, 0.5) 75%, transparent 100%);
          padding: 16px 20px 14px;
          opacity: 0;
          transform: translateY(5px);
          transition: opacity 0.3s ease, transform 0.3s ease;
          pointer-events: none;
        }

        .premium-controls-bar.show {
          opacity: 1;
          transform: translateY(0);
          pointer-events: auto;
        }

        .premium-player-container.fullscreen .premium-controls-bar {
          padding: 24px 32px 28px;
        }

        /* Progress Bar styles */
        .progress-bar-container {
          position: relative;
          width: 100%;
          margin-bottom: 12px;
          display: flex;
          align-items: center;
        }

        .progress-slider {
          -webkit-appearance: none;
          width: 100%;
          height: 6px;
          border-radius: 3px;
          outline: none;
          cursor: pointer;
          transition: height 0.15s;
        }

        .progress-slider::-webkit-slider-runnable-track {
          height: 6px;
          border-radius: 3px;
        }

        .progress-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #fff;
          box-shadow: 0 2px 6px rgba(0,0,0,0.4);
          cursor: pointer;
          margin-top: -4px;
          transition: transform 0.15s, background-color 0.15s;
        }

        .progress-slider::-webkit-slider-thumb:hover {
          transform: scale(1.25);
          background-color: var(--accent-blue-light);
        }

        /* Controls row */
        .controls-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .left-controls, .right-controls {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .control-btn {
          background: transparent;
          border: none;
          color: rgba(230, 238, 248, 0.85);
          cursor: pointer;
          width: 36px;
          height: 36px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.2s, color 0.2s;
        }

        .control-btn:hover {
          background: rgba(255, 255, 255, 0.08);
          color: var(--text-primary);
        }

        /* Volume controls */
        .volume-control-wrapper {
          display: flex;
          align-items: center;
          gap: 8px;
          overflow: hidden;
          width: 36px;
          transition: width 0.25s ease;
        }

        .volume-control-wrapper:hover {
          width: 130px;
        }

        .volume-slider {
          -webkit-appearance: none;
          width: 80px;
          height: 4px;
          border-radius: 2px;
          background: rgba(255, 255, 255, 0.25);
          outline: none;
          cursor: pointer;
        }

        .volume-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #fff;
          cursor: pointer;
        }

        .time-display {
          font-family: monospace;
          font-size: 0.85rem;
          color: var(--text-secondary);
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .duration-time {
          color: var(--text-muted);
        }

        /* Speed control */
        .speed-dropdown-wrapper {
          position: relative;
        }

        .speed-btn {
          width: auto;
          padding: 0 8px;
          font-size: 0.85rem;
          font-weight: 700;
          gap: 4px;
        }

        .speed-icon-cog {
          opacity: 0.6;
          transition: transform 0.3s;
        }

        .speed-btn:hover .speed-icon-cog {
          transform: rotate(30deg);
        }

        .speed-menu {
          position: absolute;
          bottom: 120%;
          right: 0;
          background: rgba(15, 23, 36, 0.95);
          backdrop-filter: blur(12px);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          padding: 6px;
          display: flex;
          flex-direction: column;
          min-width: 100px;
          box-shadow: var(--card-shadow);
          z-index: 10;
        }

        .speed-option {
          background: transparent;
          border: none;
          color: var(--text-secondary);
          font-size: 0.8rem;
          font-weight: 600;
          padding: 6px 12px;
          text-align: left;
          cursor: pointer;
          border-radius: var(--radius-sm);
          transition: all 0.15s;
        }

        .speed-option:hover {
          background: rgba(255, 255, 255, 0.05);
          color: var(--text-primary);
        }

        .speed-option.active {
          color: var(--accent-blue-light);
          background: rgba(59, 130, 246, 0.08);
        }
      `}</style>
    </div>
  );
};

export default VideoPlayer;
