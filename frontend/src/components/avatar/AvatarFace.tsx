import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { SvgAvatar } from './SvgAvatar';
import { HeyGenAvatar } from './HeyGenAvatar';
import type { AvatarExpression, MouthState } from '@/hooks/useAvatar';
import { cn } from '@/utils/cn';

interface AvatarFaceProps {
  expression: AvatarExpression;
  mouthState: MouthState;
  size?: number;
  className?: string;
}

export function AvatarFace({ expression, mouthState, size = 280, className }: AvatarFaceProps) {
  const [useHeyGen, setUseHeyGen] = useState(true);
  const [heyGenReady, setHeyGenReady] = useState(false);

  const hasApiKey = Boolean(import.meta.env.VITE_HEYGEN_API_KEY);

  const handleHeyGenReady = useCallback(() => setHeyGenReady(true), []);
  const handleHeyGenError = useCallback(() => setUseHeyGen(false), []);

  const showSvg = !hasApiKey || !useHeyGen || !heyGenReady;

  return (
    <motion.div
      className={cn('relative', className)}
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
    >
      {/* Glow ring behind avatar */}
      <div
        className="absolute inset-0 -m-3 rounded-full opacity-40 blur-2xl"
        style={{
          background: expression === 'listening'
            ? 'radial-gradient(circle, rgba(59,130,246,0.4) 0%, transparent 70%)'
            : expression === 'speaking'
              ? 'radial-gradient(circle, rgba(99,102,241,0.4) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(99,102,241,0.2) 0%, transparent 70%)',
        }}
      />

      {/* HeyGen attempt */}
      {hasApiKey && useHeyGen && (
        <div style={{ display: heyGenReady ? 'block' : 'none' }}>
          <HeyGenAvatar
            size={size}
            onReady={handleHeyGenReady}
            onError={handleHeyGenError}
          />
        </div>
      )}

      {/* SVG fallback (always rendered until HeyGen is ready) */}
      {showSvg && (
        <SvgAvatar
          expression={expression}
          mouthState={mouthState}
          size={size}
        />
      )}
    </motion.div>
  );
}
