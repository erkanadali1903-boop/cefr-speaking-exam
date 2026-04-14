import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useExamStore } from '@/stores/examStore';
import { Layout } from '@/components/shared/Layout';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { LanguageSelect } from '@/components/exam/LanguageSelect';
import { LevelSelect } from '@/components/exam/LevelSelect';
import { ExamShell } from '@/components/exam/ExamShell';
import { ResultsDashboard } from '@/components/results/ResultsDashboard';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

const pageTransition = {
  initial: { opacity: 0, x: 20 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -20 },
  transition: { duration: 0.3, ease: 'easeInOut' },
};

export default function App() {
  const {
    phase,
    language,
    error,
    isLoading,
    finalResult,
    selectLanguage,
    selectLevel,
    startExam,
    setPhase,
    setError,
    reset,
  } = useExamStore();

  // Start at LANGUAGE_SELECT
  useEffect(() => {
    if (phase === 'IDLE') {
      setPhase('LANGUAGE_SELECT');
    }
  }, [phase, setPhase]);

  return (
    <ErrorBoundary>
      <Layout>
        {/* Global error toast */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -40 }}
              className="fixed left-1/2 top-16 z-50 -translate-x-1/2"
            >
              <div className="flex items-center gap-3 rounded-xl bg-red-500/90 px-5 py-3 text-white shadow-lg backdrop-blur-sm" role="alert">
                <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm font-medium">{error}</p>
                <button
                  onClick={() => setError(null)}
                  className="ml-2 text-white/70 hover:text-white"
                  aria-label="Dismiss error"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Phase-based routing */}
        <AnimatePresence mode="wait">
          {phase === 'LANGUAGE_SELECT' && (
            <motion.div key="lang" {...pageTransition} className="flex flex-1 flex-col">
              <LanguageSelect onSelect={selectLanguage} />
            </motion.div>
          )}

          {phase === 'LEVEL_SELECT' && language && (
            <motion.div key="level" {...pageTransition} className="flex flex-1 flex-col">
              <LevelSelect
                language={language}
                onSelect={selectLevel}
                onStart={startExam}
                onBack={() => setPhase('LANGUAGE_SELECT')}
                isLoading={isLoading}
              />
            </motion.div>
          )}

          {(phase === 'EXAM_READY' ||
            phase === 'LISTENING' ||
            phase === 'PROCESSING' ||
            phase === 'FEEDBACK') && (
            <motion.div key="exam" {...pageTransition} className="flex flex-1 flex-col">
              <ExamShell />
            </motion.div>
          )}

          {phase === 'COMPLETED' && (
            <motion.div key="completed" {...pageTransition} className="flex flex-1 flex-col items-center justify-center">
              <LoadingSpinner size="lg" label="Calculating your final results..." />
            </motion.div>
          )}

          {phase === 'RESULTS' && finalResult && (
            <motion.div key="results" {...pageTransition} className="flex flex-1 flex-col">
              <ResultsDashboard result={finalResult} onRetake={reset} />
            </motion.div>
          )}

          {phase === 'RESULTS' && !finalResult && (
            <motion.div key="results-empty" {...pageTransition} className="flex flex-1 flex-col items-center justify-center gap-4">
              <p className="text-surface-400">No results available</p>
              <button onClick={reset} className="text-accent-400 hover:text-accent-300 text-sm font-medium">
                Start New Exam
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </Layout>
    </ErrorBoundary>
  );
}
