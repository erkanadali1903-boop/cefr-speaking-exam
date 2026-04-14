import { useState, useCallback, useEffect, useRef } from 'react';

export type AvatarExpression = 'neutral' | 'speaking' | 'listening' | 'thinking' | 'happy';
export type MouthState = 'closed' | 'slightly_open' | 'open' | 'wide';

interface UseAvatarReturn {
  expression: AvatarExpression;
  mouthState: MouthState;
  isSpeaking: boolean;
  setExpression: (expr: AvatarExpression) => void;
  startSpeaking: () => void;
  stopSpeaking: () => void;
  startListening: () => void;
  startThinking: () => void;
  setNeutral: () => void;
  setHappy: () => void;
}

const MOUTH_SEQUENCE: MouthState[] = ['closed', 'slightly_open', 'open', 'wide', 'open', 'slightly_open'];

export function useAvatar(): UseAvatarReturn {
  const [expression, setExpression] = useState<AvatarExpression>('neutral');
  const [mouthState, setMouthState] = useState<MouthState>('closed');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const mouthIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sequenceIndexRef = useRef(0);

  const startSpeaking = useCallback(() => {
    setIsSpeaking(true);
    setExpression('speaking');
    sequenceIndexRef.current = 0;

    mouthIntervalRef.current = setInterval(() => {
      const idx = sequenceIndexRef.current % MOUTH_SEQUENCE.length;
      const state = MOUTH_SEQUENCE[idx];
      if (state) {
        setMouthState(state);
      }
      sequenceIndexRef.current++;
    }, 120);
  }, []);

  const stopSpeaking = useCallback(() => {
    setIsSpeaking(false);
    setMouthState('closed');
    if (mouthIntervalRef.current) {
      clearInterval(mouthIntervalRef.current);
      mouthIntervalRef.current = null;
    }
    setExpression('neutral');
  }, []);

  const startListening = useCallback(() => {
    stopSpeaking();
    setExpression('listening');
    setMouthState('closed');
  }, [stopSpeaking]);

  const startThinking = useCallback(() => {
    stopSpeaking();
    setExpression('thinking');
  }, [stopSpeaking]);

  const setNeutral = useCallback(() => {
    stopSpeaking();
    setExpression('neutral');
  }, [stopSpeaking]);

  const setHappy = useCallback(() => {
    stopSpeaking();
    setExpression('happy');
    setMouthState('slightly_open');
  }, [stopSpeaking]);

  useEffect(() => {
    return () => {
      if (mouthIntervalRef.current) {
        clearInterval(mouthIntervalRef.current);
      }
    };
  }, []);

  return {
    expression,
    mouthState,
    isSpeaking,
    setExpression,
    startSpeaking,
    stopSpeaking,
    startListening,
    startThinking,
    setNeutral,
    setHappy,
  };
}
