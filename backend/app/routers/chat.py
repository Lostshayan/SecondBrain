from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import ActivityLog, ChatMessage
from app.schemas import ChatMessageOut, ChatRequest, ChatResponse, Citation
from app.services.nlp import synthesize_rag_answer
from app.services.retrieval import semantic_search_chunks

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("", response_model=ChatResponse)
def chat_with_documents(payload: ChatRequest, db: Session = Depends(get_db)):
    chunks = semantic_search_chunks(
        db=db,
        query=payload.query,
        limit=payload.top_k,
        document_ids=payload.document_ids,
    )
    answer, mode = synthesize_rag_answer(payload.query, chunks)

    citations = [
        Citation(
            index=i + 1,
            document_id=c["document_id"],
            document_title=c["document_title"],
            chunk_id=c["chunk_id"],
            snippet=c["content"][:220],
            score=c["score"],
        )
        for i, c in enumerate(chunks)
    ]

    db.add(ChatMessage(session_id=payload.session_id, role="user", content=payload.query, citations=[]))
    db.add(
        ChatMessage(
            session_id=payload.session_id,
            role="assistant",
            content=answer,
            citations=[c.model_dump() for c in citations],
        )
    )
    db.add(ActivityLog(event_type="chat", words_processed=len(payload.query.split())))
    db.commit()

    return ChatResponse(answer=answer, citations=citations, mode=mode, session_id=payload.session_id)


@router.get("/history", response_model=list[ChatMessageOut])
def get_chat_history(session_id: str = "default", db: Session = Depends(get_db)):
    return (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
