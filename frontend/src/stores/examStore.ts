import { create } from 'zustand';
import type { Language, CEFRLevel, ExamPhase, Question, RoundResult, FinalResult } from '@/types/exam';
import { api } from '@/services/api';

interface ExamState {
  phase: ExamPhase;
  sessionId: string | null;
  language: Language | null;
  targetLevel: CEFRLevel | 'auto' | null;
  currentRound: number;
  totalRounds: number;
  currentQuestion: Question | null;
  roundResults: RoundResult[];
  finalResult: FinalResult | null;
  transcription: string;
  error: string | null;
  isLoading: boolean;

  selectLanguage: (lang: Language) => void;
  selectLevel: (level: CEFRLevel | 'auto') => void;
  startExam: () => Promise<void>;
  setPhase: (phase: ExamPhase) => void;
  setQuestion: (question: Question) => void;
  setTranscription: (text: string) => void;
  submitAnswer: (audioBlob: Blob) => Promise<void>;
  addRoundResult: (result: RoundResult, nextQuestion: Question | null, isComplete: boolean) => void;
  nextRound: () => void;
  showResults: () => Promise<void>;
  setError: (error: string | null) => void;
  reset: () => void;
}

const INITIAL_STATE = {
  phase: 'IDLE' as ExamPhase,
  sessionId: null,
  language: null,
  targetLevel: null,
  currentRound: 1,
  totalRounds: 5,
  currentQuestion: null,
  roundResults: [],
  finalResult: null,
  transcription: '',
  error: null,
  isLoading: false,
};

export const useExamStore = create<ExamState>((set, get) => ({
  ...INITIAL_STATE,

  selectLanguage: (lang: Language) => {
    set({ language: lang, phase: 'LEVEL_SELECT' });
  },

  selectLevel: (level: CEFRLevel | 'auto') => {
    set({ targetLevel: level });
  },

  startExam: async () => {
    const { language, targetLevel } = get();
    if (!language) return;

    set({ isLoading: true, error: null });

    try {
      const cefrLevel = targetLevel === 'auto' ? undefined : (targetLevel ?? undefined);
      const response = await api.startSession(language, cefrLevel);

      if (!response.success || !response.data) {
        set({ error: response.error || 'Failed to start session', isLoading: false });
        return;
      }

      const { session_id, total_rounds, current_round, question } = response.data;

      set({
        sessionId: session_id,
        totalRounds: total_rounds,
        currentRound: current_round,
        currentQuestion: question,
        phase: 'EXAM_READY',
        isLoading: false,
      });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to start exam',
        isLoading: false,
      });
    }
  },

  setPhase: (phase: ExamPhase) => set({ phase }),

  setQuestion: (question: Question) => set({ currentQuestion: question }),

  setTranscription: (text: string) => set({ transcription: text }),

  submitAnswer: async (audioBlob: Blob) => {
    const { sessionId, currentRound } = get();
    if (!sessionId) return;

    set({ phase: 'PROCESSING', isLoading: true, error: null });

    try {
      const response = await api.submitAnswer(sessionId, audioBlob, currentRound);

      if (!response.success || !response.data) {
        set({ error: response.error || 'Failed to submit answer', isLoading: false });
        return;
      }

      const data = response.data;
      const roundResult: RoundResult = {
        round: data.round,
        question_topic: get().currentQuestion?.topic || '',
        scores: data.scores,
        feedback: data.feedback,
        transcription: data.transcription.text,
      };
      const isComplete = data.next_question === null;
      get().addRoundResult(roundResult, data.next_question, isComplete);
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to submit answer',
        isLoading: false,
        phase: 'LISTENING',
      });
    }
  },

  addRoundResult: (result: RoundResult, nextQuestion: Question | null, isComplete: boolean) => {
    set((state) => ({
      roundResults: [...state.roundResults, result],
      phase: 'FEEDBACK',
      isLoading: false,
      currentQuestion: nextQuestion ?? state.currentQuestion,
      ...(isComplete ? {} : {}),
    }));

    if (isComplete) {
      set({ phase: 'FEEDBACK' });
    }
  },

  nextRound: () => {
    const { currentRound, totalRounds, currentQuestion } = get();

    if (currentRound >= totalRounds) {
      set({ phase: 'COMPLETED' });
      return;
    }

    set({
      currentRound: currentRound + 1,
      phase: 'EXAM_READY',
      transcription: '',
      currentQuestion: currentQuestion,
    });
  },

  showResults: async () => {
    const { sessionId } = get();
    if (!sessionId) return;

    set({ isLoading: true });

    try {
      const response = await api.getResults(sessionId);

      if (response.success && response.data) {
        const finalResult = response.data as FinalResult;
        set({ finalResult, phase: 'RESULTS', isLoading: false });

        saveToHistory(finalResult);
      } else {
        set({ error: response.error || 'Failed to get results', isLoading: false, phase: 'RESULTS' });
      }
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to fetch results',
        isLoading: false,
        phase: 'RESULTS',
      });
    }
  },

  setError: (error: string | null) => set({ error }),

  reset: () => set({ ...INITIAL_STATE, phase: 'LANGUAGE_SELECT' }),
}));

function saveToHistory(result: FinalResult): void {
  try {
    const key = 'cefr-exam-history';
    const existing = JSON.parse(localStorage.getItem(key) || '[]') as Array<FinalResult & { date: string }>;
    existing.unshift({ ...result, date: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(existing.slice(0, 20)));
  } catch {
    // localStorage not available
  }
}
