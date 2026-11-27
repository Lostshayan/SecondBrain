"use client";

import { AnalyticsData } from "@/lib/api";
import { BookOpen, Flame, Layers, MessageSquare, Sparkles } from "lucide-react";

interface Props {
  data: AnalyticsData | null;
}

export default function AnalyticsPanel({ data }: Props) {
  if (!data) {
    return (
      <div className="rounded-xl border border-border bg-panel p-8 text-center text-slate-400">
        Loading analytics...
      </div>
    );
  }

  const maxInteractions = Math.max(1, ...data.timeline.map((d) => d.interactions + d.documents));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard icon={<BookOpen className="h-4 w-4 text-indigo-400" />} label="Documents" value={data.totals.documents} />
        <StatCard icon={<Layers className="h-4 w-4 text-emerald-400" />} label="Vector Chunks" value={data.totals.chunks} />
        <StatCard icon={<Sparkles className="h-4 w-4 text-amber-400" />} label="Words Indexed" value={data.totals.words.toLocaleString()} />
        <StatCard icon={<MessageSquare className="h-4 w-4 text-sky-400" />} label="AI Queries" value={data.totals.chats} />
        <StatCard icon={<Flame className="h-4 w-4 text-orange-400" />} label="Learning Streak" value={`${data.totals.streak_days}d`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-panel p-5 lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">14-Day Learning & Activity</h3>
          <div className="flex h-44 items-end gap-2">
            {data.timeline.map((day) => {
              const total = day.interactions + day.documents;
              const pct = Math.max(6, Math.round((total / maxInteractions) * 100));
              return (
                <div key={day.date} className="group flex flex-1 flex-col items-center gap-1.5">
                  <div className="relative flex h-36 w-full items-end">
                    <div
                      style={{ height: `${total === 0 ? 4 : pct}%` }}
                      className={`w-full rounded-t-md transition-all ${
                        total > 0 ? "bg-indigo-500/80 group-hover:bg-indigo-400" : "bg-slate-800"
                      }`}
                      title={`${day.date}: ${day.documents} docs, ${day.words} words, ${day.interactions} events`}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500">{day.date.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-panel p-5">
          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-200">Categories</h3>
            {data.categories.length === 0 ? (
              <p className="text-xs text-slate-500">No categories yet.</p>
            ) : (
              <div className="space-y-2">
                {data.categories.map((c) => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{c.name}</span>
                    <span className="rounded bg-elevated px-2 py-0.5 text-slate-400">{c.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-border pt-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-200">Top Auto-Tags</h3>
            <div className="flex flex-wrap gap-1.5">
              {data.top_tags.length === 0 ? (
                <p className="text-xs text-slate-500">No tags yet.</p>
              ) : (
                data.top_tags.map((t) => (
                  <span key={t.tag} className="rounded-full border border-border bg-elevated px-2.5 py-0.5 text-xs text-indigo-300">
                    #{t.tag} ({t.count})
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border bg-panel p-4">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{label}</span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
    </div>
  );
}
