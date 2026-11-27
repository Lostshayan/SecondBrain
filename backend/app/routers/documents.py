from pathlib import Path
import shutil
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.models import ActivityLog, Document
from app.schemas import DocumentOut, NoteCreate, WebClipCreate
from app.services.queue import enqueue_document

router = APIRouter(prefix="/api/documents", tags=["documents"])
settings = get_settings()


def _infer_source_type(filename: str) -> str:
    ext = Path(filename).suffix.lower()
    if ext == ".pdf":
        return "pdf"
    if ext in {".docx", ".doc"}:
        return "docx"
    if ext in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff"}:
        return "image"
    return "text"


@router.post("/upload", response_model=DocumentOut)
def upload_document(
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    category: str | None = Form(default=None),
    db: Session = Depends(get_db),
):
    upload_dir = Path(settings.upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)

    doc_id = str(uuid.uuid4())
    safe_name = Path(file.filename or "upload.txt").name
    dest_path = upload_dir / f"{doc_id}_{safe_name}"

    with dest_path.open("wb") as out:
        shutil.copyfileobj(file.file, out)

    doc = Document(
        id=doc_id,
        title=title or safe_name,
        source_type=_infer_source_type(safe_name),
        file_path=str(dest_path),
        category=category or "General",
        status="pending",
    )
    db.add(doc)
    db.add(ActivityLog(event_type="upload", document_id=doc_id, words_processed=0))
    db.commit()
    db.refresh(doc)

    enqueue_document(doc.id)
    db.refresh(doc)
    return doc


@router.post("/note", response_model=DocumentOut)
def create_note(payload: NoteCreate, db: Session = Depends(get_db)):
    doc = Document(
        title=payload.title,
        source_type="note",
        raw_text=payload.content,
        tags=[t.strip().lower() for t in payload.tags if t.strip()],
        category=payload.category or "General",
        status="pending",
    )
    db.add(doc)
    db.add(ActivityLog(event_type="note", document_id=doc.id, words_processed=0))
    db.commit()
    db.refresh(doc)

    enqueue_document(doc.id)
    db.refresh(doc)
    return doc


@router.post("/clip", response_model=DocumentOut)
def clip_webpage(payload: WebClipCreate, db: Session = Depends(get_db)):
    doc = Document(
        title=payload.title,
        source_type="webpage",
        source_url=payload.url,
        raw_text=payload.content,
        tags=[t.strip().lower() for t in payload.tags if t.strip()],
        category="Web Clip",
        status="pending",
    )
    db.add(doc)
    db.add(ActivityLog(event_type="clip", document_id=doc.id, words_processed=0))
    db.commit()
    db.refresh(doc)

    enqueue_document(doc.id)
    db.refresh(doc)
    return doc


@router.get("", response_model=list[DocumentOut])
def list_documents(
    category: str | None = None,
    tag: str | None = None,
    source_type: str | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(Document).order_by(Document.created_at.desc())
    if category:
        query = query.filter(Document.category == category)
    if source_type:
        query = query.filter(Document.source_type == source_type)
    docs = query.all()
    if tag:
        t_low = tag.lower()
        docs = [d for d in docs if t_low in [x.lower() for x in (d.tags or [])]]
    return docs


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(document_id: str, db: Session = Depends(get_db)):
    doc = db.get(Document, document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


@router.post("/{document_id}/reprocess", response_model=DocumentOut)
def reprocess_document(document_id: str, db: Session = Depends(get_db)):
    doc = db.get(Document, document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")
    doc.status = "pending"
    db.commit()
    enqueue_document(doc.id)
    db.refresh(doc)
    return doc


@router.delete("/{document_id}")
def delete_document(document_id: str, db: Session = Depends(get_db)):
    doc = db.get(Document, document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.file_path:
        Path(doc.file_path).unlink(missing_ok=True)
    db.delete(doc)
    db.commit()
    return {"deleted": True, "id": document_id}
