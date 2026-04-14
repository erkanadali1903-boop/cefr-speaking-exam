import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from '@/components/shared/Card';
import { LANGUAGES, CEFR_LEVELS } from '@/types/cefr';
import type { FinalResult } from '@/types/exam';
import { formatDate } from '@/utils/formatters';
import { cn } from '@/utils/cn';

interface HistoryEntry extends FinalResult {
  date: string;
}

interface HistoryListProps {
  className?: string;
}

export function HistoryList({ className }: HistoryListProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem('cefr-exam-history') || '[]');
      setHistory(data);
    } catch {
      setHistory([]);
    }
  }, []);

  if (history.length === 0) return null;

  return (
    <div className={cn('w-full', className)}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="mb-3 flex w-full items-center gap-2 text-left"
      >
        <h3 className="text-lg font-semibold text-surface-100">Past Exams</h3>
        <motion.svg
          className="h-4 w-4 text-surface-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          animate={{ rotate: isExpanded ? 180 : 0 }}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </motion.svg>
        <span className="text-sm text-surface-500">({history.length})</span>
      </button>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="space-y-2 overflow-hidden"
          >
            {history.slice(0, 10).map((entry, i) => {
              const lang = LANGUAGES[entry.language];
              const levelInfo = CEFR_LEVELS[entry.final_score.cefr_level];

              return (
                <Card key={i} variant="default" padding="sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-xl" role="img" aria-label={lang?.nameEn}>
                        {lang?.flag}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-surface-200">
                          {lang?.nameEn} Exam
                        </p>
                        <p className="text-xs text-surface-500">
                          {formatDate(entry.date)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-surface-300">
                        {Math.round(entry.final_score.total)}pts
                      </span>
                      <span
                        className="cefr-badge"
                        style={{ backgroundColor: `${levelInfo?.color}20`, color: levelInfo?.color }}
                      >
                        {entry.final_score.cefr_level}
                      </span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
