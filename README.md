# SecondBrain — Personal Knowledge Management System

An AI-powered personal knowledge management platform (Notion + RAG Assistant) built with **Next.js**, **FastAPI**, **PostgreSQL + pgvector**, **Redis**, and **Python** — designed to run **100% free and locally with zero paid API tokens**.

## Features

- **Multi-format Ingestion**: Upload PDFs, DOCX, Markdown/Text, Images (with OCR via Tesseract), Rich Notes, and Web Pages.
- **Zero-Cost Local AI Pipeline**:
  - Deterministic 384-dim local vector embeddings stored in `pgvector`
  - Extractive TextRank-style document summarization
  - Automatic tagging & category classification
  - Grounded RAG Q&A with inline numbered source citations (with optional free local [Ollama](https://ollama.com) upgrade via `OLLAMA_BASE_URL`)
- **Semantic Search**: Vector cosine-similarity search across all indexed chunks.
- **Knowledge Graph**: Interactive SVG graph connecting related notes via shared tags and embedding similarity.
- **Daily Learning & Productivity Analytics**: 14-day activity chart, learning streak, word count, and top tags.
- **Chrome Web Clipper Extension** (`extension/`): Manifest V3 extension to clip any webpage directly into SecondBrain.

## Quick Start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API Docs: http://localhost:8000/docs

## Local Development (Without Docker)

### Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
DATABASE_URL=sqlite:///./secondbrain.db uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Chrome Extension Setup

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder.
