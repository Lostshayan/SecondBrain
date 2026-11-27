from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class NoteCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    content: str = Field(..., min_length=1)
    tags: list[str] = Field(default_factory=list)
    category: str | None = None


class WebClipCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    url: str = Field(..., min_length=1, max_length=2000)
    content: str = ""
    tags: list[str] = Field(default_factory=list)


class DocumentOut(BaseModel):
    id: str
    title: str
    source_type: str
    source_url: str | None = None
    summary: str
    tags: list[str]
    category: str
    status: str
    error_message: str | None = None
    word_count: int
    created_at: datetime
    updated_at: datetime
    raw_text: str | None = None

    model_config = {"from_attributes": True}


class SearchResult(BaseModel):
    chunk_id: str
    document_id: str
    document_title: str
    source_type: str
    category: str
    tags: list[str]
    content: str
    score: float


class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1)
    session_id: str = "default"
    document_ids: list[str] | None = None
    top_k: int = Field(default=5, ge=1, le=15)


class Citation(BaseModel):
    index: int
    document_id: str
    document_title: str
    chunk_id: str
    snippet: str
    score: float


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation]
    mode: str
    session_id: str


class ChatMessageOut(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    citations: list[dict[str, Any]]
    created_at: datetime

    model_config = {"from_attributes": True}


class GraphNode(BaseModel):
    id: str
    label: str
    category: str
    source_type: str
    tags: list[str]
    word_count: int


class GraphEdge(BaseModel):
    source: str
    target: str
    weight: float
    reason: str


class GraphOut(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
