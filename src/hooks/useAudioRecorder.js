import { useState, useRef, useCallback, useEffect } from 'react';

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/aac',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [liveBars, setLiveBars] = useState(() => Array(24).fill(0.18));
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const startTimeRef = useRef(0);
  const timerRef = useRef(null);
  const rafRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const samplesRef = useRef([]);
  const resolveStopRef = useRef(null);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const computeWaveform24 = (samples) => {
    if (!samples || samples.length === 0) {
      return Array.from({ length: 24 }, (_, i) => 0.25 + ((i * 37) % 50) / 100);
    }
    const bars = [];
    const step = samples.length / 24;
    for (let i = 0; i < 24; i++) {
      const start = Math.floor(i * step);
      const end = Math.max(start + 1, Math.floor((i + 1) * step));
      let sum = 0;
      for (let j = start; j < end && j < samples.length; j++) {
        sum += samples[j];
      }
      const avg = sum / (end - start);
      bars.push(Number(Math.min(1, Math.max(0.14, avg)).toFixed(2)));
    }
    return bars;
  };

  const startRecording = useCallback(async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      samplesRef.current = [];
      startTimeRef.current = Date.now();
      setDuration(0);

      // Web Audio API analyser for live waveform
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const tickMeter = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteTimeDomainData(dataArray);
          let peak = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = Math.abs(dataArray[i] - 128) / 128;
            if (v > peak) peak = v;
          }
          const normalized = Math.min(1, Math.max(0.14, peak * 2.4));
          samplesRef.current.push(normalized);
          setLiveBars((prev) => [...prev.slice(1), normalized]);
          rafRef.current = requestAnimationFrame(tickMeter);
        };
        rafRef.current = requestAnimationFrame(tickMeter);
      }

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        const ext = actualMime.includes('mp4') || actualMime.includes('aac') ? 'mp4' : 'webm';
        const blob = new Blob(chunksRef.current, { type: actualMime });
        const finalDuration = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        const waveform = computeWaveform24(samplesRef.current);
        cleanup();
        setIsRecording(false);
        if (resolveStopRef.current) {
          resolveStopRef.current({ blob, duration: finalDuration, waveform, ext });
          resolveStopRef.current = null;
        }
      };

      recorder.start(150);
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 250);
    } catch (err) {
      console.error('Microphone error:', err);
      setError('Microphone permission is needed to record voice notes.');
      cleanup();
      setIsRecording(false);
    }
  }, [cleanup]);

  const stopRecording = useCallback(() => {
    return new Promise((resolve) => {
      if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
        resolve(null);
        return;
      }
      resolveStopRef.current = resolve;
      mediaRecorderRef.current.stop();
    });
  }, []);

  const cancelRecording = useCallback(() => {
    resolveStopRef.current = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanup();
      setIsRecording(false);
    }
    setDuration(0);
    setLiveBars(Array(24).fill(0.18));
  }, [cleanup]);

  return {
    isRecording,
    duration,
    liveBars,
    error,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
