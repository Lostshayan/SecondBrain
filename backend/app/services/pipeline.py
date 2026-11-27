from sqlalchemy.orm import Session

from app.models import ActivityLog, Document, DocumentChunk
from app.services.embeddings import chunk_text, embed_text
from app.services.extractor import extract_text_from_file, extract_text_from_url
from app.services.nlp import categorize_text, extract_tags, summarize_text


def process_document(document_id: str, db: Session) -> Document | None:
    doc = db.get(Document, document_id)
    if doc is None:
        return None

    doc.status = "processing"
    doc.error_message = None
    db.commit()

    try:
        text = (doc.raw_text or "").strip()

        if not text and doc.file_path:
            text = extract_text_from_file(doc.file_path, doc.source_type)
        elif not text and doc.source_url:
            fetched_title, fetched_text = extract_text_from_url(doc.source_url)
            if not doc.title or doc.title == doc.source_url:
                doc.title = fetched_title
            text = fetched_text

        doc.raw_text = text
        doc.word_count = len(text.split()) if text else 0
        doc.summary = summarize_text(text)
        doc.tags = extract_tags(text, title=doc.title, existing_tags=doc.tags or [])
        if not doc.category or doc.category == "General":
            doc.category = categorize_text(text, title=doc.title, source_type=doc.source_type)

        # Replace existing chunks
        db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()
        chunks = chunk_text(text) if text else [doc.title]
        for idx, chunk_str in enumerate(chunks):
            vec = embed_text(chunk_str)
            db.add(
                DocumentChunk(
                    document_id=doc.id,
                    chunk_index=idx,
                    content=chunk_str,
                    token_count=len(chunk_str.split()),
                    embedding=vec,
                )
            )

        doc.status = "ready"
        db.add(
            ActivityLog(
                event_type="process",
                document_id=doc.id,
                words_processed=doc.word_count,
            )
        )
        db.commit()
        db.refresh(doc)
        return doc
    except Exception as exc:
        db.rollback()
        doc = db.get(Document, document_id)
        if doc is not None:
            doc.status = "failed"
            doc.error_message = str(exc)[:1000]
            db.commit()
            db.refresh(doc)
        return doc
