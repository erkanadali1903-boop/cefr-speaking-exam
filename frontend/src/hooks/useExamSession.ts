import { useCallback } from 'react';
import { useExamStore } from '@/stores/examStore';
import { useWebSocket } from './useWebSocket';
import { useAudioRecorder } from './useAudioRecorder';
import { useSpeechSynthesis } from './useSpeechSynthesis';

export function useExamSession() {
  const store = useExamStore();
  const ws = useWebSocket(store.sessionId);
  const recorder = useAudioRecorder();
  const tts = useSpeechSynthesis();

  const beginListening = useCallback(async () => {
    store.setPhase('LISTENING');
    await recorder.startRecording();
  }, [store, recorder]);

  const finishListening = useCallback(async () => {
    const blob = await recorder.stopRecording();
    if (blob) {
      await store.submitAnswer(blob);
    }
  }, [store, recorder]);

  const speakQuestion = useCallback(async () => {
    if (store.currentQuestion && store.language) {
      await tts.speak(store.currentQuestion.text, store.language);
    }
  }, [store.currentQuestion, store.language, tts]);

  return {
    ...store,
    ws,
    recorder,
    tts,
    beginListening,
    finishListening,
    speakQuestion,
  };
}
