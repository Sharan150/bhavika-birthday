import { useState, useEffect, useRef, useCallback } from 'react';
import { ref, onValue, set, update, push, remove, onDisconnect } from 'firebase/database';
import confetti from 'canvas-confetti';
import { db } from '../firebase';

const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function useWebRTC(currentUser, partner) {
  const [activeCall, setActiveCall] = useState(null);
  const [callState, setCallState] = useState('idle'); // idle | calling | incoming | connected
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [floatingHearts, setFloatingHearts] = useState([]);
  const [callError, setCallError] = useState('');

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const activeCallRef = useRef(null);
  const queuedCandidatesRef = useRef([]);
  const processedCandidateKeysRef = useRef(new Set());
  const seenReactionIdsRef = useRef(new Set());
  const roleRef = useRef(null); // 'caller' | 'callee'
  const timerRef = useRef(null);

  const cleanupPeer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    queuedCandidatesRef.current = [];
    processedCandidateKeysRef.current = new Set();
    roleRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setElapsedSeconds(0);
    setCallState('idle');
  }, []);

  const triggerHeartBurst = useCallback((emoji = '💖') => {
    const id = `${Date.now()}-${Math.random()}`;
    setFloatingHearts((prev) => [...prev.slice(-10), { id, emoji, left: 20 + Math.random() * 60 }]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1800);

    try {
      confetti({
        particleCount: 18,
        spread: 65,
        origin: { y: 0.72 },
        colors: ['#ff4d88', '#ffb3c6', '#ffd6e0', '#ff8fab'],
      });
    } catch {
      // Ignore confetti errors in headless/restricted contexts
    }
  }, []);

  const flushCandidateQueue = useCallback(async (pc) => {
    while (queuedCandidatesRef.current.length > 0) {
      const cand = queuedCandidatesRef.current.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch (err) {
        console.warn('Error flushing ICE candidate:', err);
      }
    }
  }, []);

  // Listen globally to calls/activeCall
  useEffect(() => {
    if (!currentUser) return;
    const activeCallDbRef = ref(db, 'calls/activeCall');

    const unsub = onValue(activeCallDbRef, async (snap) => {
      const data = snap.val();
      activeCallRef.current = data;
      setActiveCall(data);

      if (!data || data.status === 'ended') {
        if (pcRef.current || roleRef.current) {
          cleanupPeer();
        } else {
          setCallState('idle');
        }
        return;
      }

      // Incoming call for me
      if (data.callee === currentUser && data.status === 'ringing' && !roleRef.current) {
        const ageMs = Date.now() - (data.createdAt || Date.now());
        if (ageMs < 120000) {
          setCallState('incoming');
        }
        return;
      }

      // Caller receives callee's answer
      if (
        roleRef.current === 'caller' &&
        data.caller === currentUser &&
        data.answer &&
        pcRef.current &&
        !pcRef.current.currentRemoteDescription
      ) {
        try {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(data.answer));
          await flushCandidateQueue(pcRef.current);
          setCallState('connected');
        } catch (err) {
          console.error('Error setting remote answer:', err);
        }
      }

      if (data.status === 'connected' && roleRef.current) {
        setCallState('connected');
      }
    });

    return () => unsub();
  }, [currentUser, cleanupPeer, flushCandidateQueue]);

  // Listen to ICE candidates from the remote peer
  useEffect(() => {
    if (!currentUser || (callState !== 'calling' && callState !== 'connected')) return;
    const remoteRole = roleRef.current === 'caller' ? 'callee' : 'caller';
    const candRef = ref(db, `calls/iceCandidates/${remoteRole}`);

    const unsub = onValue(candRef, async (snap) => {
      const val = snap.val();
      if (!val || !pcRef.current) return;
      for (const [key, cand] of Object.entries(val)) {
        if (processedCandidateKeysRef.current.has(key)) continue;
        processedCandidateKeysRef.current.add(key);

        if (pcRef.current.remoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
          } catch (err) {
            console.warn('addIceCandidate error:', err);
          }
        } else {
          queuedCandidatesRef.current.push(cand);
        }
      }
    });

    return () => unsub();
  }, [currentUser, callState]);

  // Listen to live call reactions
  useEffect(() => {
    if (callState !== 'connected') {
      seenReactionIdsRef.current = new Set();
      return;
    }

    const reactionsRef = ref(db, 'calls/callReactions');
    const unsub = onValue(reactionsRef, (snap) => {
      const val = snap.val();
      if (!val) return;
      Object.entries(val).forEach(([id, item]) => {
        if (!seenReactionIdsRef.current.has(id)) {
          seenReactionIdsRef.current.add(id);
          if (Date.now() - (item.timestamp || 0) < 10000) {
            triggerHeartBurst(item.emoji || '💖');
          }
        }
      });
    });

    return () => unsub();
  }, [callState, triggerHeartBurst]);

  // Live call duration timer
  useEffect(() => {
    if (callState === 'connected') {
      setElapsedSeconds(0);
      timerRef.current = setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [callState]);

  const createPeerConnection = useCallback((myRole, stream) => {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const remote = new MediaStream();
    remoteStreamRef.current = remote;
    setRemoteStream(remote);

    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((t) => {
        remote.addTrack(t);
      });
      if (!event.streams[0] && event.track) {
        remote.addTrack(event.track);
      }
      setRemoteStream(new MediaStream(remote.getTracks()));
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        push(ref(db, `calls/iceCandidates/${myRole}`), event.candidate.toJSON()).catch(() => {});
      }
    };

    pcRef.current = pc;
    return pc;
  }, []);

  const startCall = useCallback(
    async (mode = 'video') => {
      setCallError('');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: mode === 'video' ? { facingMode: 'user' } : false,
        });

        localStreamRef.current = stream;
        setLocalStream(stream);
        setFacingMode('user');
        roleRef.current = 'caller';
        setCallState('calling');

        await remove(ref(db, 'calls'));
        onDisconnect(ref(db, 'calls')).remove().catch(() => {});

        const pc = createPeerConnection('caller', stream);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const callId = `call-${Date.now()}`;
        await set(ref(db, 'calls/activeCall'), {
          callId,
          caller: currentUser,
          callee: partner,
          mode,
          status: 'ringing',
          offer: { type: offer.type, sdp: offer.sdp },
          createdAt: Date.now(),
        });
      } catch (err) {
        console.error('Failed to start call:', err);
        setCallError('Camera or microphone access was denied.');
        cleanupPeer();
      }
    },
    [currentUser, partner, createPeerConnection, cleanupPeer]
  );

  const acceptCall = useCallback(async () => {
    const call = activeCallRef.current;
    if (!call || !call.offer) return;
    setCallError('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: call.mode === 'video' ? { facingMode: 'user' } : false,
      });

      localStreamRef.current = stream;
      setLocalStream(stream);
      setFacingMode('user');
      roleRef.current = 'callee';

      onDisconnect(ref(db, 'calls')).remove().catch(() => {});

      const pc = createPeerConnection('callee', stream);
      await pc.setRemoteDescription(new RTCSessionDescription(call.offer));
      await flushCandidateQueue(pc);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await update(ref(db, 'calls/activeCall'), {
        answer: { type: answer.type, sdp: answer.sdp },
        status: 'connected',
      });

      setCallState('connected');
    } catch (err) {
      console.error('Failed to accept call:', err);
      setCallError('Could not access microphone/camera.');
      await remove(ref(db, 'calls')).catch(() => {});
      cleanupPeer();
    }
  }, [createPeerConnection, flushCandidateQueue, cleanupPeer]);

  const endCall = useCallback(async () => {
    cleanupPeer();
    try {
      await remove(ref(db, 'calls'));
    } catch {
      // Ignore cleanup network errors
    }
  }, [cleanupPeer]);

  const declineCall = useCallback(async () => {
    cleanupPeer();
    try {
      await remove(ref(db, 'calls'));
    } catch {
      // Ignore
    }
  }, [cleanupPeer]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextMuted = !isMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  }, [isMuted]);

  const toggleCamera = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextOff = !isCameraOff;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  }, [isCameraOff]);

  const flipCamera = useCallback(async () => {
    if (!localStreamRef.current || !pcRef.current) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
      });
      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return;

      const sender = pcRef.current
        .getSenders()
        .find((s) => s.track && s.track.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newVideoTrack);
      }

      const oldVideoTrack = localStreamRef.current.getVideoTracks()[0];
      if (oldVideoTrack) {
        localStreamRef.current.removeTrack(oldVideoTrack);
        oldVideoTrack.stop();
      }
      localStreamRef.current.addTrack(newVideoTrack);
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      setFacingMode(nextFacing);
    } catch (err) {
      console.warn('Could not flip camera:', err);
    }
  }, [facingMode]);

  const sendCallReaction = useCallback(
    (emoji = '💖') => {
      push(ref(db, 'calls/callReactions'), {
        from: currentUser,
        emoji,
        timestamp: Date.now(),
      }).catch(() => {});
    },
    [currentUser]
  );

  return {
    activeCall,
    callState,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    elapsedSeconds,
    floatingHearts,
    callError,
    clearCallError: () => setCallError(''),
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    flipCamera,
    sendCallReaction,
  };
}
