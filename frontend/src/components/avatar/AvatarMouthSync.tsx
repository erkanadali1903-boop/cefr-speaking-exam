import { useEffect, useRef } from 'react';
import type { MouthState } from '@/hooks/useAvatar';

interface AvatarMouthSyncProps {
  audioElement: HTMLAudioElement | null;
  onMouthStateChange: (state: MouthState) => void;
  isActive: boolean;
}

export function AvatarMouthSync({ audioElement, onMouthStateChange, isActive }: AvatarMouthSyncProps) {
  const animFrameRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!audioElement || !isActive) {
      onMouthStateChange('closed');
      return;
    }

    try {
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaElementSource(audioElement);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      function updateMouth() {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);

        const avg = dataArray.reduce((sum, val) => sum + val, 0) / dataArray.length;
        const normalized = avg / 255;

        let state: MouthState;
        if (normalized < 0.1) state = 'closed';
        else if (normalized < 0.25) state = 'slightly_open';
        else if (normalized < 0.5) state = 'open';
        else state = 'wide';

        onMouthStateChange(state);
        animFrameRef.current = requestAnimationFrame(updateMouth);
      }

      animFrameRef.current = requestAnimationFrame(updateMouth);
    } catch {
      // Audio context creation can fail
    }

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      analyserRef.current = null;
      audioCtxRef.current?.close();
      audioCtxRef.current = null;
      onMouthStateChange('closed');
    };
  }, [audioElement, isActive, onMouthStateChange]);

  return null;
}
