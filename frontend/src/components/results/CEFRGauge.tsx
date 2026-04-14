import { motion } from 'framer-motion';
import { CEFR_LEVELS, CEFR_ORDER } from '@/types/cefr';
import type { CEFRLevel } from '@/types/exam';
import { cn } from '@/utils/cn';

interface CEFRGaugeProps {
  level: CEFRLevel;
  className?: string;
}

export function CEFRGauge({ level, className }: CEFRGaugeProps) {
  const activeIndex = CEFR_ORDER.indexOf(level);
  const totalLevels = CEFR_ORDER.length;

  return (
    <div className={cn('w-full max-w-md', className)}>
      {/* Level badges row */}
      <div className="relative mb-2 flex justify-between">
        {CEFR_ORDER.map((lvl, i) => {
          const info = CEFR_LEVELS[lvl];
          const isActive = i === activeIndex;
          const isPassed = i <= activeIndex;

          return (
            <div key={lvl} className="flex flex-col items-center" style={{ width: `${100 / totalLevels}%` }}>
              <motion.div
                initial={isActive ? { scale: 0 } : {}}
                animate={isActive ? { scale: 1 } : {}}
                transition={isActive ? { delay: 0.8, type: 'spring', stiffness: 300, damping: 15 } : {}}
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold',
                  'transition-all duration-300',
                  isActive
                    ? 'ring-4 ring-offset-2 ring-offset-surface-900'
                    : '',
                  isPassed ? 'text-white' : 'text-surface-500 bg-surface-700'
                )}
                style={{
                  backgroundColor: isPassed ? info.color : undefined,
                  ringColor: isActive ? info.color : undefined,
                  boxShadow: isActive ? `0 0 20px ${info.color}40` : undefined,
                }}
              >
                {lvl}
              </motion.div>
              <span className={cn(
                'mt-1.5 text-[10px]',
                isActive ? 'font-semibold text-surface-100' : 'text-surface-500'
              )}>
                {info.name}
              </span>
            </div>
          );
        })}
      </div>

      {/* Progress bar */}
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-surface-700">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${((activeIndex + 1) / totalLevels) * 100}%` }}
          transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
          style={{
            background: `linear-gradient(to right, ${CEFR_LEVELS.A1.color}, ${CEFR_LEVELS[level].color})`,
          }}
        />

        {/* Animated pointer */}
        <motion.div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-surface-900"
          initial={{ left: '0%' }}
          animate={{ left: `${((activeIndex + 0.5) / totalLevels) * 100}%` }}
          transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
        >
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{ backgroundColor: CEFR_LEVELS[level].color }}
            animate={{ scale: [1, 1.4, 1] }}
            transition={{ duration: 2, repeat: Infinity, delay: 1.5 }}
          />
        </motion.div>
      </div>
    </div>
  );
}
