// Message types aligned with backend routers/ws.py
export type WSMessageType =
  | 'audio_chunk'
  | 'audio_done'
  | 'transcription_partial'
  | 'transcription_final'
  | 'round_result'
  | 'question'
  | 'exam_complete'
  | 'error'
  | 'ping'
  | 'pong';

export interface WSMessage {
  type: WSMessageType;
  [key: string]: unknown;
}

export interface WSAudioChunk {
  type: 'audio_chunk';
  round: number;
  chunk: string; // base64
  sequence: number;
}

export interface WSAudioDone {
  type: 'audio_done';
  round: number;
  total_chunks: number;
  duration_ms?: number;
}

export interface WSTranscriptionPartial {
  type: 'transcription_partial';
  round: number;
  text: string;
  is_final: false;
}

export interface WSTranscriptionFinal {
  type: 'transcription_final';
  round: number;
  text: string;
  confidence: number;
  is_final: true;
}

export interface WSRoundResult {
  type: 'round_result';
  round: number;
  scores: import('./exam').RoundScore;
  feedback: import('./exam').Feedback;
}

export interface WSQuestion {
  type: 'question';
  round: number;
  question: import('./exam').Question;
}

export interface WSExamComplete {
  type: 'exam_complete';
  session_id: string;
  final_cefr_level: string;
  total_score: number;
}

export interface WSError {
  type: 'error';
  code: string;
  message: string;
  recoverable: boolean;
}
