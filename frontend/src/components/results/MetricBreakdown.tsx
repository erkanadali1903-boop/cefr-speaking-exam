import { motion } from 'framer-motion';
import { Card } from '@/components/shared/Card';
import type { MetricScore } from '@/types/exam';
import { METRIC_LABELS } from '@/types/cefr';
import { cn } from '@/utils/cn';

interface MetricBreakdownProps {
  metrics: Record<string, MetricScore>;
  className?: string;
}

const metricDescriptions: Record<string, string> = {
  grammar_accuracy: 'Correct use of grammar structures, verb conjugation, and sentence formation',
  vocabulary_range: 'Variety and appropriateness of vocabulary used in responses',
  fluency: 'Natural pace of speech, minimal hesitation and self-correction',
  pronunciation: 'Clarity of speech, correct stress and intonation patterns',
  coherence_cohesion: 'Logical organization of ideas, use of linking words and transitions',
};

function getColor(percent: number): string {
  if (percent >= 80) return '#22c55e';
  if (percent >= 60) return '#eab308';
  if (percent >= 40) return '#f97316';
  return '#ef4444';
}

export function MetricBreakdown({ metrics, className }: MetricBreakdownProps) {
  const entries = Object.entries(metrics);

  return (
    <div className={cn('grid gap-3 sm:grid-cols-2', className)}>
      {entries.map(([key, metric], i) => {
        const color = getColor(metric.percent);
        const label = METRIC_LABELS[key] || key;
        const description = metricDescriptions[key] || '';

        return (
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.08 }}
          >
            <Card variant="default" padding="sm">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-surface-100">{label}</h4>
                <span className="text-sm font-bold" style={{ color }}>
                  {metric.score}/{metric.max}
                </span>
              </div>

              {/* Progress bar */}
              <div className="relative h-2 w-full overflow-hidden rounded-full bg-surface-700 mb-2">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ backgroundColor: color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${metric.percent}%` }}
                  transition={{ duration: 0.8, delay: 0.3 + i * 0.1 }}
                />
              </div>

              <p className="text-xs text-surface-500 leading-relaxed">{description}</p>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
