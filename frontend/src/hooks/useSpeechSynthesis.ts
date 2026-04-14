import { useCallback, useRef, useState } from 'react';
import { api } from '@/services/api';
import type { Language } from '@/types/exam';

interface UseSpeechSynthesisReturn {
  speak: (text: string, language: Language) => Promise<void>;
  stop: () => void;
  isSpeaking: boolean;
}

export function useSpeechSynthesis(): UseSpeechSynthesisReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const speak = useCallback(async (text: string, language: Language) => {
    stop();
    setIsSpeaking(true);

    try {
      const blob = await api.speak(text, language);

      if (blob && blob.size > 0) {
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;

        audio.onended = () => {
          setIsSpeaking(false);
          URL.revokeObjectURL(url);
          audioRef.current = null;
        };

        audio.onerror = () => {
          setIsSpeaking(false);
          URL.revokeObjectURL(url);
          fallbackSpeak(text, language);
        };

        await audio.play();
        return;
      }

      fallbackSpeak(text, language);
    } catch {
      fallbackSpeak(text, language);
    }
  }, []);

  function fallbackSpeak(text: string, language: Language): void {
    if (!('speechSynthesis' in window)) {
      setIsSpeaking(false);
      return;
    }

    const langMap: Record<Language, string> = {
      ro: 'ro-RO',
      pl: 'pl-PL',
      it: 'it-IT',
    };

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langMap[language];
    utterance.rate = 0.9;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    speechSynthesis.speak(utterance);
  }

  function stop(): void {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }

  return { speak, stop, isSpeaking };
}
