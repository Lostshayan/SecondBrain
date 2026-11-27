"use client";

import { useState } from "react";
import { api, Citation, DocumentItem } from "@/lib/api";
import { Bot, Send, User } from "lucide-react";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  mode?: string;
}

interface Props {
  documents: DocumentItem[];
}

export default function ChatPanel({ documents }: Props) {
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [query, setQuery] = useState("");
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setQuery("");
    setLoading(true);
    try {
      const res = await api.chat(trimmed, selectedDocIds);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.answer, citations: res.citations, mode: res.mode },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Error: ${err instanceof Error ? err.message : "Failed to query RAG"}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid h-[600px] gap-4 lg:grid-cols-4">
      <div className="overflow-y-auto rounded-xl border border-border bg-panel p-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Scope ({selectedDocIds.length === 0 ? "All Docs" : `${selectedDocIds.length} selected`})
        </h3>
        <div className="space-y-1.5">
          {documents.map((doc) => {
            const active = selectedDocIds.includes(doc.id);
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => toggleDoc(doc.id)}
                className={`w-full rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                  active
                    ? "border-indigo-500 bg-indigo-500/15 text-indigo-200"
                    : "border-transparent bg-elevated/60 text-slate-300 hover:border-border"
                }`}
              >
                <div className="truncate font-medium">{doc.title}</div>
                <div className="text-[10px] text-slate-500">{doc.category}</div>
              </button>
            );
          })}
          {documents.length === 0 && <p className="text-xs text-slate-500">Upload a document or note first.</p>}
        </div>
      </div>

      <div className="flex flex-col rounded-xl border border-border bg-panel lg:col-span-3">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
              <Bot className="mb-3 h-10 w-10 text-indigo-400" />
              <p className="text-sm font-medium text-slate-200">Chat with your SecondBrain</p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Ask questions across your PDFs, notes, images, and web clips. Answers are grounded in pgvector semantic retrieval with zero API token cost.
              </p>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={idx} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : ""}`}>
              {msg.role === "assistant" && (
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "border border-border bg-elevated text-slate-200"
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-border pt-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Sources</span>
                      {msg.mode && <span className="rounded bg-panel px-1.5 py-0.5">{msg.mode}</span>}
                    </div>
                    {msg.citations.map((cit) => (
                      <div key={cit.chunk_id} className="rounded-md bg-panel/80 p-2 text-xs text-slate-300">
                        <span className="font-semibold text-indigo-300">[{cit.index}] {cit.document_title}</span>
                        <span className="ml-2 text-[10px] text-slate-500">score {cit.score.toFixed(2)}</span>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">{cit.snippet}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {msg.role === "user" && (
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-700 text-slate-200">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
          {loading && <div className="text-xs text-slate-400">Retrieving relevant chunks...</div>}
        </div>

        <form onSubmit={handleSend} className="flex gap-2 border-t border-border p-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask anything about your notes and documents..."
            className="flex-1 rounded-lg border border-border bg-canvas px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
