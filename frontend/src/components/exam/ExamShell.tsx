import { useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/utils/cn';
import { useExamStore } from '@/stores/examStore';
import { useAvatar } from '@/hooks/useAvatar';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import { AvatarFace } from '@/components/avatar/AvatarFace';
import { AudioRecorder } from '@/components/audio/AudioRecorder';
import { AudioPermission } from '@/components/audio/AudioPermission';
import { QuestionDisplay } from './QuestionDisplay';
import { TranscriptionOverlay } from './TranscriptionOverlay';
import { ExamTimer } from './ExamTimer';
import { FeedbackPanel } from './FeedbackPanel';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

export function ExamShell() {
  const {
    phase,
    currentRound,
    totalRounds,
    currentQuestion,
    transcription,
    roundResults,
    language,
    isLoading,
    setPhase,
    submitAnswer,
    nextRound,
    showResults,
  } = useExamStore();

  const avatar = useAvatar();
  const tts = useSpeechSynthesis();

  // Speak question when EXAM_READY
  useEffect(() => {
    if (phase === 'EXAM_READY' && currentQuestion && language) {
      avatar.startSpeaking();
      tts.speak(currentQuestion.text, language).then(() => {
        avatar.stopSpeaking();
        avatar.startListening();
      });
    }
  }, [phase, currentQuestion?.id]);

  // Update avatar based on phase
  useEffect(() => {
    switch (phase) {
      case 'LISTENING':
        avatar.startListening();
        break;
      case 'PROCESSING':
        avatar.startThinking();
        break;
      case 'FEEDBACK':
        avatar.setHappy();
        break;
      default:
        avatar.setNeutral();
    }
  }, [phase]);

  const handleRecordingComplete = useCallback(
    async (blob: Blob) => {
      await submitAnswer(blob);
    },
    [submitAnswer]
  );

  const handleTimeUp = useCallback(async () => {
    // Auto-submit when time runs out
    setPhase('PROCESSING');
  }, [setPhase]);

  const handleMicGranted = useCallback(() => {
    // Permission granted, ready to record
  }, []);

  const handleNext = useCallback(() => {
    const lastResult = roundResults[roundResults.length - 1];
    if (currentRound >= totalRounds && lastResult) {
      void showResults();
    } else {
      nextRound();
    }
  }, [currentRound, totalRounds, roundResults, nextRound, showResults]);

  const currentResult = roundResults[roundResults.length - 1];

  return (
    <div className="flex flex-1 flex-col">
      {/* Top bar: round indicator + timer */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          {/* Round dots */}
          <div className="flex gap-1.5" role="progressbar" aria-valuenow={currentRound} aria-valuemax={totalRounds}>
            {Array.from({ length: totalRounds }, (_, i) => (
              <div
                key={i}
                className={cn(
                  'h-2.5 w-2.5 rounded-full transition-colors duration-300',
                  i < currentRound - 1
                    ? 'bg-green-500'
                    : i === currentRound - 1
                      ? 'bg-accent-500'
                      : 'bg-surface-600'
                )}
              />
            ))}
          </div>
          <span className="text-sm font-medium text-surface-300">
            Round {currentRound}/{totalRounds}
          </span>
        </div>

        {(phase === 'EXAM_READY' || phase === 'LISTENING') && currentQuestion && (
          <ExamTimer
            duration={currentQuestion.time_limit_seconds}
            isRunning={phase === 'LISTENING'}
            onTimeUp={handleTimeUp}
          />
        )}
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-8">
        <AnimatePresence mode="wait">
          {phase === 'FEEDBACK' && currentResult ? (
            <motion.div
              key="feedback"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full"
            >
              <FeedbackPanel
                result={currentResult}
                currentRound={currentRound}
                totalRounds={totalRounds}
                onNext={handleNext}
              />
            </motion.div>
          ) : phase === 'PROCESSING' ? (
            <motion.div
              key="processing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-6"
            >
              <AvatarFace
                expression={avatar.expression}
                mouthState={avatar.mouthState}
                size={220}
              />
              <LoadingSpinner size="lg" label="Evaluating your response..." />
            </motion.div>
          ) : (
            <motion.div
              key="exam"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex w-full flex-col items-center gap-6"
            >
              {/* Avatar - large and central */}
              <AvatarFace
                expression={avatar.expression}
                mouthState={avatar.mouthState}
                size={240}
              />

              {/* Question display */}
              {currentQuestion && (
                <QuestionDisplay
                  question={currentQuestion}
                  className="max-w-lg"
                />
              )}

              {/* Transcription overlay */}
              <TranscriptionOverlay
                text={transcription}
                isVisible={phase === 'LISTENING'}
                className="w-full max-w-lg"
              />

              {/* Audio recorder */}
              <AudioPermission onGranted={handleMicGranted} />
              <AudioRecorder
                onRecordingComplete={handleRecordingComplete}
                disabled={phase !== 'EXAM_READY' && phase !== 'LISTENING'}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading overlay */}
        {isLoading && phase !== 'PROCESSING' && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-surface-900/60 backdrop-blur-sm">
            <LoadingSpinner size="lg" label="Loading..." />
          </div>
        )}
      </div>
    </div>
  );
}
