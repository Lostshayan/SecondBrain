import hashlib
import math
import re
from typing import Iterable

import numpy as np

from app.config import get_settings

settings = get_settings()

_WORD_RE = re.compile(r"[a-z0-9]+")


def _hash_token(token: str, dim: int) -> tuple[int, float]:
    digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
    val = int.from_bytes(digest, "little")
    idx = val % dim
    sign = 1.0 if ((val >> 63) & 1) == 0 else -1.0
    return idx, sign


def embed_text(text: str, dim: int | None = None) -> list[float]:
    """Generate a deterministic, L2-normalized local embedding vector (zero API cost)."""
    target_dim = dim or settings.embedding_dim
    vec = np.zeros(target_dim, dtype=np.float32)

    cleaned = text.lower().strip()
    if not cleaned:
        return vec.tolist()

    words = _WORD_RE.findall(cleaned)
    # Word unigrams (weight 2.0)
    for w in words:
        idx, sign = _hash_token(f"w:{w}", target_dim)
        vec[idx] += 2.0 * sign

    # Word bigrams (weight 1.5)
    for i in range(len(words) - 1):
        idx, sign = _hash_token(f"b:{words[i]}_{words[i + 1]}", target_dim)
        vec[idx] += 1.5 * sign

    # Character trigrams for morphological similarity (weight 0.6)
    for w in words:
        if len(w) >= 3:
            for i in range(len(w) - 2):
                idx, sign = _hash_token(f"c:{w[i : i + 3]}", target_dim)
                vec[idx] += 0.6 * sign

    norm = float(np.linalg.norm(vec))
    if norm > 0:
        vec /= norm
    return vec.tolist()


def cosine_similarity(a: Iterable[float], b: Iterable[float]) -> float:
    va = np.asarray(list(a), dtype=np.float32)
    vb = np.asarray(list(b), dtype=np.float32)
    na = float(np.linalg.norm(va))
    nb = float(np.linalg.norm(vb))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return float(np.dot(va, vb) / (na * nb))


def chunk_text(text: str, chunk_size: int | None = None, overlap: int | None = None) -> list[str]:
    """Split text into overlapping chunks preserving sentence/word boundaries where possible."""
    size = chunk_size or settings.chunk_size
    ov = overlap or settings.chunk_overlap
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return []
    if len(cleaned) <= size:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    n = len(cleaned)
    while start < n:
        end = min(start + size, n)
        if end < n:
            split_at = cleaned.rfind(". ", start, end)
            if split_at == -1 or split_at <= start + size // 2:
                split_at = cleaned.rfind(" ", start, end)
            if split_at > start + size // 3:
                end = split_at + 1
        piece = cleaned[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= n:
            break
        start = max(end - ov, start + 1)
    return chunks
