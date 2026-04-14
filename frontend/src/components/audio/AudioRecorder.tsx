import { useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { WaveformVisualizer } from './WaveformVisualizer';
import { cn } from '@/utils/cn';

interface AudioRecorderProps {
  onRecordingComplete: (blob: Blob) => void;
  disabled?: boolean;
  className?: string;
}

export function AudioRecorder({ onRecordingComplete, disabled, className }: AudioRecorderProps) {
  const { startRecording, stopRecording, isRecording, analyserNode, error } = useAudioRecorder();

  const handleToggle = useCallback(async () => {
    if (isRecording) {
      const blob = await stopRecording();
      if (blob) {
        onRecordingComplete(blob);
      }
    } else {
      await startRecording();
    }
  }, [isRecording, startRecording, stopRecording, onRecordingComplete]);

  return (
    <div className={cn('flex flex-col items-center gap-4', className)}>
      {/* Waveform */}
      <AnimatePresence>
        {isRecording && analyserNode && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 64 }}
            exit={{ opacity: 0, height: 0 }}
            className="w-full max-w-xs overflow-hidden"
          >
            <WaveformVisualizer analyserNode={analyserNode} isActive={isRecording} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Record button */}
      <motion.button
        onClick={handleToggle}
        disabled={disabled}
        whileHover={{ scale: disabled ? 1 : 1.05 }}
        whileTap={{ scale: disabled ? 1 : 0.95 }}
        className={cn(
          'relative flex h-20 w-20 items-center justify-center rounded-full',
          'transition-colors duration-200',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-400/50',
          'disabled:opacity-40 disabled:cursor-not-allowed',
          isRecording
            ? 'bg-red-500 hover:bg-red-400'
            : 'bg-accent-600 hover:bg-accent-500'
        )}
        aria-label={isRecording ? 'Stop recording' : 'Start recording'}
      >
        {/* Pulse ring when recording */}
        {isRecording && (
          <motion.div
            className="absolute inset-0 rounded-full bg-red-500"
            animate={{ scale: [1, 1.4], opacity: [0.4, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
        )}

        {/* Icon */}
        {isRecording ? (
          <svg className="relative z-10 h-8 w-8 text-white" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
        ) : (
          <svg className="relative z-10 h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
          </svg>
        )}
      </motion.button>

      <p className="text-sm text-surface-400">
        {isRecording ? 'Tap to stop recording' : 'Tap to start recording'}
      </p>

      {/* Error */}
      {error && (
        <motion.p
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-sm text-red-400"
          role="alert"
        >
          {error}
        </motion.p>
      )}
    </div>
  );
}
