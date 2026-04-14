import type { CEFRLevel, Language } from './exam';

export interface CEFRLevelInfo {
  name: string;
  color: string;
  description: string;
}

export interface LanguageInfo {
  name: string;
  nameEn: string;
  flag: string;
  greeting: string;
}

export const LANGUAGES: Record<Language, LanguageInfo> = {
  ro: { name: 'Romana', nameEn: 'Romanian', flag: '\u{1F1F7}\u{1F1F4}', greeting: 'Buna ziua!' },
  pl: { name: 'Polski', nameEn: 'Polish', flag: '\u{1F1F5}\u{1F1F1}', greeting: 'Dzien dobry!' },
  it: { name: 'Italiano', nameEn: 'Italian', flag: '\u{1F1EE}\u{1F1F9}', greeting: 'Buongiorno!' },
};

export const CEFR_LEVELS: Record<CEFRLevel, CEFRLevelInfo> = {
  A1: { name: 'Beginner', color: '#22c55e', description: 'Can understand and use basic phrases' },
  A2: { name: 'Elementary', color: '#84cc16', description: 'Can communicate in simple, routine tasks' },
  B1: { name: 'Intermediate', color: '#eab308', description: 'Can deal with most travel situations' },
  B2: { name: 'Upper Intermediate', color: '#f97316', description: 'Can interact with fluency and spontaneity' },
  C1: { name: 'Advanced', color: '#ef4444', description: 'Can express ideas fluently and spontaneously' },
  C2: { name: 'Proficiency', color: '#a855f7', description: 'Can understand virtually everything heard or read' },
};

export const CEFR_ORDER: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const METRIC_LABELS: Record<string, string> = {
  grammar_accuracy: 'Grammar Accuracy',
  vocabulary_range: 'Vocabulary Range',
  fluency: 'Fluency',
  pronunciation: 'Pronunciation',
  coherence_cohesion: 'Coherence & Cohesion',
};
