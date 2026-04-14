import { motion } from 'framer-motion';
import { useSettingsStore } from '@/stores/settingsStore';
import type { Question } from '@/types/exam';
import { cn } from '@/utils/cn';

interface QuestionDisplayProps {
  question: Question;
  className?: string;
}

export function QuestionDisplay({ question, className }: QuestionDisplayProps) {
  const { showTranslation } = useSettingsStore();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={cn('text-center', className)}
    >
      {/* Topic badge */}
      <motion.span
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mb-3 inline-block rounded-full bg-accent-600/20 px-3 py-1 text-xs font-medium text-accent-300"
      >
        {question.topic.replace(/_/g, ' ')}
      </motion.span>

      {/* Question in target language */}
      <motion.p
        key={question.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="text-lg font-medium leading-relaxed text-surface-100 sm:text-xl"
        lang={question.expected_level ? undefined : undefined}
      >
        {question.text}
      </motion.p>

      {/* English translation */}
      {showTranslation && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 0.3 }}
          className="mt-3 text-sm text-surface-400 italic"
        >
          {question.text_en}
        </motion.p>
      )}
    </motion.div>
  );
}
