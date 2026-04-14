import { useEffect, useRef, useState, useCallback } from 'react';
import { cn } from '@/utils/cn';

interface HeyGenAvatarProps {
  onReady?: () => void;
  onError?: () => void;
  className?: string;
  size?: number;
}

export function HeyGenAvatar({ onReady, onError, className, size = 280 }: HeyGenAvatarProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const avatarRef = useRef<unknown>(null);

  const apiKey = import.meta.env.VITE_HEYGEN_API_KEY;

  const initAvatar = useCallback(async () => {
    if (!apiKey) {
      setHasError(true);
      onError?.();
      return;
    }

    try {
      const { default: StreamingAvatar } = await import('@heygen/streaming-avatar');
      const avatar = new StreamingAvatar({ token: apiKey });
      avatarRef.current = avatar;

      const sessionData = await avatar.createStartAvatar({
        quality: 'medium',
        avatarName: 'default',
      });

      if (videoRef.current && sessionData) {
        videoRef.current.srcObject = avatar.mediaStream as unknown as MediaStream;
        await videoRef.current.play();
        setIsReady(true);
        onReady?.();
      }
    } catch {
      setHasError(true);
      onError?.();
    }
  }, [apiKey, onReady, onError]);

  useEffect(() => {
    void initAvatar();

    return () => {
      if (avatarRef.current) {
        try {
          (avatarRef.current as { stopAvatar: () => Promise<void> }).stopAvatar();
        } catch {
          // cleanup silently
        }
      }
    };
  }, [initAvatar]);

  if (hasError || !apiKey) {
    return null;
  }

  return (
    <div
      className={cn('relative overflow-hidden rounded-full', className)}
      style={{ width: size, height: size }}
    >
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        autoPlay
        playsInline
        muted={false}
        style={{ display: isReady ? 'block' : 'none' }}
      />
      {!isReady && (
        <div className="flex h-full w-full items-center justify-center bg-surface-800">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-surface-600 border-t-accent-500" />
        </div>
      )}
    </div>
  );
}
