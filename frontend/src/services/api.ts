import type { Language, CEFRLevel } from '@/types/exam';
import type {
  ApiResponse,
  StartSessionResponse,
  SubmitAnswerResponse,
  SessionStatusResponse,
  SessionResultsResponse,
} from '@/types/api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function request<T>(
  url: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    return { success: false, error: error.error || error.detail || 'Request failed' };
  }

  const data = await response.json();
  return data as ApiResponse<T>;
}

export const api = {
  startSession: (language: Language, targetLevel?: CEFRLevel) =>
    request<StartSessionResponse>('/api/session/start', {
      method: 'POST',
      body: JSON.stringify({
        language,
        target_level: targetLevel,
        auto_detect: !targetLevel,
      }),
    }),

  submitAnswer: async (sessionId: string, audio: Blob, round: number) => {
    const formData = new FormData();
    formData.append('audio', audio, 'recording.webm');
    formData.append('round', round.toString());

    const response = await fetch(
      `${API_BASE}/api/session/${sessionId}/answer`,
      {
        method: 'POST',
        body: formData,
      }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      return { success: false, error: error.error || 'Submit failed' } as ApiResponse<SubmitAnswerResponse>;
    }

    return (await response.json()) as ApiResponse<SubmitAnswerResponse>;
  },

  getStatus: (sessionId: string) =>
    request<SessionStatusResponse>(`/api/session/${sessionId}/status`),

  getResults: (sessionId: string) =>
    request<SessionResultsResponse>(`/api/session/${sessionId}/results`),

  speak: async (text: string, language: Language): Promise<Blob | null> => {
    try {
      const response = await fetch(`${API_BASE}/api/tts/speak`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
      });

      if (!response.ok) return null;
      return await response.blob();
    } catch {
      return null;
    }
  },
};
