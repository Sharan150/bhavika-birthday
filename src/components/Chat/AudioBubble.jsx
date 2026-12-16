import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause } from 'lucide-react';

const SPEEDS = [1, 1.5, 2];

function formatTime(secs) {
  const s = Math.max(0, Math.floor(secs || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

const AudioBubble = ({ src, duration = 0, waveform = [], variant = 'received' }) => {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration);
  const [speedIndex, setSpeedIndex] = useState(0);

  const bars =
    Array.isArray(waveform) && waveform.length >= 12
      ? waveform.slice(0, 24)
      : Array.from({ length: 24 }, (_, i) => 0.25 + ((Math.sin(i * 1.4) + 1) * 0.34));

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : totalDuration;
      setCurrentTime(audio.currentTime);
      if (dur > 0) {
        setProgress(Math.min(1, audio.currentTime / dur));
      }
    };

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotalDuration(audio.duration);
      }
    };

    const onEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
    };
  }, [totalDuration]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        audio.playbackRate = SPEEDS[speedIndex];
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        console.error('Audio play error:', err);
      }
    }
  };

  const cycleSpeed = () => {
    const nextIdx = (speedIndex + 1) % SPEEDS.length;
    setSpeedIndex(nextIdx);
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEEDS[nextIdx];
    }
  };

  const handleSeek = (idx) => {
    const audio = audioRef.current;
    if (!audio) return;
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : totalDuration;
    if (dur > 0) {
      const ratio = idx / bars.length;
      audio.currentTime = ratio * dur;
      setProgress(ratio);
      setCurrentTime(audio.currentTime);
    }
  };

  return (
    <div className={`audio-bubble ${variant}`}>
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        className="audio-play-btn"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
      >
        {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
      </button>

      <div className="audio-wave-wrap">
        <div className="audio-waveform" role="slider" aria-label="Audio progress" aria-valuenow={Math.round(progress * 100)}>
          {bars.map((amp, idx) => {
            const active = idx / bars.length <= progress;
            return (
              <span
                key={idx}
                className={`audio-bar ${active ? 'active' : ''}`}
                style={{ height: `${Math.round(Math.max(0.18, amp) * 24)}px` }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSeek(idx);
                }}
              />
            );
          })}
        </div>
        <div className="audio-meta-row">
          <span>{isPlaying ? formatTime(currentTime) : formatTime(totalDuration || duration)}</span>
          <button
            type="button"
            className="audio-speed-btn"
            onClick={(e) => {
              e.stopPropagation();
              cycleSpeed();
            }}
          >
            {SPEEDS[speedIndex]}x
          </button>
        </div>
      </div>
    </div>
  );
};

export default AudioBubble;
