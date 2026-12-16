import React, { useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  SwitchCamera,
  Heart,
  PhoneOff,
} from 'lucide-react';
import './Call.css';

function formatCallDuration(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const ActiveCallOverlay = ({
  partner,
  mode,
  callState,
  localStream,
  remoteStream,
  isMuted,
  isCameraOff,
  elapsedSeconds,
  floatingHearts,
  onToggleMute,
  onToggleCamera,
  onFlipCamera,
  onSendHeart,
  onEndCall,
}) => {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const isVideo = mode === 'video';

  return (
    <div className={`call-overlay ${isVideo ? 'video-mode' : ''}`} role="dialog" aria-label="Active call">
      {/* Always bind audio output for audio calls */}
      {!isVideo && <audio ref={remoteAudioRef} autoPlay playsInline />}

      {isVideo && (
        <>
          <video ref={remoteVideoRef} className="remote-video" autoPlay playsInline />
          {localStream && (
            <video ref={localVideoRef} className="local-pip-video" autoPlay playsInline muted />
          )}
        </>
      )}

      <div className="call-glass-top">
        <h2 className="call-partner-title">{partner}</h2>
        <p className="call-subtitle">
          {callState === 'calling' ? 'Ringing...' : formatCallDuration(elapsedSeconds)}
        </p>
      </div>

      {!isVideo && (
        <div className="call-avatar-pulse-wrap">
          {callState === 'calling' && (
            <>
              <span className="call-pulse-ring" />
              <span className="call-pulse-ring delay" />
            </>
          )}
          <div className="call-avatar-circle">{partner?.charAt(0) || '?'}</div>
        </div>
      )}

      {/* Floating hearts from either side */}
      {floatingHearts.map((h) => (
        <span
          key={h.id}
          className="floating-call-heart"
          style={{ left: `${h.left}%` }}
        >
          {h.emoji}
        </span>
      ))}

      <div className="call-action-row">
        <button
          type="button"
          className={`call-btn-circle control ${isMuted ? 'active' : ''}`}
          onClick={onToggleMute}
          title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
        >
          {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        {isVideo && (
          <>
            <button
              type="button"
              className={`call-btn-circle control ${isCameraOff ? 'active' : ''}`}
              onClick={onToggleCamera}
              title={isCameraOff ? 'Turn Camera On' : 'Turn Camera Off'}
            >
              {isCameraOff ? <VideoOff size={20} /> : <Video size={20} />}
            </button>

            <button
              type="button"
              className="call-btn-circle control"
              onClick={onFlipCamera}
              title="Flip Camera"
            >
              <SwitchCamera size={20} />
            </button>
          </>
        )}

        <button
          type="button"
          className="call-btn-circle heart"
          onClick={() => onSendHeart('💖')}
          title="Send Floating Heart"
        >
          <Heart size={20} fill="currentColor" />
        </button>

        <button
          type="button"
          className="call-btn-circle end"
          onClick={onEndCall}
          title="End Call"
        >
          <PhoneOff size={22} />
        </button>
      </div>
    </div>
  );
};

export default ActiveCallOverlay;
