import { motion } from 'framer-motion';
import { Card } from '@/components/shared/Card';
import { LANGUAGES } from '@/types/cefr';
import type { Language } from '@/types/exam';
import { cn } from '@/utils/cn';

interface LanguageSelectProps {
  onSelect: (language: Language) => void;
}

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.12 },
  },
};

const item = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 200, damping: 20 } },
};

const languages: Language[] = ['ro', 'pl', 'it'];

export function LanguageSelect({ onSelect }: LanguageSelectProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-10 text-center"
      >
        <h2 className="text-3xl font-bold text-surface-100 sm:text-4xl">
          Choose Your <span className="text-gradient">Language</span>
        </h2>
        <p className="mt-3 text-surface-400">
          Select the language you want to be examined in
        </p>
      </motion.div>

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="grid w-full max-w-3xl grid-cols-1 gap-5 sm:grid-cols-3"
      >
        {languages.map((lang) => {
          const info = LANGUAGES[lang];
          return (
            <motion.div key={lang} variants={item}>
              <Card
                interactive
                variant="glass"
                padding="lg"
                onClick={() => onSelect(lang)}
                className={cn(
                  'flex flex-col items-center gap-4 text-center',
                  'hover:border-accent-500/50 hover:shadow-accent-500/10 hover:shadow-xl',
                  'transition-shadow duration-300'
                )}
                role="button"
                tabIndex={0}
                aria-label={`Select ${info.nameEn}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(lang);
                  }
                }}
              >
                <span className="text-6xl" role="img" aria-label={`${info.nameEn} flag`}>
                  {info.flag}
                </span>
                <div>
                  <h3 className="text-2xl font-bold text-surface-100">{info.name}</h3>
                  <p className="mt-1 text-sm text-surface-400">{info.nameEn}</p>
                </div>
                <p className="text-sm text-accent-400">{info.greeting}</p>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
