import { useEffect, useState, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import { formatTime } from '@/utils/formatters';

interface ExamTimerProps {
  duration: number; // seconds
  isRunning: boolean;
  onTimeUp: () => void;
  className?: string;
}

export function ExamTimer({ duration, isRunning, onTimeUp, className }: ExamTimerProps) {
  const [remaining, setRemaining] = useState(duration);
  const onTimeUpRef = useRef(onTimeUp);
  onTimeUpRef.current = onTimeUp;

  useEffect(() => {
    setRemaining(duration);
  }, [duration]);

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onTimeUpRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning]);

  const progress = remaining / duration;
  const isWarning = remaining <= 15;
  const isCritical = remaining <= 5;

  const circumference = 2 * Math.PI * 40;
  const strokeDashoffset = circumference * (1 - progress);

  const getColor = useCallback(() => {
    if (isCritical) return '#ef4444';
    if (isWarning) return '#f97316';
    return '#6366f1';
  }, [isWarning, isCritical]);

  return (
    <div className={cn('flex flex-col items-center gap-1', className)}>
      <div className="relative h-24 w-24">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          {/* Background circle */}
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            className="text-surface-700"
          />
          {/* Progress arc */}
          <motion.circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke={getColor()}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.5 }}
          />
        </svg>

        {/* Time text */}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.span
            className={cn(
              'text-xl font-bold tabular-nums',
              isCritical ? 'text-red-400' : isWarning ? 'text-orange-400' : 'text-surface-100'
            )}
            animate={isCritical ? { scale: [1, 1.1, 1] } : {}}
            transition={isCritical ? { duration: 0.5, repeat: Infinity } : {}}
          >
            {formatTime(remaining)}
          </motion.span>
        </div>
      </div>

      <span className="text-xs text-surface-500">Time remaining</span>
    </div>
  );
}
