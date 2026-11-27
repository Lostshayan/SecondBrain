export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface DocumentItem {
  id: string;
  title: string;
  source_type: string;
  source_url?: string | null;
  summary: string;
  tags: string[];
  category: string;
  status: string;
  error_message?: string | null;
  word_count: number;
  created_at: string;
  updated_at: string;
  raw_text?: string | null;
}

export interface SearchResult {
  chunk_id: string;
  document_id: string;
  document_title: string;
  source_type: string;
  category: string;
  tags: string[];
  content: string;
  score: number;
}

export interface Citation {
  index: number;
  document_id: string;
  document_title: string;
  chunk_id: string;
  snippet: string;
  score: number;
}

export interface ChatResponse {
  answer: string;
  citations: Citation[];
  mode: string;
  session_id: string;
}

export interface GraphNode {
  id: string;
  label: string;
  category: string;
  source_type: string;
  tags: string[];
  word_count: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  weight: number;
  reason: string;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface AnalyticsData {
  totals: {
    documents: number;
    ready_documents: number;
    chunks: number;
    words: number;
    chats: number;
    streak_days: number;
  };
  categories: { name: string; count: number }[];
  top_tags: { tag: string; count: number }[];
  timeline: { date: string; documents: number; words: number; interactions: number }[];
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  listDocuments: () => apiFetch<DocumentItem[]>("/api/documents"),
  getDocument: (id: string) => apiFetch<DocumentItem>(`/api/documents/${id}`),
  createNote: (payload: { title: string; content: string; tags: string[]; category?: string }) =>
    apiFetch<DocumentItem>("/api/documents/note", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  clipUrl: (payload: { title: string; url: string; content?: string; tags?: string[] }) =>
    apiFetch<DocumentItem>("/api/documents/clip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  uploadFile: async (file: File, title?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (title) form.append("title", title);
    return apiFetch<DocumentItem>("/api/documents/upload", { method: "POST", body: form });
  },
  deleteDocument: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/documents/${id}`, { method: "DELETE" }),
  search: (q: string) => apiFetch<SearchResult[]>(`/api/search?q=${encodeURIComponent(q)}&limit=12`),
  chat: (query: string, documentIds?: string[]) =>
    apiFetch<ChatResponse>("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, document_ids: documentIds?.length ? documentIds : null, top_k: 5 }),
    }),
  getGraph: () => apiFetch<GraphData>("/api/graph"),
  getAnalytics: () => apiFetch<AnalyticsData>("/api/analytics"),
};
