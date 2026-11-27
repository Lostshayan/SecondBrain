from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import ActivityLog
from app.schemas import SearchResult
from app.services.retrieval import semantic_search_chunks

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("", response_model=list[SearchResult])
def search_knowledge(
    q: str = Query(..., min_length=1),
    limit: int = Query(default=10, ge=1, le=30),
    tag: str | None = None,
    db: Session = Depends(get_db),
):
    results = semantic_search_chunks(db=db, query=q, limit=limit, tag=tag)
    db.add(ActivityLog(event_type="search", words_processed=len(q.split())))
    db.commit()
    return results
