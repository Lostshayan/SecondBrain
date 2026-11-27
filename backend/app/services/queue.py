import logging
import redis

from app.config import get_settings
from app.db import SessionLocal
from app.services.pipeline import process_document

logger = logging.getLogger(__name__)
settings = get_settings()

QUEUE_KEY = "secondbrain:jobs"


def get_redis_client() -> redis.Redis | None:
    try:
        client = redis.Redis.from_url(settings.redis_url, decode_responses=True, socket_connect_timeout=1.5)
        client.ping()
        return client
    except Exception:
        return None


def enqueue_document(document_id: str) -> str:
    """Push document ID to Redis queue, or process inline if Redis is unavailable."""
    client = get_redis_client()
    if client is not None:
        client.rpush(QUEUE_KEY, document_id)
        return "queued"

    logger.warning("Redis unavailable; processing document %s synchronously.", document_id)
    db = SessionLocal()
    try:
        process_document(document_id, db)
    finally:
        db.close()
    return "processed_inline"
