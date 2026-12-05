import asyncio
import hmac
import os
from typing import List

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.graph import build_agent_graph
from app.schemas import (
    AgentRunRequest,
    AgentRunResponse,
    BriefingRequest,
    BriefingResponse,
)

load_dotenv()

EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "gemini-embedding-001")
EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "1536"))
MAX_TEXT_CHARS = 8000
BATCH_SIZE = 20

app = FastAPI(title="LifeOS AI Service", version="0.1.0")


class EmbedRequest(BaseModel):
    texts: List[str] = Field(..., min_length=1, max_length=100)


class EmbedResponse(BaseModel):
    embeddings: List[List[float]]


def verify_service_secret(x_service_secret: str | None = Header(default=None)):
    expected = os.getenv("AI_SERVICE_SECRET", "")
    if not expected:
        raise HTTPException(
            status_code=500, detail="AI_SERVICE_SECRET is not configured"
        )
    if not x_service_secret or not hmac.compare_digest(x_service_secret, expected):
        raise HTTPException(status_code=401, detail="Invalid or missing service secret")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": EMBEDDING_MODEL,
        "dim": EMBEDDING_DIM,
        "key_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
    }


@app.post("/embed", response_model=EmbedResponse, dependencies=[Depends(verify_service_secret)])
def embed_texts(payload: EmbedRequest):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured on AI service",
        )

    cleaned = [t[:MAX_TEXT_CHARS] if t else " " for t in payload.texts]
    client = genai.Client(api_key=api_key)
    all_embeddings: List[List[float]] = []

    try:
        for i in range(0, len(cleaned), BATCH_SIZE):
            batch = cleaned[i : i + BATCH_SIZE]
            response = client.models.embed_content(
                model=EMBEDDING_MODEL,
                contents=batch,
                config=types.EmbedContentConfig(
                    output_dimensionality=EMBEDDING_DIM,
                ),
            )
            if not response.embeddings:
                raise RuntimeError("Empty embedding response from provider")
            for emb in response.embeddings:
                all_embeddings.append(list(emb.values))
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Embedding provider error: {type(exc).__name__}",
        ) from exc

    return EmbedResponse(embeddings=all_embeddings)


@app.post(
    "/agent/run",
    response_model=AgentRunResponse,
    dependencies=[Depends(verify_service_secret)],
)
async def run_agent(payload: AgentRunRequest):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured on AI service",
        )

    compiled = build_agent_graph()
    initial_state = {
        "message": payload.message,
        "history": [h.model_dump() for h in payload.history],
        "user_id": payload.user_id,
        "internal_token": payload.internal_token,
        "conversation_id": payload.conversation_id,
        "trace": [],
    }

    try:
        final_state = await asyncio.wait_for(
            asyncio.to_thread(compiled.invoke, initial_state),
            timeout=45.0,
        )
    except asyncio.TimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail="AI agent timed out while planning your request",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"AI agent error: {type(exc).__name__}",
        ) from exc

    return AgentRunResponse(
        reply=final_state.get("reply", ""),
        proposed_action_ids=final_state.get("proposed_action_ids", []),
        trace=final_state.get("trace", []),
        structured_review=final_state.get("structured_review"),
    )


@app.post(
    "/agent/briefing",
    response_model=BriefingResponse,
    dependencies=[Depends(verify_service_secret)],
)
async def run_briefing(payload: BriefingRequest):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured on AI service",
        )

    compiled = build_agent_graph()
    prompt = (
        "Generate my morning briefing: summarize today's deadlines, pending tasks, "
        "one learning suggestion, and any at-risk goal, plus propose a suggested schedule."
    )
    initial_state = {
        "message": prompt,
        "history": [],
        "user_id": payload.user_id,
        "internal_token": payload.internal_token,
        "conversation_id": payload.conversation_id,
        "trace": [],
        "agent_errors": [],
    }
    try:
        final_state = await asyncio.wait_for(
            asyncio.to_thread(compiled.invoke, initial_state),
            timeout=30.0,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Briefing error: {type(exc).__name__}") from exc

    lines = [
        line.lstrip("-• ").strip()
        for line in (final_state.get("reply") or "").splitlines()
        if line.strip()
    ][:4]
    tones = ["coral", "blue", "teal", "purple"]
    bullets = [
        {"id": f"ai-b{i}", "text": txt, "tone": tones[i % len(tones)]}
        for i, txt in enumerate(lines)
    ]
    return BriefingResponse(
        bullets=bullets,
        proposed_action_ids=final_state.get("proposed_action_ids", []),
        trace=final_state.get("trace", []),
    )

