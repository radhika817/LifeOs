import hmac
import os
from typing import List

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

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

