export type Language = 'ro' | 'pl' | 'it';

export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type ExamPhase =
  | 'IDLE'
  | 'LANGUAGE_SELECT'
  | 'LEVEL_SELECT'
  | 'EXAM_READY'
  | 'LISTENING'
  | 'PROCESSING'
  | 'FEEDBACK'
  | 'COMPLETED'
  | 'RESULTS';

export interface Question {
  id: string;
  round: number;
  text: string;
  text_en: string;
  topic: string;
  expected_level: CEFRLevel;
  time_limit_seconds: number;
}

export interface RoundScore {
  grammar_accuracy: number;
  vocabulary_range: number;
  fluency: number;
  pronunciation: number;
  coherence_cohesion: number;
  total: number;
  cefr_level: CEFRLevel;
}

export interface Feedback {
  summary: string;
  summary_en: string;
  strengths: string[];
  improvements: string[];
}

export interface RoundResult {
  round: number;
  question_topic: string;
  scores: RoundScore;
  feedback: Feedback;
  transcription: string;
}

export interface MetricScore {
  score: number;
  max: number;
  percent: number;
}

export interface FinalResult {
  session_id: string;
  language: Language;
  final_score: {
    grammar_accuracy: MetricScore;
    vocabulary_range: MetricScore;
    fluency: MetricScore;
    pronunciation: MetricScore;
    coherence_cohesion: MetricScore;
    total: number;
    cefr_level: CEFRLevel;
    cefr_sublevel: string;
  };
  per_round: RoundResult[];
  examiner_summary: {
    text: string;
    recommended_level: CEFRLevel;
    next_steps: string[];
  };
}
