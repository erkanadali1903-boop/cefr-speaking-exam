import type { CEFRLevel } from '@/types/exam';
import { CEFR_LEVELS, CEFR_ORDER } from '@/types/cefr';

export function scoreToCEFRLevel(totalPercent: number): CEFRLevel {
  if (totalPercent >= 90) return 'C2';
  if (totalPercent >= 75) return 'C1';
  if (totalPercent >= 60) return 'B2';
  if (totalPercent >= 45) return 'B1';
  if (totalPercent >= 30) return 'A2';
  return 'A1';
}

export function getLevelColor(level: CEFRLevel): string {
  return CEFR_LEVELS[level].color;
}

export function getLevelName(level: CEFRLevel): string {
  return CEFR_LEVELS[level].name;
}

export function getLevelDescription(level: CEFRLevel): string {
  return CEFR_LEVELS[level].description;
}

export function getLevelIndex(level: CEFRLevel): number {
  return CEFR_ORDER.indexOf(level);
}

export function getLevelProgress(level: CEFRLevel): number {
  const idx = getLevelIndex(level);
  return ((idx + 1) / CEFR_ORDER.length) * 100;
}
