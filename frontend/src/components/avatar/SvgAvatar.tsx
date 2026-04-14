import { useEffect, useRef, useState, useMemo } from 'react';
import { motion, useAnimation, type Variants } from 'framer-motion';
import type { AvatarExpression, MouthState } from '@/hooks/useAvatar';
import { cn } from '@/utils/cn';

interface SvgAvatarProps {
  expression: AvatarExpression;
  mouthState: MouthState;
  size?: number;
  className?: string;
}

const headSwayVariants: Variants = {
  idle: {
    rotate: [0, -1.5, 0, 1.5, 0],
    y: [0, -2, 0, -1, 0],
    transition: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
  },
};

const mouthPaths: Record<MouthState, string> = {
  closed: 'M 140,210 Q 160,218 180,210',
  slightly_open: 'M 138,210 Q 160,225 182,210',
  open: 'M 135,208 Q 160,235 185,208',
  wide: 'M 132,206 Q 160,245 188,206',
};

const expressionColors: Record<AvatarExpression, { eye: string; cheek: string }> = {
  neutral: { eye: '#1e293b', cheek: 'rgba(244, 114, 182, 0.15)' },
  speaking: { eye: '#1e293b', cheek: 'rgba(244, 114, 182, 0.2)' },
  listening: { eye: '#3b82f6', cheek: 'rgba(96, 165, 250, 0.15)' },
  thinking: { eye: '#1e293b', cheek: 'rgba(167, 139, 250, 0.15)' },
  happy: { eye: '#1e293b', cheek: 'rgba(244, 114, 182, 0.3)' },
};

