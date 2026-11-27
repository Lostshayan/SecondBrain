"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AnalyticsData,
  api,
  DocumentItem,
  GraphData,
  SearchResult,
} from "@/lib/api";
import AnalyticsPanel from "@/components/AnalyticsPanel";
import ChatPanel from "@/components/ChatPanel";
import KnowledgeGraph from "@/components/KnowledgeGraph";
import {
  BarChart3,
  Brain,
  FileText,
  Globe,
  MessageSquare,
  Network,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";

type Tab = "library" | "search" | "chat" | "graph" | "analytics";

export default function HomePage() {
  const [tab, setTab] = useState<Tab>("library");
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [graphData, setGraphData] = useState<GraphData>({ nodes: [], edges: [] });
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showAddModal, setShowAddModal] = useState<"note" | "file" | "clip" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Modal form states
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTags, setNoteTags] = useState("");
  const [clipTitle, setClipTitle] = useState("");
  const [clipUrl, setClipUrl] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      const [docs, graph, stats] = await Promise.all([
        api.listDocuments(),
        api.getGraph(),
        api.getAnalytics(),
      ]);
      setDocuments(docs);
      setGraphData(graph);
      setAnalytics(stats);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach SecondBrain API");
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setBusy(true);
    try {
      const hits = await api.search(searchQuery.trim());
      setSearchResults(hits);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const doc = await api.createNote({
        title: noteTitle,
        content: noteContent,
        tags: noteTags.split(",").map((t) => t.trim()).filter(Boolean),
      });
      setNoteTitle("");
      setNoteContent("");
      setNoteTags("");
      setShowAddModal(null);
      setSelectedDoc(doc);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note");
    } finally {
      setBusy(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setBusy(true);
    try {
      const doc = await api.uploadFile(uploadFile);
      setUploadFile(null);
      setShowAddModal(null);
      setSelectedDoc(doc);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const handleClip = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const doc = await api.clipUrl({ title: clipTitle || clipUrl, url: clipUrl });
      setClipTitle("");
      setClipUrl("");
      setShowAddModal(null);
      setSelectedDoc(doc);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Web clip failed");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteDocument(id);
    if (selectedDoc?.id === id) setSelectedDoc(null);
    await refreshAll();
  };

  return (
    <div className="flex min-h-screen bg-canvas text-slate-200">
      {/* Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-panel p-4">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white">SecondBrain</h1>
            <p className="text-[11px] text-slate-400">Local pgvector PKM</p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-1.5">
          <button
            onClick={() => setShowAddModal("note")}
            className="flex flex-col items-center gap-1 rounded-lg border border-border bg-elevated p-2 text-[11px] hover:border-indigo-500"
          >
            <Plus className="h-3.5 w-3.5 text-indigo-400" />
            Note
          </button>
          <button
            onClick={() => setShowAddModal("file")}
            className="flex flex-col items-center gap-1 rounded-lg border border-border bg-elevated p-2 text-[11px] hover:border-indigo-500"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-400" />
            Upload
          </button>
          <button
            onClick={() => setShowAddModal("clip")}
            className="flex flex-col items-center gap-1 rounded-lg border border-border bg-elevated p-2 text-[11px] hover:border-indigo-500"
          >
            <Globe className="h-3.5 w-3.5 text-amber-400" />
            Clip URL
          </button>
        </div>

        <nav className="space-y-1">
          <NavBtn active={tab === "library"} onClick={() => setTab("library")} icon={<FileText className="h-4 w-4" />} label="Library" />
          <NavBtn active={tab === "search"} onClick={() => setTab("search")} icon={<Search className="h-4 w-4" />} label="Semantic Search" />
          <NavBtn active={tab === "chat"} onClick={() => setTab("chat")} icon={<MessageSquare className="h-4 w-4" />} label="AI Chat (RAG)" />
          <NavBtn active={tab === "graph"} onClick={() => setTab("graph")} icon={<Network className="h-4 w-4" />} label="Knowledge Graph" />
          <NavBtn active={tab === "analytics"} onClick={() => setTab("analytics")} icon={<BarChart3 className="h-4 w-4" />} label="Analytics" />
        </nav>

        <div className="mt-auto rounded-xl border border-border bg-elevated/60 p-3 text-xs text-slate-400">
          <div className="font-medium text-slate-200">Zero-Cost Local AI</div>
          <p className="mt-1 text-[11px] leading-relaxed">
            Runs 100% locally with pgvector embeddings, extractive RAG, and Redis workers. No paid API keys required.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6">
        {error && (
          <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        {tab === "library" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-3 lg:col-span-1">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Saved Knowledge ({documents.length})
              </h2>
              {documents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-slate-500">
                  No documents yet. Create a note, upload a PDF/image, or clip a webpage.
                </div>
              ) : (
                documents.map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDoc(doc)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition ${
                      selectedDoc?.id === doc.id
                        ? "border-indigo-500 bg-indigo-500/10"
                        : "border-border bg-panel hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-1 text-sm font-medium text-white">{doc.title}</h3>
                      <span className="shrink-0 rounded bg-elevated px-1.5 py-0.5 text-[10px] uppercase text-slate-400">
                        {doc.source_type}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">{doc.summary || "Processing..."}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-300">
                        {doc.category}
                      </span>
                      {doc.tags.slice(0, 3).map((t) => (
                        <span key={t} className="text-[10px] text-slate-500">#{t}</span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-border bg-panel p-6 lg:col-span-2">
              {selectedDoc ? (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                    <div>
                      <h2 className="text-xl font-bold text-white">{selectedDoc.title}</h2>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span>{selectedDoc.category}</span>
                        <span>•</span>
                        <span>{selectedDoc.word_count} words</span>
                        <span>•</span>
                        <span className="uppercase">{selectedDoc.status}</span>
                        {selectedDoc.source_url && (
                          <a href={selectedDoc.source_url} target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline">
                            Source Link
                          </a>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(selectedDoc.id)}
                      className="rounded-lg border border-border p-2 text-slate-400 hover:border-red-500/50 hover:text-red-400"
                      title="Delete document"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 p-4">
                    <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                      AI Summary
                    </div>
                    <p className="text-sm leading-relaxed text-slate-200">{selectedDoc.summary}</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {selectedDoc.tags.map((t) => (
                      <span key={t} className="rounded-full border border-border bg-elevated px-2.5 py-0.5 text-xs text-slate-300">
                        #{t}
                      </span>
                    ))}
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Extracted Content
                    </div>
                    <div className="max-h-[340px] overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-canvas p-4 text-sm leading-relaxed text-slate-300">
                      {selectedDoc.raw_text || "No text extracted."}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-[360px] items-center justify-center text-sm text-slate-500">
                  Select a document or note from the left to view its AI summary, auto-tags, and full text.
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "search" && (
          <div className="space-y-6">
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Semantic search across all PDFs, notes, and web clips..."
                className="flex-1 rounded-xl border border-border bg-panel px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-medium text-white hover:bg-indigo-500"
              >
                {busy ? "Searching..." : "Search"}
              </button>
            </form>

            <div className="space-y-3">
              {searchResults.map((hit) => (
                <div key={hit.chunk_id} className="rounded-xl border border-border bg-panel p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-indigo-300">{hit.document_title}</h3>
                    <span className="rounded bg-elevated px-2 py-0.5 text-xs text-slate-400">
                      similarity {(hit.score * 100).toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{hit.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "chat" && <ChatPanel documents={documents} />}
        {tab === "graph" && (
          <KnowledgeGraph
            data={graphData}
            onSelectNode={(id) => {
              const found = documents.find((d) => d.id === id);
              if (found) setSelectedDoc(found);
            }}
          />
        )}
        {tab === "analytics" && <AnalyticsPanel data={analytics} />}
      </main>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-panel p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">
                {showAddModal === "note" && "New Knowledge Note"}
                {showAddModal === "file" && "Upload PDF, DOCX, Image, or Text"}
                {showAddModal === "clip" && "Clip Web Page"}
              </h3>
              <button onClick={() => setShowAddModal(null)} className="text-xs text-slate-400 hover:text-white">
                Close
              </button>
            </div>

            {showAddModal === "note" && (
              <form onSubmit={handleCreateNote} className="space-y-3">
                <input
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-white"
                />
                <textarea
                  required
                  rows={6}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write your note, research findings, or markdown..."
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-white"
                />
                <input
                  value={noteTags}
                  onChange={(e) => setNoteTags(e.target.value)}
                  placeholder="Optional tags (comma-separated)"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-white"
                />
                <button disabled={busy} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500">
                  {busy ? "Processing..." : "Save & Index Note"}
                </button>
              </form>
            )}

            {showAddModal === "file" && (
              <form onSubmit={handleUpload} className="space-y-4">
                <input
                  required
                  type="file"
                  accept=".pdf,.txt,.md,.docx,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full rounded-lg border border-dashed border-border bg-canvas p-4 text-sm text-slate-300"
                />
                <button disabled={busy || !uploadFile} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500">
                  {busy ? "Uploading..." : "Upload & Run Pipeline"}
                </button>
              </form>
            )}

            {showAddModal === "clip" && (
              <form onSubmit={handleClip} className="space-y-3">
                <input
                  required
                  type="url"
                  value={clipUrl}
                  onChange={(e) => setClipUrl(e.target.value)}
                  placeholder="https://example.com/article"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-white"
                />
                <input
                  value={clipTitle}
                  onChange={(e) => setClipTitle(e.target.value)}
                  placeholder="Optional custom title"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-white"
                />
                <button disabled={busy} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500">
                  {busy ? "Clipping..." : "Fetch & Index Webpage"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NavBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
        active ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-elevated hover:text-slate-200"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
