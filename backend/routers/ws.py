from __future__ import annotations

import base64
import json
import logging
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter(tags=["websocket"])
logger = logging.getLogger(__name__)

_engine = None


def set_engine(engine: Any) -> None:
    global _engine
    _engine = engine


async def _send_json(ws: WebSocket, data: dict) -> None:
    await ws.send_text(json.dumps(data))


async def _send_error(
    ws: WebSocket, code: str, message: str, recoverable: bool = True
) -> None:
    await _send_json(ws, {
        "type": "error",
        "code": code,
        "message": message,
        "recoverable": recoverable,
    })


@router.websocket("/ws/exam/{session_id}")
async def exam_websocket(ws: WebSocket, session_id: str) -> None:
    """WebSocket endpoint for real-time exam flow.

    Client messages:
        - audio_chunk: { type, round, chunk (base64), sequence, timestamp_ms }
        - audio_done:  { type, round, total_chunks, duration_ms }
        - ping:        { type: "ping" }

    Server messages:
        - question, transcription_partial, transcription_final,
          round_result, exam_complete, error, pong
    """
    await ws.accept()
    logger.info("WebSocket connected for session %s", session_id)

    if _engine is None:
        await _send_error(ws, "ENGINE_UNAVAILABLE", "Exam engine not initialized", False)
        await ws.close()
        return

    # Verify session exists
    try:
        status_data = await _engine.get_status(session_id)
    except ValueError:
        await _send_error(ws, "SESSION_NOT_FOUND", "Session not found", False)
        await ws.close()
        return

    # Audio buffer for accumulating chunks per round
    audio_buffers: dict[int, bytearray] = {}

    try:
        while True:
            raw = await ws.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                await _send_error(ws, "INVALID_JSON", "Message is not valid JSON")
                continue

            msg_type = msg.get("type")

            if msg_type == "ping":
                await _send_json(ws, {"type": "pong"})

            elif msg_type == "audio_chunk":
                round_num = msg.get("round", 1)
                chunk_b64 = msg.get("chunk", "")
                try:
                    chunk_bytes = base64.b64decode(chunk_b64)
                except Exception:
                    await _send_error(ws, "INVALID_AUDIO", "Invalid base64 audio chunk")
                    continue

                if round_num not in audio_buffers:
                    audio_buffers[round_num] = bytearray()
                audio_buffers[round_num].extend(chunk_bytes)

            elif msg_type == "audio_done":
                round_num = msg.get("round", 1)
                duration_ms = msg.get("duration_ms", 0)

                audio_bytes = bytes(audio_buffers.pop(round_num, bytearray()))
                if len(audio_bytes) == 0:
                    await _send_error(
                        ws, "NO_AUDIO", "No audio data received for this round"
                    )
                    continue

                # Send partial transcription notification
                await _send_json(ws, {
                    "type": "transcription_partial",
                    "round": round_num,
                    "text": "Transcribing...",
                    "is_final": False,
                })

                try:
                    result = await _engine.process_answer(
                        session_id=session_id,
                        audio_bytes=audio_bytes,
                        round_num=round_num,
                        duration_ms=duration_ms if duration_ms else None,
                    )

                    # Send final transcription
                    transcription = result.get("transcription", {})
                    await _send_json(ws, {
                        "type": "transcription_final",
                        "round": round_num,
                        "text": transcription.get("text", ""),
                        "confidence": transcription.get("confidence", 0),
                        "is_final": True,
                    })

                    # Send round result
                    await _send_json(ws, {
                        "type": "round_result",
                        "round": round_num,
                        "scores": result.get("scores", {}),
                        "feedback": result.get("feedback", {}),
                    })

                    # Send next question or exam complete
                    next_q = result.get("next_question")
                    if next_q:
                        await _send_json(ws, {
                            "type": "question",
                            "round": next_q["round"],
                            "question": next_q,
                        })
                    else:
                        # Exam complete
                        scores = result.get("scores", {})
                        await _send_json(ws, {
                            "type": "exam_complete",
                            "session_id": session_id,
                            "final_cefr_level": scores.get("cefr_level", "A1"),
                            "total_score": scores.get("total", 0),
                        })

                except ValueError as exc:
                    await _send_error(
                        ws, "PROCESSING_ERROR", str(exc), recoverable=True
                    )
                except Exception as exc:
                    logger.error(
                        "Error processing WS answer for session %s round %d: %s",
                        session_id, round_num, exc, exc_info=True,
                    )
                    await _send_error(
                        ws,
                        "TRANSCRIPTION_FAILED",
                        "Could not process audio. Please try again.",
                        recoverable=True,
                    )

            else:
                await _send_error(
                    ws,
                    "UNKNOWN_MESSAGE",
                    f"Unknown message type: {msg_type}",
                    recoverable=True,
                )

    except WebSocketDisconnect:
        logger.info("WebSocket disconnected for session %s", session_id)
    except Exception as exc:
        logger.error("WebSocket error for session %s: %s", session_id, exc, exc_info=True)
        try:
            await _send_error(ws, "INTERNAL_ERROR", "Internal server error", False)
            await ws.close()
        except Exception:
            pass
