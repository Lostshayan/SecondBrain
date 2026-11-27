import logging
import time

import redis

from app.config import get_settings
from app.db import SessionLocal, init_db
from app.services.pipeline import process_document
from app.services.queue import QUEUE_KEY

logging.basicConfig(level=logging.INFO, format="%(asctime)s [worker] %(levelname)s: %(message)s")
logger = logging.getLogger(__name__)
settings = get_settings()


def run_worker() -> None:
    init_db()
    logger.info("SecondBrain background worker started. Listening on %s", QUEUE_KEY)
    client = redis.Redis.from_url(settings.redis_url, decode_responses=True)

    while True:
        try:
            item = client.blpop(QUEUE_KEY, timeout=5)
            if not item:
                continue
            _, doc_id = item
            logger.info("Processing document %s", doc_id)
            db = SessionLocal()
            try:
                doc = process_document(doc_id, db)
                status = doc.status if doc else "missing"
                logger.info("Finished document %s -> %s", doc_id, status)
            finally:
                db.close()
        except redis.exceptions.ConnectionError as exc:
            logger.warning("Redis connection lost (%s); retrying in 3s...", exc)
            time.sleep(3)
        except Exception as exc:
            logger.exception("Unexpected worker error: %s", exc)
            time.sleep(1)


if __name__ == "__main__":
    run_worker()
