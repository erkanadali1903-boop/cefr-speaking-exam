import type { Question, FinalResult, RoundResult, Language, CEFRLevel } from './exam';

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  meta?: {
    total: number;
    page: number;
    limit: number;
  };
}

export interface StartSessionRequest {
  language: Language;
  target_level?: CEFRLevel;
  auto_detect: boolean;
}

export interface StartSessionResponse {
  session_id: string;
  language: Language;
  target_level: CEFRLevel | null;
  auto_detect: boolean;
  total_rounds: number;
  current_round: number;
  question: Question;
}

export interface SubmitAnswerTranscription {
  text: string;
  language_detected: string;
  confidence: number;
}

export interface SubmitAnswerScores {
  grammar_accuracy: number;
  vocabulary_range: number;
  fluency: number;
  pronunciation: number;
  coherence_cohesion: number;
  total: number;
  cefr_level: CEFRLevel;
}

export interface SubmitAnswerFeedback {
  summary: string;
  summary_en: string;
  strengths: string[];
  improvements: string[];
}

export interface SubmitAnswerResponse {
  session_id: string;
  round: number;
  transcription: SubmitAnswerTranscription;
  scores: SubmitAnswerScores;
  feedback: SubmitAnswerFeedback;
  detected_errors: string[];
  next_question: Question | null;
}

export interface SessionStatusResponse {
  session_id: string;
  language: Language;
  current_round: number;
  total_rounds: number;
  phase: string;
  is_complete: boolean;
}

export interface SessionResultsResponse extends FinalResult {}

export interface TTSRequest {
  text: string;
  language: Language;
}
