"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2, Plus, Loader2, Search } from "lucide-react";

export type BomRow = {
  id: string;
  partName: string;
  partCode?: string | null;
  segmentName?: string | null;
  declaredHead?: string | null;
  sfgCode?: string | null;
  recipeDimension?: string | null;
  isNew?: boolean;
};

const SEGMENT_OPTIONS = [
  "Cabinet Pre Assembly-Cabinet",
  "Cabinet Pre Assembly-Reinforce",
  "Cabinet Pre Assembly-Side Panel",
  "Cabinet Pre Assembly",
  "Cabinet Pre Assembly-Back Panel",
  "Cabinet Foaming",
  "Body Stand",
  "Cabinet Post Assembly-Compressor Housing",
  "Cabinet Post Assembly-Hinge",
  "Cabinet Post Assembly-Lock",
  "Cabinet Post Assembly-PC",
  "Cabinet Post Assembly-FC",
  "Upper Door Assembly",
  "Lower Door Assembly",
  "Upper Decorative Part",
  "Lower Decorative Part",
  "Sticker",
  "Packaging",
  "Cooling BOM",
  "Electrical BOM",
];

// ── Sortable Row ────────────────────────────────────────────────────────────
function SortableRow({
  row,
  index,
  isNew,
  onRemove,
  onSegmentChange,
}: {
  row: BomRow;
  index: number;
  isNew: boolean;
  onRemove: (id: string) => void;
  onSegmentChange: (id: string, seg: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: row.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0.85 : 1,
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`group border-b border-gray-800 transition-colors ${
        isDragging
          ? "bg-blue-900/30 shadow-xl shadow-blue-900/30"
          : isNew
          ? "bg-emerald-900/10 hover:bg-emerald-900/20"
          : "hover:bg-gray-800/40"
      }`}
    >
      {/* Drag Handle */}
      <td className="w-8 pl-3 py-2.5">
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-gray-600 hover:text-gray-400 transition-colors touch-none"
          title="Drag to reorder"
        >
          <GripVertical className="w-4 h-4" />
        </button>
      </td>

      {/* # */}
      <td className="w-10 py-2.5 text-center text-gray-600 font-mono text-xs select-none">
        {index + 1}
      </td>

      {/* Part Name */}
      <td className="py-2.5 px-3 min-w-[180px]">
        <span
          className={`font-medium text-sm ${
            isNew ? "text-emerald-300" : "text-gray-200"
          }`}
        >
          {row.partName}
          {isNew && (
            <span className="ml-2 text-[9px] bg-emerald-600/30 text-emerald-400 px-1.5 py-0.5 rounded uppercase font-bold">
              New
            </span>
          )}
        </span>
      </td>

      {/* Part Code */}
      <td className="py-2.5 px-3 w-28">
        {row.partCode ? (
          <span className="font-mono text-[10px] bg-blue-600/10 text-blue-400 px-2 py-0.5 rounded border border-blue-600/20">
            {row.partCode}
          </span>
        ) : (
          <span className="text-gray-700 text-xs">—</span>
        )}
      </td>

      {/* Segment (editable dropdown) */}
      <td className="py-1.5 px-3 min-w-[200px]">
        <select
          className="w-full bg-gray-800/60 border border-gray-700/60 rounded-lg px-2 py-1.5 text-xs text-gray-300 outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors"
          value={row.segmentName || ""}
          onChange={(e) => onSegmentChange(row.id, e.target.value)}
        >
          <option value="">— No Segment —</option>
          {Array.from(new Set([...SEGMENT_OPTIONS, row.segmentName].filter(Boolean))).map(
            (opt) => (
              <option key={opt as string} value={opt as string}>
                {opt as string}
              </option>
            )
          )}
        </select>
      </td>

      {/* Declared Head */}
      <td className="py-2.5 px-3 w-32">
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-600/10 text-purple-400 font-bold uppercase border border-purple-600/20">
          {row.declaredHead || "—"}
        </span>
      </td>

      {/* SFG Code */}
      <td className="py-2.5 px-3 w-28">
        <span className="font-mono text-[10px] text-gray-500">
          {row.sfgCode || "—"}
        </span>
      </td>

      {/* Remove */}
      <td className="py-2.5 pr-3 w-10 text-right">
        <button
          onClick={() => onRemove(row.id)}
          className="p-1.5 rounded-lg text-gray-700 hover:text-red-400 hover:bg-red-900/20 transition-all opacity-0 group-hover:opacity-100"
          title="Remove row"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
}

// ── Inline Add Row ──────────────────────────────────────────────────────────
function AddRow({ onAdd }: { onAdd: (part: BomRow) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BomRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLTableCellElement>(null);

  useEffect(() => {
    if (query.length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/parts/search?q=${encodeURIComponent(query)}`
        );
        const data = await res.json();
        setResults(Array.isArray(data) ? data.slice(0, 12) : []);
        setOpen(true);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [query]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const pick = (part: BomRow) => {
    onAdd(part);
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  return (
    <tr className="border-t-2 border-dashed border-gray-700/60 bg-gray-900/60">
      {/* drag placeholder */}
      <td className="w-8 pl-3 py-3">
        <Plus className="w-4 h-4 text-gray-600" />
      </td>
      <td className="w-10 py-3 text-center text-gray-700 text-xs">—</td>

      {/* Inline search */}
      <td ref={wrapRef} className="py-2 px-3 relative" colSpan={5}>
        <div className="flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-gray-600 shrink-0" />
          <input
            type="text"
            placeholder="Type part name to add a new row..."
            className="flex-1 bg-transparent text-sm text-gray-300 placeholder:text-gray-600 outline-none border-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {loading && <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin shrink-0" />}
        </div>

        {/* Dropdown */}
        {open && results.length > 0 && (
          <div className="absolute left-0 top-full mt-1 z-50 w-full min-w-[400px] bg-gray-900 border border-gray-700 rounded-xl shadow-2xl shadow-black/40 overflow-hidden">
            <div className="px-3 py-1.5 border-b border-gray-800 text-[10px] text-gray-500 uppercase font-bold tracking-widest">
              Select part to insert
            </div>
            <div className="max-h-52 overflow-y-auto">
              {results.map((r) => (
                <button
                  key={r.id}
                  onMouseDown={() => pick(r)}
                  className="w-full text-left px-4 py-2.5 hover:bg-blue-600/15 transition-colors flex items-center justify-between gap-4 group"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-200 group-hover:text-blue-300 transition-colors">
                      {r.partName}
                    </p>
                    <p className="text-[10px] text-gray-500">
                      {r.sfgCode && <span className="mr-2 font-mono">{r.sfgCode}</span>}
                      {r.declaredHead}
                      {r.segmentName && ` • ${r.segmentName}`}
                    </p>
                  </div>
                  <Plus className="w-3.5 h-3.5 text-gray-600 group-hover:text-blue-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {open && query.length >= 2 && results.length === 0 && !loading && (
          <div className="absolute left-0 top-full mt-1 z-50 w-full bg-gray-900 border border-gray-700 rounded-xl shadow-2xl px-4 py-3">
            <p className="text-xs text-gray-600 italic">
              No parts found for &quot;{query}&quot;
            </p>
          </div>
        )}
      </td>

      {/* empty remove cell */}
      <td className="w-10 pr-3" />
    </tr>
  );
}

// ── Main ExcelBomGrid ───────────────────────────────────────────────────────
export default function ExcelBomGrid({
  rows,
  onChange,
  originalIds,
}: {
  rows: BomRow[];
  onChange: (rows: BomRow[]) => void;
  originalIds?: Set<string>;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        const oldIndex = rows.findIndex((r) => r.id === active.id);
        const newIndex = rows.findIndex((r) => r.id === over.id);
        onChange(arrayMove(rows, oldIndex, newIndex));
      }
    },
    [rows, onChange]
  );

  const handleRemove = useCallback(
    (id: string) => onChange(rows.filter((r) => r.id !== id)),
    [rows, onChange]
  );

  const handleSegmentChange = useCallback(
    (id: string, seg: string) =>
      onChange(rows.map((r) => (r.id === id ? { ...r, segmentName: seg } : r))),
    [rows, onChange]
  );

  const handleAdd = useCallback(
    (part: BomRow) => {
      if (rows.find((r) => r.id === part.id)) return;
      onChange([...rows, { ...part, isNew: true }]);
    },
    [rows, onChange]
  );

  return (
    <div className="w-full overflow-x-auto rounded-2xl border border-gray-800 bg-gray-900">
      <table className="w-full text-left border-collapse min-w-[720px]">
        <thead>
          <tr className="border-b border-gray-800 bg-gray-800/40 text-gray-500 text-[10px] font-bold uppercase tracking-widest">
            <th className="w-8 pl-3 py-3" />
            <th className="w-10 py-3 text-center">#</th>
            <th className="py-3 px-3">Part Name</th>
            <th className="py-3 px-3 w-28">Part Code</th>
            <th className="py-3 px-3 min-w-[200px]">Segment</th>
            <th className="py-3 px-3 w-32">Declared Head</th>
            <th className="py-3 px-3 w-28">SFG Code</th>
            <th className="py-3 pr-3 w-10" />
          </tr>
        </thead>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
            <tbody>
              {rows.map((row, i) => (
                <SortableRow
                  key={row.id}
                  row={row}
                  index={i}
                  isNew={!!(originalIds && !originalIds.has(row.id))}
                  onRemove={handleRemove}
                  onSegmentChange={handleSegmentChange}
                />
              ))}
            </tbody>
          </SortableContext>
        </DndContext>

        <tfoot>
          <AddRow onAdd={handleAdd} />
          {rows.length === 0 && (
            <tr>
              <td colSpan={8} className="py-10 text-center text-gray-600 text-sm italic">
                No parts added yet. Use the row below to search and add parts.
              </td>
            </tr>
          )}
        </tfoot>
      </table>

      {rows.length > 0 && (
        <div className="px-4 py-2.5 border-t border-gray-800 bg-gray-900/60 flex items-center justify-between">
          <p className="text-[10px] text-gray-600 font-bold uppercase tracking-widest">
            {rows.length} part{rows.length !== 1 ? "s" : ""}
          </p>
          <p className="text-[10px] text-gray-700">
            Drag <GripVertical className="inline w-3 h-3" /> handle to reorder rows
          </p>
        </div>
      )}
    </div>
  );
}
