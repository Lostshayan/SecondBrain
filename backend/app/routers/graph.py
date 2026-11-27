from fastapi import APIRouter, Depends
import numpy as np
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Document, DocumentChunk
from app.schemas import GraphEdge, GraphNode, GraphOut
from app.services.embeddings import cosine_similarity

router = APIRouter(prefix="/api/graph", tags=["graph"])


@router.get("", response_model=GraphOut)
def get_knowledge_graph(db: Session = Depends(get_db)):
    docs = db.query(Document).filter(Document.status == "ready").all()
    nodes = [
        GraphNode(
            id=d.id,
            label=d.title,
            category=d.category,
            source_type=d.source_type,
            tags=d.tags or [],
            word_count=d.word_count,
        )
        for d in docs
    ]

    # Compute mean embedding centroid per document
    centroids: dict[str, list[float]] = {}
    for d in docs:
        chunks = db.query(DocumentChunk).filter(DocumentChunk.document_id == d.id).all()
        vecs = [c.embedding for c in chunks if c.embedding]
        if vecs:
            mean_vec = np.mean(np.asarray(vecs, dtype=np.float32), axis=0)
            norm = float(np.linalg.norm(mean_vec))
            if norm > 0:
                mean_vec /= norm
            centroids[d.id] = mean_vec.tolist()

    edges: list[GraphEdge] = []
    for i in range(len(docs)):
        for j in range(i + 1, len(docs)):
            d1, d2 = docs[i], docs[j]
            shared_tags = set(d1.tags or []) & set(d2.tags or [])
            sim = 0.0
            if d1.id in centroids and d2.id in centroids:
                sim = cosine_similarity(centroids[d1.id], centroids[d2.id])

            if shared_tags or sim >= 0.28:
                reasons = []
                if shared_tags:
                    reasons.append(f"shared tags: {', '.join(sorted(shared_tags)[:3])}")
                if sim >= 0.28:
                    reasons.append(f"semantic similarity {sim:.2f}")
                weight = round(min(1.0, max(sim, 0.25 + 0.15 * len(shared_tags))), 3)
                edges.append(
                    GraphEdge(
                        source=d1.id,
                        target=d2.id,
                        weight=weight,
                        reason=" & ".join(reasons),
                    )
                )

    return GraphOut(nodes=nodes, edges=edges)
