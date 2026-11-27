from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import ActivityLog, ChatMessage, Document, DocumentChunk

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("")
def get_analytics(db: Session = Depends(get_db)):
    docs = db.query(Document).all()
    total_chunks = db.query(DocumentChunk).count()
    total_chats = db.query(ChatMessage).filter(ChatMessage.role == "user").count()

    total_words = sum(d.word_count for d in docs)
    categories = Counter(d.category for d in docs)
    tag_counts: Counter[str] = Counter()
    for d in docs:
        for t in d.tags or []:
            tag_counts[t] += 1

    # Daily activity over last 14 days
    now = datetime.now(timezone.utc).date()
    days = [now - timedelta(days=i) for i in range(13, -1, -1)]
    daily_docs: dict[str, int] = defaultdict(int)
    daily_words: dict[str, int] = defaultdict(int)
    daily_events: dict[str, int] = defaultdict(int)

    for d in docs:
        day_str = d.created_at.date().isoformat()
        daily_docs[day_str] += 1
        daily_words[day_str] += d.word_count

    logs = db.query(ActivityLog).all()
    active_dates = set()
    for log in logs:
        day_str = log.created_at.date().isoformat()
        daily_events[day_str] += 1
        active_dates.add(log.created_at.date())

    # Calculate current streak
    streak = 0
    cursor = now
    while cursor in active_dates:
        streak += 1
        cursor -= timedelta(days=1)

    timeline = [
        {
            "date": day.isoformat(),
            "documents": daily_docs[day.isoformat()],
            "words": daily_words[day.isoformat()],
            "interactions": daily_events[day.isoformat()],
        }
        for day in days
    ]

    return {
        "totals": {
            "documents": len(docs),
            "ready_documents": sum(1 for d in docs if d.status == "ready"),
            "chunks": total_chunks,
            "words": total_words,
            "chats": total_chats,
            "streak_days": streak,
        },
        "categories": [{"name": k, "count": v} for k, v in categories.most_common()],
        "top_tags": [{"tag": k, "count": v} for k, v in tag_counts.most_common(12)],
        "timeline": timeline,
    }
