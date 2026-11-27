from collections import Counter
import math
import re
from typing import Any

import httpx

from app.config import get_settings

settings = get_settings()

STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with",
    "by", "from", "as", "is", "was", "are", "were", "be", "been", "being", "have",
    "has", "had", "do", "does", "did", "will", "would", "could", "should", "may",
    "might", "must", "can", "this", "that", "these", "those", "it", "its", "they",
    "them", "their", "we", "our", "you", "your", "i", "my", "he", "she", "his", "her",
    "not", "no", "yes", "if", "then", "else", "when", "where", "why", "how", "all",
    "any", "both", "each", "few", "more", "most", "other", "some", "such", "than",
    "too", "very", "just", "about", "into", "through", "during", "before", "after",
    "above", "below", "between", "under", "again", "further", "once", "here", "there",
    "also", "only", "own", "same", "so", "which", "who", "whom", "what", "while",
}

CATEGORY_KEYWORDS: dict[str, set[str]] = {
    "AI & ML": {"ai", "llm", "rag", "vector", "embedding", "neural", "transformer", "model", "machine", "learning", "pgvector", "nlp", "training"},
    "Engineering": {"api", "backend", "frontend", "database", "docker", "redis", "postgres", "fastapi", "nextjs", "python", "typescript", "code", "architecture", "system"},
    "Research": {"paper", "study", "experiment", "hypothesis", "analysis", "results", "methodology", "dataset", "citation", "abstract"},
    "Productivity": {"task", "goal", "habit", "workflow", "notes", "schedule", "focus", "learning", "plan", "summary", "review"},
    "Business": {"market", "product", "revenue", "strategy", "user", "customer", "growth", "startup", "pricing", "roadmap"},
}


def _tokenize(text: str) -> list[str]:
    return [w for w in re.findall(r"[a-z0-9]{2,}", text.lower()) if w not in STOPWORDS and not w.isdigit()]


def _split_sentences(text: str) -> list[str]:
    raw = re.split(r"(?<=[.!?])\s+|\n+", text.strip())
    return [s.strip() for s in raw if len(s.strip()) > 20]


def summarize_text(text: str, max_sentences: int = 3) -> str:
    """Zero-cost extractive TextRank-style summarizer using term frequencies."""
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return "No extractable text content."
    sentences = _split_sentences(text)
    if len(sentences) <= max_sentences:
        return " ".join(sentences) if sentences else cleaned[:400]

    words = _tokenize(cleaned)
    if not words:
        return " ".join(sentences[:max_sentences])

    freq = Counter(words)
    max_f = max(freq.values())
    norm_freq = {k: v / max_f for k, v in freq.items()}

    scored: list[tuple[float, int, str]] = []
    for idx, sent in enumerate(sentences):
        tokens = _tokenize(sent)
        if not tokens:
            continue
        score = sum(norm_freq.get(t, 0.0) for t in tokens) / math.sqrt(len(tokens) + 1)
        if idx == 0:
            score *= 1.15
        scored.append((score, idx, sent))

    top = sorted(scored, key=lambda x: x[0], reverse=True)[:max_sentences]
    top_ordered = sorted(top, key=lambda x: x[1])
    return " ".join(s for _, _, s in top_ordered)


def extract_tags(text: str, title: str = "", existing_tags: list[str] | None = None, max_tags: int = 6) -> list[str]:
    """Extract clean lowercase tags using frequency + title boost."""
    base = [t.strip().lower() for t in (existing_tags or []) if t.strip()]
    tokens = _tokenize(f"{title} {title} {text}")
    counts = Counter(tokens)

    for word, _ in counts.most_common(max_tags * 2):
        if len(word) < 3:
            continue
        if word not in base:
            base.append(word)
        if len(base) >= max_tags:
            break
    return base[:max_tags]


def categorize_text(text: str, title: str = "", source_type: str = "note") -> str:
    tokens = set(_tokenize(f"{title} {text[:3000]}"))
    best_cat = "Web Clip" if source_type == "webpage" else "General"
    best_hits = 0
    for cat, keywords in CATEGORY_KEYWORDS.items():
        hits = len(tokens & keywords)
        if hits > best_hits:
            best_hits = hits
            best_cat = cat
    return best_cat


def synthesize_rag_answer(query: str, chunks: list[dict[str, Any]]) -> tuple[str, str]:
    """
    Generate a grounded answer from retrieved chunks.
    Uses free local Ollama if OLLAMA_BASE_URL is configured; otherwise uses zero-cost extractive synthesis.
    Returns (answer_text, mode).
    """
    if not chunks:
        return (
            "I couldn't find any matching documents in your SecondBrain yet. Try uploading a PDF, note, or clipping a webpage first.",
            "local-extractive",
        )

    context_block = "\n\n".join(
        f"[{i + 1}] ({c['document_title']}): {c['content']}" for i, c in enumerate(chunks)
    )

    if settings.ollama_base_url:
        try:
            prompt = (
                "You are SecondBrain, a personal knowledge assistant. Answer the user's question using ONLY "
                "the numbered context snippets below. Cite sources inline as [1], [2], etc.\n\n"
                f"Context:\n{context_block}\n\nQuestion: {query}\nAnswer:"
            )
            resp = httpx.post(
                f"{settings.ollama_base_url.rstrip('/')}/api/generate",
                json={"model": settings.ollama_model, "prompt": prompt, "stream": False},
                timeout=30.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                text = (data.get("response") or "").strip()
                if text:
                    return text, f"ollama:{settings.ollama_model}"
        except Exception:
            pass

    # Zero-cost extractive RAG synthesizer
    query_terms = set(_tokenize(query))
    candidate_sentences: list[tuple[float, int, str]] = []
    for idx, chunk in enumerate(chunks):
        for sent in _split_sentences(chunk["content"]):
            s_terms = set(_tokenize(sent))
            overlap = len(query_terms & s_terms)
            score = overlap * 2.0 + float(chunk.get("score", 0.0))
            candidate_sentences.append((score, idx + 1, sent))

    if not candidate_sentences:
        bullets = [f"- {c['content'][:220].strip()}... [{i + 1}]" for i, c in enumerate(chunks[:3])]
        return "Based on your saved knowledge:\n\n" + "\n".join(bullets), "local-extractive"

    top_sents = sorted(candidate_sentences, key=lambda x: x[0], reverse=True)[:4]
    seen: set[str] = set()
    lines: list[str] = []
    for _, cit_idx, sent in top_sents:
        norm = sent.lower()
        if norm in seen:
            continue
        seen.add(norm)
        lines.append(f"{sent} [{cit_idx}]")

    answer = "Here is what I found in your SecondBrain:\n\n" + "\n\n".join(lines)
    return answer, "local-extractive"
