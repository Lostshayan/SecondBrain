from typing import Any

from sqlalchemy.orm import Session

from app.models import Document, DocumentChunk
from app.services.embeddings import cosine_similarity, embed_text


def semantic_search_chunks(
    db: Session,
    query: str,
    limit: int = 8,
    document_ids: list[str] | None = None,
    tag: str | None = None,
) -> list[dict[str, Any]]:
    """
    Retrieve top-k chunks using pgvector cosine distance on PostgreSQL,
    or in-memory cosine similarity on SQLite.
    """
    q_vec = embed_text(query)
    dialect = db.bind.dialect.name if db.bind is not None else "sqlite"

    if dialect == "postgresql":
        distance_expr = DocumentChunk.embedding.cosine_distance(q_vec)
        stmt = (
            db.query(DocumentChunk, Document, (1.0 - distance_expr).label("score"))
            .join(Document, Document.id == DocumentChunk.document_id)
            .filter(Document.status == "ready")
            .filter(DocumentChunk.embedding.isnot(None))
        )
        if document_ids:
            stmt = stmt.filter(Document.id.in_(document_ids))
        rows = stmt.order_by(distance_expr.asc()).limit(limit * 3 if tag else limit).all()
        results: list[dict[str, Any]] = []
        for chunk, doc, score in rows:
            if tag and tag.lower() not in [t.lower() for t in (doc.tags or [])]:
                continue
            results.append(
                {
                    "chunk_id": chunk.id,
                    "document_id": doc.id,
                    "document_title": doc.title,
                    "source_type": doc.source_type,
                    "category": doc.category,
                    "tags": doc.tags or [],
                    "content": chunk.content,
                    "score": round(float(score), 4),
                }
            )
            if len(results) >= limit:
                break
        return results

    # SQLite / local test fallback
    stmt = (
        db.query(DocumentChunk, Document)
        .join(Document, Document.id == DocumentChunk.document_id)
        .filter(Document.status == "ready")
    )
    if document_ids:
        stmt = stmt.filter(Document.id.in_(document_ids))

    scored: list[dict[str, Any]] = []
    for chunk, doc in stmt.all():
        if tag and tag.lower() not in [t.lower() for t in (doc.tags or [])]:
            continue
        if not chunk.embedding:
            continue
        score = cosine_similarity(q_vec, chunk.embedding)
        scored.append(
            {
                "chunk_id": chunk.id,
                "document_id": doc.id,
                "document_title": doc.title,
                "source_type": doc.source_type,
                "category": doc.category,
                "tags": doc.tags or [],
                "content": chunk.content,
                "score": round(float(score), 4),
            }
        )
    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:limit]
