import React, { useEffect } from 'react';
import { Phone, PhoneOff, Video } from 'lucide-react';
import './Call.css';

const IncomingCallModal = ({ caller, mode, onAccept, onDecline }) => {
  // Gentle Web Audio chime ringtone
  useEffect(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    let ctx;
    let intervalId;

    const playChime = () => {
      try {
        if (!ctx) ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.001, now + i * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.14 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.14);
          osc.stop(now + i * 0.14 + 0.48);
        });
      } catch {
        // Autoplay policy may block before user gesture
      }
    };

    playChime();
    intervalId = setInterval(playChime, 2400);

    return () => {
      clearInterval(intervalId);
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, []);

  return (
    <div className="call-overlay" role="dialog" aria-label="Incoming call">
      <div className="call-glass-top">
        <span style={{ fontSize: '0.85rem', letterSpacing: '0.5px', opacity: 0.9 }}>
          {mode === 'video' ? 'Incoming Video Call 🌸' : 'Incoming Voice Call 🌸'}
        </span>
        <h2 className="call-partner-title">{caller}</h2>
        <p className="call-subtitle">is calling you...</p>
      </div>

      <div className="call-avatar-pulse-wrap">
        <span className="call-pulse-ring" />
        <span className="call-pulse-ring delay" />
        <div className="call-avatar-circle">{caller?.charAt(0) || '?'}</div>
      </div>

      <div className="call-action-row">
        <button
          type="button"
          className="call-btn-circle decline"
          onClick={onDecline}
          aria-label="Decline call"
        >
          <PhoneOff size={26} />
        </button>

        <button
          type="button"
          className="call-btn-circle accept"
          onClick={onAccept}
          aria-label="Accept call"
        >
          {mode === 'video' ? <Video size={26} /> : <Phone size={26} />}
        </button>
      </div>
    </div>
  );
};

export default IncomingCallModal;
