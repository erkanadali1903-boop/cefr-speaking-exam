import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/shared/Button';
import { cn } from '@/utils/cn';

interface AudioPermissionProps {
  onGranted: () => void;
  className?: string;
}

export function AudioPermission({ onGranted, className }: AudioPermissionProps) {
  const [status, setStatus] = useState<'unknown' | 'prompt' | 'denied' | 'granted'>('unknown');

  useEffect(() => {
    async function check() {
      try {
        const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setStatus(result.state as typeof status);
        result.onchange = () => {
          setStatus(result.state as typeof status);
          if (result.state === 'granted') onGranted();
        };
      } catch {
        setStatus('prompt');
      }
    }
    void check();
  }, [onGranted]);

  const requestPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setStatus('granted');
      onGranted();
    } catch {
      setStatus('denied');
    }
  };

  if (status === 'granted') return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'flex flex-col items-center gap-4 rounded-2xl bg-surface-800 p-8 text-center',
        'border border-surface-700',
        className
      )}
      role="alert"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-600/20">
        <svg className="h-8 w-8 text-accent-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      </div>

      <h3 className="text-lg font-semibold text-surface-100">Microphone Access Required</h3>

      {status === 'denied' ? (
        <p className="max-w-sm text-sm text-surface-400">
          Microphone access was denied. Please enable it in your browser settings and refresh the page.
        </p>
      ) : (
        <p className="max-w-sm text-sm text-surface-400">
          We need access to your microphone to record your speaking responses. Your audio is processed
          securely and not stored permanently.
        </p>
      )}

      {status !== 'denied' && (
        <Button onClick={requestPermission} size="lg">
          Allow Microphone
        </Button>
      )}
    </motion.div>
  );
}
