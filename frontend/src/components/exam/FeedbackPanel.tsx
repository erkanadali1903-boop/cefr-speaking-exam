import { motion } from 'framer-motion';
import { Button } from '@/components/shared/Button';
import { Card } from '@/components/shared/Card';
import type { RoundResult } from '@/types/exam';
import { getLevelColor } from '@/utils/cefrLevel';
import { cn } from '@/utils/cn';

interface FeedbackPanelProps {
  result: RoundResult;
  currentRound: number;
  totalRounds: number;
  onNext: () => void;
  className?: string;
}

export function FeedbackPanel({ result, currentRound, totalRounds, onNext, className }: FeedbackPanelProps) {
  const isLastRound = currentRound >= totalRounds;
  const levelColor = getLevelColor(result.scores.cefr_level);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
      className={cn('flex flex-col items-center gap-6 px-4', className)}
    >
      {/* Score header */}
      <div className="flex items-center gap-6">
        {/* Animated score */}
        <motion.div
          className="flex flex-col items-center"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: 'spring', stiffness: 300, damping: 15 }}
        >
          <AnimatedNumber value={result.scores.total} />
          <span className="text-sm text-surface-400">Round Score</span>
        </motion.div>

        {/* CEFR badge */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.4, type: 'spring', stiffness: 300, damping: 15 }}
          className="flex h-16 w-16 items-center justify-center rounded-full border-2"
          style={{ borderColor: levelColor, color: levelColor }}
        >
          <span className="text-2xl font-extrabold">{result.scores.cefr_level}</span>
        </motion.div>
      </div>

      {/* Feedback card */}
      <Card variant="glass" className="w-full max-w-lg">
        <p className="mb-4 text-sm text-surface-200">{result.feedback.summary_en}</p>

        {/* Strengths */}
        {result.feedback.strengths.length > 0 && (
          <div className="mb-4">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-green-400">
              Strengths
            </h4>
            <ul className="space-y-1.5">
              {result.feedback.strengths.map((s, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.1 }}
                  className="flex items-start gap-2 text-sm text-surface-300"
                >
                  <svg className="mt-0.5 h-4 w-4 shrink-0 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {s}
                </motion.li>
              ))}
            </ul>
          </div>
        )}

        {/* Improvements */}
        {result.feedback.improvements.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-yellow-400">
              Areas to Improve
            </h4>
            <ul className="space-y-1.5">
              {result.feedback.improvements.map((imp, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.7 + i * 0.1 }}
                  className="flex items-start gap-2 text-sm text-surface-300"
                >
                  <svg className="mt-0.5 h-4 w-4 shrink-0 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                  {imp}
                </motion.li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* Next button */}
      <Button size="lg" onClick={onNext}>
        {isLastRound ? 'View Results' : `Next Question (${currentRound + 1}/${totalRounds})`}
      </Button>
    </motion.div>
  );
}

function AnimatedNumber({ value }: { value: number }) {
  return (
    <motion.span
      className="text-4xl font-extrabold text-surface-100"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {Math.round(value)}
    </motion.span>
  );
}
