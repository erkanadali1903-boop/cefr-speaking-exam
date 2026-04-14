import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/utils/cn';

interface TranscriptionOverlayProps {
  text: string;
  isVisible: boolean;
  className?: string;
}

export function TranscriptionOverlay({ text, isVisible, className }: TranscriptionOverlayProps) {
  return (
    <AnimatePresence>
      {isVisible && text && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 5 }}
          className={cn(
            'rounded-xl bg-surface-800/80 px-4 py-3 backdrop-blur-sm',
            'border border-surface-700/50',
            className
          )}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-2">
            <motion.div
              className="mt-1 h-2 w-2 shrink-0 rounded-full bg-green-400"
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 1.2, repeat: Infinity }}
            />
            <p className="text-sm leading-relaxed text-surface-200">
              {text}
              <motion.span
                className="inline-block"
                animate={{ opacity: [1, 0] }}
                transition={{ duration: 0.6, repeat: Infinity }}
              >
                |
              </motion.span>
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
