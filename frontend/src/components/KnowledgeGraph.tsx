"use client";

import { useMemo, useState } from "react";
import { GraphData, GraphNode } from "@/lib/api";

interface Props {
  data: GraphData;
  onSelectNode?: (id: string) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  "AI & ML": "#818cf8",
  Engineering: "#34d399",
  Research: "#fbbf24",
  Productivity: "#f472b6",
  Business: "#38bdf8",
  "Web Clip": "#fb923c",
  General: "#94a3b8",
};

export default function KnowledgeGraph({ data, onSelectNode }: Props) {
  const [selected, setSelected] = useState<GraphNode | null>(null);

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const n = data.nodes.length;
    if (n === 0) return map;

    const cx = 420;
    const cy = 240;
    const rx = Math.min(310, 110 + n * 18);
    const ry = Math.min(185, 80 + n * 12);

    data.nodes.forEach((node, idx) => {
      if (n === 1) {
        map.set(node.id, { x: cx, y: cy });
        return;
      }
      const angle = (2 * Math.PI * idx) / n - Math.PI / 2;
      const jitter = (idx % 2 === 0 ? 1 : 0.78);
      map.set(node.id, {
        x: cx + rx * jitter * Math.cos(angle),
        y: cy + ry * jitter * Math.sin(angle),
      });
    });
    return map;
  }, [data.nodes]);

  if (data.nodes.length === 0) {
    return (
      <div className="flex h-[480px] items-center justify-center rounded-xl border border-border bg-panel text-slate-400">
        Add at least two notes or documents to see your Knowledge Graph connections.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-xl border border-border bg-panel">
        <svg viewBox="0 0 840 480" className="h-[480px] w-full">
          <defs>
            <radialGradient id="bg-glow" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#0b0e14" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="840" height="480" fill="url(#bg-glow)" />

          {data.edges.map((edge, idx) => {
            const p1 = positions.get(edge.source);
            const p2 = positions.get(edge.target);
            if (!p1 || !p2) return null;
            const isHighlighted = selected && (selected.id === edge.source || selected.id === edge.target);
            return (
              <g key={`${edge.source}-${edge.target}-${idx}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isHighlighted ? "#818cf8" : "#334155"}
                  strokeWidth={isHighlighted ? 2.5 : Math.max(1, edge.weight * 2.5)}
                  strokeOpacity={isHighlighted ? 0.95 : 0.6}
                >
                  <title>{edge.reason}</title>
                </line>
              </g>
            );
          })}

          {data.nodes.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            const color = CATEGORY_COLORS[node.category] || CATEGORY_COLORS.General;
            const isSelected = selected?.id === node.id;
            const radius = Math.min(24, Math.max(12, 10 + Math.sqrt(node.word_count) * 0.4));
            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                className="cursor-pointer"
                onClick={() => {
                  setSelected(node);
                  onSelectNode?.(node.id);
                }}
              >
                <circle
                  r={radius + (isSelected ? 5 : 0)}
                  fill={color}
                  fillOpacity={0.2}
                  stroke={color}
                  strokeWidth={isSelected ? 3 : 1.5}
                />
                <circle r={radius * 0.55} fill={color} />
                <text
                  y={radius + 16}
                  textAnchor="middle"
                  className="fill-slate-200 text-[11px] font-medium"
                >
                  {node.label.length > 24 ? `${node.label.slice(0, 22)}...` : node.label}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="flex flex-wrap items-center gap-4 border-t border-border bg-elevated/60 px-4 py-2.5 text-xs text-slate-400">
          <span>{data.nodes.length} nodes</span>
          <span>{data.edges.length} semantic/tag connections</span>
          {selected && (
            <span className="ml-auto text-indigo-300">
              Selected: <strong>{selected.label}</strong> ({selected.category}) — {selected.tags.join(", ")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
