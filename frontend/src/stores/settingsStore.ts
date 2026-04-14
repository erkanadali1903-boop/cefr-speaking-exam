import { create } from 'zustand';

interface SettingsState {
  darkMode: boolean;
  soundEnabled: boolean;
  showTranslation: boolean;

  toggleDarkMode: () => void;
  toggleSound: () => void;
  toggleTranslation: () => void;
}

function getInitialDarkMode(): boolean {
  try {
    const stored = localStorage.getItem('cefr-dark-mode');
    if (stored !== null) return stored === 'true';
  } catch {
    // ignore
  }
  return true;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  darkMode: getInitialDarkMode(),
  soundEnabled: true,
  showTranslation: true,

  toggleDarkMode: () =>
    set((state) => {
      const next = !state.darkMode;
      try {
        localStorage.setItem('cefr-dark-mode', String(next));
      } catch {
        // ignore
      }
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return { darkMode: next };
    }),

  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
  toggleTranslation: () => set((state) => ({ showTranslation: !state.showTranslation })),
}));
