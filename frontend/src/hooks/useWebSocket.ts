import { useEffect, useRef, useCallback, useState } from 'react';
import { ExamWebSocketClient } from '@/services/wsClient';
import { useExamStore } from '@/stores/examStore';
import type { RoundScore, Feedback, Question } from '@/types/exam';

interface UseWebSocketReturn {
  isConnected: boolean;
  sendAudioChunk: (chunk: ArrayBuffer, sequence: number, round: number) => void;
  sendAudioDone: (totalChunks: number, round: number, durationMs?: number) => void;
  connect: () => void;
  disconnect: () => void;
}

export function useWebSocket(sessionId: string | null): UseWebSocketReturn {
  const clientRef = useRef<ExamWebSocketClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const { setTranscription, setQuestion, setError, setPhase } = useExamStore();

  // Accumulate round_result + question/exam_complete into a single addRoundResult call
  const pendingRoundResult = useRef<{
    round: number;
    scores: RoundScore;
    feedback: Feedback;
  } | null>(null);

  const connect = useCallback(() => {
    if (!sessionId || clientRef.current?.isConnected) return;

    const client = new ExamWebSocketClient(sessionId, {
      onOpen: () => setIsConnected(true),
      onClose: () => setIsConnected(false),
      onTranscriptPartial: (text: string) => setTranscription(text),
      onTranscriptFinal: (text: string) => setTranscription(text),
      onRoundResult: (round: number, scores: RoundScore, feedback: Feedback) => {
        // Store pending result; next message will be either 'question' or 'exam_complete'
        pendingRoundResult.current = { round, scores, feedback };
      },
      onNextQuestion: (question: Question) => {
        const pending = pendingRoundResult.current;
        if (pending) {
          const { addRoundResult } = useExamStore.getState();
          const roundResult = {
            round: pending.round,
            question_topic: question.topic,
            scores: pending.scores,
            feedback: pending.feedback,
            transcription: useExamStore.getState().transcription,
          };
          addRoundResult(roundResult, question, false);
          pendingRoundResult.current = null;
        } else {
          setQuestion(question);
        }
      },
      onExamComplete: (_sessionId: string, _finalLevel: string) => {
        const pending = pendingRoundResult.current;
        if (pending) {
          const { addRoundResult } = useExamStore.getState();
          const roundResult = {
            round: pending.round,
            question_topic: '',
            scores: pending.scores,
            feedback: pending.feedback,
            transcription: useExamStore.getState().transcription,
          };
          addRoundResult(roundResult, null, true);
          pendingRoundResult.current = null;
        } else {
          setPhase('COMPLETED');
        }
      },
      onError: (_code: string, message: string) => setError(message),
    });

    client.connect();
    clientRef.current = client;
  }, [sessionId, setTranscription, setQuestion, setError, setPhase]);

  const disconnect = useCallback(() => {
    clientRef.current?.disconnect();
    clientRef.current = null;
    setIsConnected(false);
  }, []);

  const sendAudioChunk = useCallback((chunk: ArrayBuffer, sequence: number, round: number) => {
    clientRef.current?.sendAudioChunk(chunk, sequence, round);
  }, []);

  const sendAudioDone = useCallback((totalChunks: number, round: number, durationMs?: number) => {
    clientRef.current?.sendAudioDone(totalChunks, round, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      clientRef.current?.disconnect();
    };
  }, []);

  return { isConnected, sendAudioChunk, sendAudioDone, connect, disconnect };
}
