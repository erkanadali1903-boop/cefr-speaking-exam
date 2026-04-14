from __future__ import annotations

import io

import pytest
import pytest_asyncio
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_start_session_success(test_client: AsyncClient) -> None:
    response = await test_client.post(
        "/api/session/start",
        json={"language": "ro", "target_level": "B1", "auto_detect": False},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["success"] is True
    data = body["data"]
    assert data["session_id"].startswith("ses_")
    assert data["language"] == "ro"
    assert data["target_level"] == "B1"
    assert data["total_rounds"] == 5
    assert data["current_round"] == 1
    assert data["question"] is not None
    assert data["question"]["round"] == 1
    assert data["question"]["topic"] == "daily_routine"


@pytest.mark.asyncio
async def test_start_session_auto_detect(test_client: AsyncClient) -> None:
    response = await test_client.post(
        "/api/session/start",
        json={"language": "pl", "auto_detect": True},
    )
    assert response.status_code == 201
    data = response.json()["data"]
    assert data["auto_detect"] is True
    assert data["target_level"] == "B1"  # Default for auto-detect


@pytest.mark.asyncio
async def test_start_session_invalid_language(test_client: AsyncClient) -> None:
    response = await test_client.post(
        "/api/session/start",
        json={"language": "xx", "target_level": "B1"},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_get_status(test_client: AsyncClient) -> None:
    # Start a session first
    start_resp = await test_client.post(
        "/api/session/start",
        json={"language": "it", "target_level": "A2"},
    )
    session_id = start_resp.json()["data"]["session_id"]

    # Get status
    response = await test_client.get(f"/api/session/{session_id}/status")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["session_id"] == session_id
    assert data["language"] == "it"
    assert data["state"] == "IN_PROGRESS"
    assert data["current_round"] == 1


@pytest.mark.asyncio
async def test_get_status_not_found(test_client: AsyncClient) -> None:
    response = await test_client.get("/api/session/ses_nonexistent/status")
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_submit_answer(test_client: AsyncClient) -> None:
    # Start session
    start_resp = await test_client.post(
        "/api/session/start",
        json={"language": "ro", "target_level": "B1"},
    )
    session_id = start_resp.json()["data"]["session_id"]

    # Submit audio answer
    audio_data = b"\xff\xfb\x90\x00" * 1000  # fake audio bytes
    response = await test_client.post(
        f"/api/session/{session_id}/answer",
        files={"audio": ("audio.webm", io.BytesIO(audio_data), "audio/webm")},
        data={"round": "1", "duration_ms": "8500"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    data = body["data"]
    assert data["session_id"] == session_id
    assert data["round"] == 1
    assert data["transcription"]["text"] != ""
    assert data["scores"]["total"] > 0
    assert data["next_question"] is not None
    assert data["next_question"]["round"] == 2


@pytest.mark.asyncio
async def test_submit_answer_session_not_found(test_client: AsyncClient) -> None:
    audio_data = b"\xff\xfb\x90\x00" * 100
    response = await test_client.post(
        "/api/session/ses_nonexistent/answer",
        files={"audio": ("audio.webm", io.BytesIO(audio_data), "audio/webm")},
        data={"round": "1"},
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_submit_answer_empty_audio(test_client: AsyncClient) -> None:
    start_resp = await test_client.post(
        "/api/session/start",
        json={"language": "ro", "target_level": "B1"},
    )
    session_id = start_resp.json()["data"]["session_id"]

    response = await test_client.post(
        f"/api/session/{session_id}/answer",
        files={"audio": ("audio.webm", io.BytesIO(b""), "audio/webm")},
        data={"round": "1"},
    )
    assert response.status_code == 422


@pytest.mark.asyncio
async def test_results_not_complete(test_client: AsyncClient) -> None:
    start_resp = await test_client.post(
        "/api/session/start",
        json={"language": "ro", "target_level": "B1"},
    )
    session_id = start_resp.json()["data"]["session_id"]

    response = await test_client.get(f"/api/session/{session_id}/results")
    assert response.status_code == 400
    assert "not yet completed" in response.json()["detail"]["error"].lower()


@pytest.mark.asyncio
async def test_full_exam_flow(test_client: AsyncClient) -> None:
    """Test complete 5-round exam flow."""
    start_resp = await test_client.post(
        "/api/session/start",
        json={"language": "ro", "target_level": "B1"},
    )
    session_id = start_resp.json()["data"]["session_id"]
    audio_data = b"\xff\xfb\x90\x00" * 1000

    for round_num in range(1, 6):
        response = await test_client.post(
            f"/api/session/{session_id}/answer",
            files={"audio": ("audio.webm", io.BytesIO(audio_data), "audio/webm")},
            data={"round": str(round_num), "duration_ms": "8500"},
        )
        assert response.status_code == 200
        data = response.json()["data"]
        assert data["round"] == round_num

        if round_num < 5:
            assert data["next_question"] is not None
        else:
            assert data["next_question"] is None

    # Get final results
    results_resp = await test_client.get(f"/api/session/{session_id}/results")
    assert results_resp.status_code == 200
    results = results_resp.json()["data"]
    assert results["session_id"] == session_id
    assert results["final_score"] is not None
    assert len(results["per_round"]) == 5
    assert results["examiner_summary"] is not None
