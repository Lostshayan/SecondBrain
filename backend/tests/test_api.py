import os
import tempfile

os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.gettempdir()}/secondbrain_test.db"
os.environ["REDIS_URL"] = "redis://localhost:6399/9"  # force inline fallback in tests

from fastapi.testclient import TestClient

from app.db import Base, engine, init_db
from app.main import app


def setup_module():
    Base.metadata.drop_all(bind=engine)
    init_db()


client = TestClient(app)


def test_health():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_note_rag_graph_analytics_flow():
    # 1. Create two related notes
    r1 = client.post(
        "/api/documents/note",
        json={
            "title": "PostgreSQL pgvector RAG Architecture",
            "content": (
                "pgvector enables storing 384-dimensional embeddings inside PostgreSQL. "
                "Using cosine distance operators allows fast semantic search across document chunks. "
                "Background workers process PDFs asynchronously via Redis."
            ),
            "tags": ["postgres", "rag"],
        },
    )
    assert r1.status_code == 200
    doc1 = r1.json()
    assert doc1["status"] == "ready"
    assert doc1["summary"]
    assert "postgres" in doc1["tags"]

    r2 = client.post(
        "/api/documents/note",
        json={
            "title": "Redis Background Workers in Python",
            "content": (
                "Redis lists with BLPOP provide a simple, reliable queue for Python background workers. "
                "Workers extract text from PDFs, generate vector embeddings, and update PostgreSQL."
            ),
            "tags": ["redis", "postgres"],
        },
    )
    assert r2.status_code == 200
    doc2 = r2.json()
    assert doc2["status"] == "ready"

    # 2. Semantic search
    s = client.get("/api/search", params={"q": "pgvector cosine embeddings"})
    assert s.status_code == 200
    hits = s.json()
    assert len(hits) >= 1
    assert hits[0]["document_id"] == doc1["id"]

    # 3. Chat with documents
    c = client.post("/api/chat", json={"query": "How does pgvector work with embeddings?"})
    assert c.status_code == 200
    chat_data = c.json()
    assert "pgvector" in chat_data["answer"].lower() or len(chat_data["citations"]) >= 1
    assert chat_data["mode"] == "local-extractive"

    # 4. Knowledge graph connects the two notes via shared 'postgres' tag & similarity
    g = client.get("/api/graph")
    assert g.status_code == 200
    graph = g.json()
    assert len(graph["nodes"]) == 2
    assert len(graph["edges"]) == 1

    # 5. Analytics
    a = client.get("/api/analytics")
    assert a.status_code == 200
    analytics = a.json()
    assert analytics["totals"]["documents"] == 2
    assert analytics["totals"]["chats"] == 1
    assert analytics["totals"]["streak_days"] >= 1


def test_file_upload_and_delete():
    resp = client.post(
        "/api/documents/upload",
        files={"file": ("notes.md", b"# SecondBrain\nSemantic search and knowledge graphs help learning.", "text/markdown")},
    )
    assert resp.status_code == 200
    doc = resp.json()
    assert doc["status"] == "ready"

    del_resp = client.delete(f"/api/documents/{doc['id']}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True
