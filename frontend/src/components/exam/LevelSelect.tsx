import { motion } from 'framer-motion';
import { Card } from '@/components/shared/Card';
import { Button } from '@/components/shared/Button';
import { CEFR_LEVELS, CEFR_ORDER, LANGUAGES } from '@/types/cefr';
import type { CEFRLevel, Language } from '@/types/exam';
import { cn } from '@/utils/cn';

interface LevelSelectProps {
  language: Language;
  onSelect: (level: CEFRLevel | 'auto') => void;
  onStart: () => void;
  onBack: () => void;
  isLoading: boolean;
}

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.07 },
  },
};

const item = {
  hidden: { opacity: 0, scale: 0.9 },
  show: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 250, damping: 20 } },
};

export function LevelSelect({ language, onSelect, onStart, onBack, isLoading }: LevelSelectProps) {
  const langInfo = LANGUAGES[language];

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 text-center"
      >
        <p className="text-lg text-surface-400">
          {langInfo.flag} {langInfo.name}
        </p>
        <h2 className="mt-2 text-2xl font-bold text-surface-100 sm:text-3xl">
          Select Your <span className="text-gradient">Level</span>
        </h2>
      </motion.div>

      {/* Auto-detect option */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-6 w-full max-w-2xl"
      >
        <Card
          interactive
          variant="elevated"
          padding="md"
          onClick={() => {
            onSelect('auto');
            onStart();
          }}
          className={cn(
            'flex items-center gap-4',
            'border-accent-500/30 hover:border-accent-500/60',
            'bg-gradient-to-r from-accent-600/10 to-purple-600/10'
          )}
          role="button"
          tabIndex={0}
          aria-label="Auto-detect my level"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect('auto');
              onStart();
            }
          }}
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-accent-600/20">
            <svg className="h-7 w-7 text-accent-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-surface-100">Auto-detect my level</h3>
            <p className="text-sm text-surface-400">
              The examiner will adapt questions to find your true CEFR level
            </p>
          </div>
          <svg className="ml-auto h-5 w-5 shrink-0 text-surface-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </Card>
      </motion.div>

      <p className="mb-4 text-sm text-surface-500">Or choose a specific level:</p>

      {/* Level grid */}
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3"
      >
        {CEFR_ORDER.map((level) => {
          const info = CEFR_LEVELS[level];
          return (
            <motion.div key={level} variants={item}>
              <Card
                interactive
                variant="default"
                padding="md"
                onClick={() => {
                  onSelect(level);
                  onStart();
                }}
                className="flex flex-col items-center gap-2 text-center hover:shadow-lg"
                role="button"
                tabIndex={0}
                aria-label={`Select ${level} - ${info.name}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(level);
                    onStart();
                  }
                }}
              >
                <span
                  className="text-3xl font-extrabold"
                  style={{ color: info.color }}
                >
                  {level}
                </span>
                <span className="text-sm font-medium text-surface-200">{info.name}</span>
                <span className="text-xs text-surface-500 leading-tight">{info.description}</span>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Loading overlay */}
      {isLoading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-900/80 backdrop-blur-sm"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-2 border-surface-600 border-t-accent-500" />
            <p className="text-lg text-surface-200">Preparing your exam...</p>
          </div>
        </motion.div>
      )}

      {/* Back button */}
      <div className="mt-8">
        <Button variant="ghost" onClick={onBack}>
          ← Change language
        </Button>
      </div>
    </div>
  );
}
