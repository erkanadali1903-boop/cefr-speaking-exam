import type {
  WSMessage,
  WSTranscriptionPartial,
  WSTranscriptionFinal,
  WSRoundResult,
  WSQuestion,
  WSExamComplete,
  WSError,
} from '@/types/ws';
import type { RoundResult, Question, Feedback, RoundScore } from '@/types/exam';

type WSEventHandler = {
  onTranscriptPartial?: (text: string) => void;
  onTranscriptFinal?: (text: string, confidence: number) => void;
  onRoundResult?: (round: number, scores: RoundScore, feedback: Feedback) => void;
  onNextQuestion?: (question: Question) => void;
  onExamComplete?: (sessionId: string, finalLevel: string, totalScore: number) => void;
  onError?: (code: string, message: string, recoverable: boolean) => void;
  onOpen?: () => void;
  onClose?: () => void;
};

export class ExamWebSocketClient {
  private ws: WebSocket | null = null;
  private handlers: WSEventHandler;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private sessionId: string;
  private baseUrl: string;

  constructor(sessionId: string, handlers: WSEventHandler) {
    this.sessionId = sessionId;
    this.handlers = handlers;
    this.baseUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:8000';
  }

  connect(): void {
    try {
      this.ws = new WebSocket(`${this.baseUrl}/ws/exam/${this.sessionId}`);
      this.ws.binaryType = 'arraybuffer';

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.handlers.onOpen?.();
      };

      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const message: WSMessage = JSON.parse(event.data as string);
          this.handleMessage(message);
        } catch {
          // Binary data (audio response) - ignore parse errors
        }
      };

      this.ws.onclose = () => {
        this.handlers.onClose?.();
        this.attemptReconnect();
      };

      this.ws.onerror = () => {
        this.handlers.onError?.('WS_ERROR', 'WebSocket connection error', true);
      };
    } catch (error) {
      this.handlers.onError?.(
        'WS_CONNECT_FAIL',
        error instanceof Error ? error.message : 'Failed to connect',
        false,
      );
    }
  }

  private handleMessage(message: WSMessage): void {
    switch (message.type) {
      case 'transcription_partial': {
        const msg = message as unknown as WSTranscriptionPartial;
        this.handlers.onTranscriptPartial?.(msg.text);
        break;
      }
      case 'transcription_final': {
        const msg = message as unknown as WSTranscriptionFinal;
        this.handlers.onTranscriptFinal?.(msg.text, msg.confidence);
        break;
      }
      case 'round_result': {
        const msg = message as unknown as WSRoundResult;
        this.handlers.onRoundResult?.(msg.round, msg.scores, msg.feedback);
        break;
      }
      case 'question': {
        const msg = message as unknown as WSQuestion;
        this.handlers.onNextQuestion?.(msg.question);
        break;
      }
      case 'exam_complete': {
        const msg = message as unknown as WSExamComplete;
        this.handlers.onExamComplete?.(msg.session_id, msg.final_cefr_level, msg.total_score);
        break;
      }
      case 'error': {
        const msg = message as unknown as WSError;
        this.handlers.onError?.(msg.code, msg.message, msg.recoverable);
        break;
      }
      case 'pong':
        break;
    }
  }

  sendAudioChunk(chunk: ArrayBuffer, sequence: number, round: number): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return;

    const base64 = btoa(
      String.fromCharCode(...new Uint8Array(chunk))
    );

    this.ws.send(
      JSON.stringify({
        type: 'audio_chunk',
        round,
        chunk: base64,
        sequence,
      })
    );
  }

  sendAudioDone(totalChunks: number, round: number, durationMs?: number): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return;

    this.ws.send(
      JSON.stringify({
        type: 'audio_done',
        round,
        total_chunks: totalChunks,
        duration_ms: durationMs ?? 0,
      })
    );
  }

  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;
    this.reconnectAttempts++;
    setTimeout(() => this.connect(), 1000 * this.reconnectAttempts);
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
