import { motion } from 'framer-motion';
import { Button } from '@/components/shared/Button';
import { Card } from '@/components/shared/Card';
import { CEFRGauge } from './CEFRGauge';
import { RadarChart } from './RadarChart';
import { MetricBreakdown } from './MetricBreakdown';
import { HistoryList } from './HistoryList';
import type { FinalResult } from '@/types/exam';
import { CEFR_LEVELS, LANGUAGES } from '@/types/cefr';
import { cn } from '@/utils/cn';

interface ResultsDashboardProps {
  result: FinalResult;
  onRetake: () => void;
  className?: string;
}

export function ResultsDashboard({ result, onRetake, className }: ResultsDashboardProps) {
  const { final_score, examiner_summary, per_round, language } = result;
  const levelInfo = CEFR_LEVELS[final_score.cefr_level];
  const langInfo = LANGUAGES[language];

  const radarData = [
    { label: 'Grammar', value: final_score.grammar_accuracy.percent },
    { label: 'Vocabulary', value: final_score.vocabulary_range.percent },
    { label: 'Fluency', value: final_score.fluency.percent },
    { label: 'Pronunciation', value: final_score.pronunciation.percent },
    { label: 'Coherence', value: final_score.coherence_cohesion.percent },
  ];

  const metrics = {
    grammar_accuracy: final_score.grammar_accuracy,
    vocabulary_range: final_score.vocabulary_range,
    fluency: final_score.fluency,
    pronunciation: final_score.pronunciation,
    coherence_cohesion: final_score.coherence_cohesion,
  };

  return (
    <div className={cn('mx-auto w-full max-w-3xl space-y-8 px-4 py-8', className)}>
      {/* Header with CEFR level */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-4 text-center"
      >
        <p className="text-surface-400">{langInfo.flag} {langInfo.nameEn} Speaking Exam</p>

        {/* Large level circle */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.2 }}
          className="flex h-28 w-28 items-center justify-center rounded-full border-4"
          style={{
            borderColor: levelInfo.color,
            boxShadow: `0 0 40px ${levelInfo.color}30`,
          }}
        >
          <span className="text-4xl font-extrabold" style={{ color: levelInfo.color }}>
            {final_score.cefr_level}
          </span>
        </motion.div>

        <div>
          <h2 className="text-2xl font-bold text-surface-100">
            {levelInfo.name}
          </h2>
          {final_score.cefr_sublevel && (
            <p className="text-sm text-surface-400">{final_score.cefr_sublevel}</p>
          )}
        </div>

        {/* Total score */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="text-5xl font-extrabold text-surface-100"
        >
          {Math.round(final_score.total)}
          <span className="text-xl font-normal text-surface-500">/100</span>
        </motion.p>
      </motion.div>

      {/* CEFR Gauge */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="flex justify-center"
      >
        <CEFRGauge level={final_score.cefr_level} />
      </motion.div>

      {/* Radar chart */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="flex justify-center"
      >
        <RadarChart data={radarData} size={300} />
      </motion.div>

      {/* Metric breakdown */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <h3 className="mb-3 text-lg font-semibold text-surface-100">Skill Breakdown</h3>
        <MetricBreakdown metrics={metrics} />
      </motion.div>

      {/* Per-round breakdown */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
      >
        <h3 className="mb-3 text-lg font-semibold text-surface-100">Round-by-Round</h3>
        <div className="space-y-3">
          {per_round.map((round, i) => (
            <Card key={i} variant="default" padding="sm">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-700 text-xs font-bold text-surface-300">
                    {round.round}
                  </span>
                  <span className="text-sm font-medium text-surface-200 capitalize">
                    {round.question_topic.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-surface-200">
                    {Math.round(round.scores.total)}
                  </span>
                  <span
                    className="cefr-badge text-xs"
                    style={{
                      backgroundColor: `${CEFR_LEVELS[round.scores.cefr_level].color}20`,
                      color: CEFR_LEVELS[round.scores.cefr_level].color,
                    }}
                  >
                    {round.scores.cefr_level}
                  </span>
                </div>
              </div>
              {round.transcription && (
                <p className="text-xs text-surface-500 italic leading-relaxed truncate">
                  &quot;{round.transcription}&quot;
                </p>
              )}
            </Card>
          ))}
        </div>
      </motion.div>

      {/* Examiner summary */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
      >
        <Card variant="glass" padding="lg">
          <h3 className="mb-3 text-lg font-semibold text-surface-100">Examiner Summary</h3>
          <p className="mb-4 text-sm text-surface-300 leading-relaxed">{examiner_summary.text}</p>

          <div className="flex items-center gap-2 mb-4">
            <span className="text-xs text-surface-500">Recommended Level:</span>
            <span
              className="cefr-badge"
              style={{
                backgroundColor: `${CEFR_LEVELS[examiner_summary.recommended_level].color}20`,
                color: CEFR_LEVELS[examiner_summary.recommended_level].color,
              }}
            >
              {examiner_summary.recommended_level}
            </span>
          </div>

          {examiner_summary.next_steps.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-accent-400">
                Next Steps
              </h4>
              <ul className="space-y-1.5">
                {examiner_summary.next_steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-surface-400">
                    <span className="mt-0.5 text-accent-400">-</span>
                    {step}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </motion.div>

      {/* Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center"
      >
        <Button size="lg" onClick={onRetake}>
          Take Another Exam
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => {
            const text = `I scored ${Math.round(final_score.total)}/100 (${final_score.cefr_level}) on my ${langInfo.nameEn} CEFR Speaking Exam!`;
            if (navigator.share) {
              void navigator.share({ title: 'CEFR Speaking Exam Result', text });
            } else {
              void navigator.clipboard.writeText(text);
            }
          }}
        >
          Share Results
        </Button>
      </motion.div>

      {/* History */}
      <HistoryList className="mt-8" />
    </div>
  );
}
