import { create } from 'zustand';

interface AudioState {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  audioBlob: Blob | null;
  hasPermission: boolean | null;
  audioLevel: number;

  setRecording: (isRecording: boolean) => void;
  setPaused: (isPaused: boolean) => void;
  setDuration: (duration: number) => void;
  setAudioBlob: (blob: Blob | null) => void;
  setPermission: (hasPermission: boolean) => void;
  setAudioLevel: (level: number) => void;
  resetAudio: () => void;
}

export const useAudioStore = create<AudioState>((set) => ({
  isRecording: false,
  isPaused: false,
  duration: 0,
  audioBlob: null,
  hasPermission: null,
  audioLevel: 0,

  setRecording: (isRecording) => set({ isRecording }),
  setPaused: (isPaused) => set({ isPaused }),
  setDuration: (duration) => set({ duration }),
  setAudioBlob: (blob) => set({ audioBlob: blob }),
  setPermission: (hasPermission) => set({ hasPermission }),
  setAudioLevel: (level) => set({ audioLevel: level }),
  resetAudio: () =>
    set({ isRecording: false, isPaused: false, duration: 0, audioBlob: null, audioLevel: 0 }),
}));