export function SvgAvatar({ expression, mouthState, size = 280, className }: SvgAvatarProps) {
  const headControls = useAnimation();
  const [blinkState, setBlinkState] = useState(false);
  const blinkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const colors = expressionColors[expression];

  // Blink logic
  useEffect(() => {
    function scheduleBlink() {
      const delay = 2000 + Math.random() * 4000;
      blinkTimeoutRef.current = setTimeout(() => {
        setBlinkState(true);
        setTimeout(() => {
          setBlinkState(false);
          scheduleBlink();
        }, 150);
      }, delay);
    }

    scheduleBlink();
    return () => {
      if (blinkTimeoutRef.current) clearTimeout(blinkTimeoutRef.current);
    };
  }, []);

  // Head sway
  useEffect(() => {
    void headControls.start('idle');
  }, [headControls]);

  const eyeScaleY = blinkState ? 0.08 : 1;

  // Thinking expression: eyes look to the side
  const eyeOffsetX = expression === 'thinking' ? 4 : 0;
  const eyeOffsetY = expression === 'thinking' ? -2 : 0;

  // Happy: slight squint
  const happySquint = expression === 'happy' ? 0.7 : 1;

  // Eyebrow positions
  const eyebrowY = useMemo(() => {
    switch (expression) {
      case 'listening': return -4;
      case 'thinking': return -2;
      case 'happy': return -3;
      default: return 0;
    }
  }, [expression]);

  return (
    <motion.div
      className={cn('relative select-none', className)}
      style={{ width: size, height: size }}
      variants={headSwayVariants}
      animate={headControls}
    >
      <svg
        viewBox="0 0 320 320"
        width={size}
        height={size}
        role="img"
        aria-label={`Avatar with ${expression} expression`}
      >
        <defs>
          {/* Face gradient */}
          <radialGradient id="face-gradient" cx="50%" cy="40%" r="50%">
            <stop offset="0%" stopColor="#fde2c8" />
            <stop offset="70%" stopColor="#f5c7a0" />
            <stop offset="100%" stopColor="#e8ad85" />
          </radialGradient>

          {/* Hair gradient */}
          <linearGradient id="hair-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5b3e2b" />
            <stop offset="100%" stopColor="#3d2517" />
          </linearGradient>

          {/* Shadow */}
          <filter id="face-shadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="4" stdDeviation="8" floodColor="#000" floodOpacity="0.15" />
          </filter>

          {/* Eye shine */}
          <radialGradient id="eye-shine" cx="35%" cy="30%" r="50%">
            <stop offset="0%" stopColor="white" stopOpacity="0.9" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>

          {/* Cheek blush */}
          <radialGradient id="blush-left" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={colors.cheek} />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
          <radialGradient id="blush-right" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={colors.cheek} />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
        </defs>

        {/* Neck */}
        <rect x="140" y="250" width="40" height="40" rx="8" fill="#e8ad85" />

        {/* Shoulders hint */}
        <ellipse cx="160" cy="300" rx="80" ry="25" fill="#4f46e5" opacity="0.8" />

        {/* Face shape */}
        <ellipse
          cx="160"
          cy="170"
          rx="85"
          ry="100"
          fill="url(#face-gradient)"
          filter="url(#face-shadow)"
        />

        {/* Hair */}
        <path
          d="M 75,150 Q 75,60 160,55 Q 245,60 245,150 Q 245,100 230,85 Q 200,55 160,50 Q 120,55 90,85 Q 75,100 75,150"
          fill="url(#hair-gradient)"
        />
        {/* Hair side strands */}
        <path d="M 78,140 Q 65,160 70,190" stroke="#3d2517" strokeWidth="8" fill="none" strokeLinecap="round" />
        <path d="M 242,140 Q 255,160 250,190" stroke="#3d2517" strokeWidth="8" fill="none" strokeLinecap="round" />

        {/* Ears */}
        <ellipse cx="78" cy="175" rx="12" ry="18" fill="#f0b88a" />
        <ellipse cx="242" cy="175" rx="12" ry="18" fill="#f0b88a" />

        {/* Eyebrows */}
        <motion.path
          d="M 115,145 Q 127,138 140,142"
          stroke="#5b3e2b"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          animate={{ y: eyebrowY }}
          transition={{ duration: 0.3 }}
        />
        <motion.path
          d="M 180,142 Q 193,138 205,145"
          stroke="#5b3e2b"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          animate={{ y: eyebrowY }}
          transition={{ duration: 0.3 }}
        />

        {/* Eyes */}
        <g>
          {/* Left eye white */}
          <ellipse cx="130" cy="165" rx="16" ry="12" fill="white" />
          {/* Left iris */}
          <motion.ellipse
            cx={130 + eyeOffsetX}
            cy={165 + eyeOffsetY}
            rx="8"
            ry="8"
            fill={colors.eye}
            animate={{ scaleY: eyeScaleY * happySquint }}
            transition={{ duration: 0.08 }}
            style={{ transformOrigin: `${130 + eyeOffsetX}px ${165 + eyeOffsetY}px` }}
          />
          {/* Left pupil */}
          <motion.circle
            cx={130 + eyeOffsetX}
            cy={164 + eyeOffsetY}
            r="3.5"
            fill="black"
            animate={{ scaleY: eyeScaleY * happySquint }}
            transition={{ duration: 0.08 }}
            style={{ transformOrigin: `${130 + eyeOffsetX}px ${164 + eyeOffsetY}px` }}
          />
          {/* Left eye shine */}
          <circle cx="126" cy="161" r="3" fill="white" opacity="0.8" />

          {/* Right eye white */}
          <ellipse cx="190" cy="165" rx="16" ry="12" fill="white" />
          {/* Right iris */}
          <motion.ellipse
            cx={190 + eyeOffsetX}
            cy={165 + eyeOffsetY}
            rx="8"
            ry="8"
            fill={colors.eye}
            animate={{ scaleY: eyeScaleY * happySquint }}
            transition={{ duration: 0.08 }}
            style={{ transformOrigin: `${190 + eyeOffsetX}px ${165 + eyeOffsetY}px` }}
          />
          {/* Right pupil */}
          <motion.circle
            cx={190 + eyeOffsetX}
            cy={164 + eyeOffsetY}
            r="3.5"
            fill="black"
            animate={{ scaleY: eyeScaleY * happySquint }}
            transition={{ duration: 0.08 }}
            style={{ transformOrigin: `${190 + eyeOffsetX}px ${164 + eyeOffsetY}px` }}
          />
          {/* Right eye shine */}
          <circle cx="186" cy="161" r="3" fill="white" opacity="0.8" />
        </g>

        {/* Nose */}
        <path
          d="M 157,180 Q 160,192 163,180"
          stroke="#d4956d"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />

        {/* Cheek blush */}
        <ellipse cx="108" cy="195" rx="18" ry="10" fill={colors.cheek} />
        <ellipse cx="212" cy="195" rx="18" ry="10" fill={colors.cheek} />

        {/* Mouth */}
        <motion.path
          d={mouthPaths[mouthState]}
          stroke="#c46b5a"
          strokeWidth="3"
          fill={mouthState === 'closed' || mouthState === 'slightly_open' ? 'none' : '#c46b5a'}
          fillOpacity={0.3}
          strokeLinecap="round"
          animate={{ d: mouthPaths[mouthState] }}
          transition={{ duration: 0.1, ease: 'easeInOut' }}
        />

        {/* Teeth hint for open mouth */}
        {(mouthState === 'open' || mouthState === 'wide') && (
          <motion.rect
            x="148"
            y="212"
            width="24"
            height={mouthState === 'wide' ? 8 : 5}
            rx="2"
            fill="white"
            opacity="0.7"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.7 }}
          />
        )}

        {/* Listening indicator (subtle glow around ears) */}
        {expression === 'listening' && (
          <>
            <motion.circle
              cx="78"
              cy="175"
              r="22"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="1.5"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: [0, 0.5, 0], scale: [0.8, 1.2, 0.8] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <motion.circle
              cx="242"
              cy="175"
              r="22"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="1.5"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: [0, 0.5, 0], scale: [0.8, 1.2, 0.8] }}
              transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
            />
          </>
        )}

        {/* Thinking dots */}
        {expression === 'thinking' && (
          <g>
            <motion.circle
              cx="235"
              cy="120"
              r="4"
              fill="#a78bfa"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.5, repeat: Infinity, delay: 0 }}
            />
            <motion.circle
              cx="250"
              cy="108"
              r="5"
              fill="#a78bfa"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.5, repeat: Infinity, delay: 0.3 }}
            />
            <motion.circle
              cx="268"
              cy="95"
              r="6"
              fill="#a78bfa"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.5, repeat: Infinity, delay: 0.6 }}
            />
          </g>
        )}
      </svg>
    </motion.div>
  );
}
