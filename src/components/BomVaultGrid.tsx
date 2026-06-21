"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  DndContext,
  closestCenter,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  useDroppable,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical,
  Trash2,
  Search,
  Loader2,
  ChevronDown,
  ChevronRight,
  Package,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────────

export type VaultRow = {
  /** unique row id — for multi-RM rows this is `partId::rmIndex` */
  id: string;
  /** the original Part id (used for de-dup check) */
  partId: string;
  partName: string;
  partCode?: string | null;
  segmentName?: string | null;
  declaredHead?: string | null;
  sfgCode?: string | null;
  sfgName?: string | null;
  itemCode?: string | null;
  rmName?: string | null;
  materialRecipe?: string | null;
  qty?: number | null;
  consumption?: number | null;
  totalCon?: number | null;
  allowancePct?: number | null;
  orcleCons?: number | null;
  uom?: string | null;
  isNew?: boolean;
};

type RawMaterialData = {
  id: string;
  itemCode?: string | null;
  rawMaterialName?: string | null;
  recipe?: number | null;
  qty?: number | null;
  consumption?: number | null;
  allowancePercent?: number | null;
  uom?: string | null;
};

type SidePanelPart = {
  id: string;
  partName: string;
  partCode?: string | null;
  declaredHead?: string | null;
  segmentName?: string | null;
  sfgCode?: string | null;
  sfgName?: string | null;
  rawMaterials?: RawMaterialData[];
};

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Expand one Part into one or more VaultRows (one per raw material, or one blank row if no RMs) */
function partToRows(part: SidePanelPart): VaultRow[] {
  const base = {
    partId: part.id,
    partName: part.partName,
    partCode: part.partCode,
    segmentName: part.segmentName,
    declaredHead: part.declaredHead,
    sfgCode: part.sfgCode,
    sfgName: part.sfgName,
    isNew: true,
  };

  if (!part.rawMaterials || part.rawMaterials.length === 0) {
    return [{ id: part.id, ...base }];
  }

  return part.rawMaterials.map((rm, i) => ({
    id: `${part.id}::${i}`,
    ...base,
    itemCode: rm.itemCode,
    rmName: rm.rawMaterialName,
    materialRecipe: rm.recipe != null ? String(rm.recipe) : null,
    qty: rm.qty,
    consumption: rm.consumption,
    allowancePct: rm.allowancePercent,
    uom: rm.uom,
  }));
}

// ── Column definitions ───────────────────────────────────────────────────────

const COLUMNS: { key: keyof VaultRow; label: string; width: string; editable?: boolean }[] = [
  { key: "segmentName",    label: "Segment Name",    width: "w-44",  editable: true },
  { key: "declaredHead",   label: "Declared Head",   width: "w-32" },
  { key: "partName",       label: "Part Name",       width: "w-52" },
  { key: "sfgCode",        label: "SFG Code",        width: "w-28" },
  { key: "itemCode",       label: "Item Code",       width: "w-28",  editable: true },
  { key: "rmName",         label: "RM Name",         width: "w-44",  editable: true },
  { key: "materialRecipe", label: "Material Recipe", width: "w-36",  editable: true },
  { key: "qty",            label: "Qty",             width: "w-20",  editable: true },
  { key: "consumption",    label: "Consumption",     width: "w-28",  editable: true },
  { key: "totalCon",       label: "Total Con",       width: "w-24" },
  { key: "allowancePct",   label: "Allowance %",     width: "w-24",  editable: true },
  { key: "orcleCons",      label: "Oracle Cons",     width: "w-28" },
  { key: "uom",            label: "UOM",             width: "w-20",  editable: true },
];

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

// ── Cell editor ──────────────────────────────────────────────────────────────

function EditableCell({
  value,
  col,
  rowId,
  onChange,
}: {
  value: any;
  col: typeof COLUMNS[number];
  rowId: string;
  onChange: (id: string, key: keyof VaultRow, val: any) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value ?? ""));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
  }, [editing]);

  if (!col.editable) {
    return (
      <span className="text-gray-300 text-xs truncate block px-2">
        {value ?? "—"}
      </span>
    );
  }

  if (col.key === "segmentName") {
    return (
      <select
        className="w-full bg-transparent text-xs text-gray-300 outline-none focus:ring-1 focus:ring-blue-500 rounded px-1 py-0.5 border border-transparent focus:border-blue-500 transition-colors"
        value={value ?? ""}
        onChange={(e) => onChange(rowId, col.key, e.target.value || null)}
      >
        <option value="">— None —</option>
        {SEGMENT_OPTIONS.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
    );
  }

  const isNum = col.key === "qty" || col.key === "consumption" || col.key === "allowancePct";

  return editing ? (
    <input
      ref={inputRef}
      type={isNum ? "number" : "text"}
      step={isNum ? "0.01" : undefined}
      className="w-full bg-gray-800 text-xs text-white outline-none ring-1 ring-blue-500 rounded px-1.5 py-0.5"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setEditing(false);
        const val = isNum ? (draft === "" ? null : Number(draft)) : (draft || null);
        onChange(rowId, col.key, val);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === "Tab") {
          setEditing(false);
          const val = isNum ? (draft === "" ? null : Number(draft)) : (draft || null);
          onChange(rowId, col.key, val);
        }
        if (e.key === "Escape") {
          setEditing(false);
          setDraft(String(value ?? ""));
        }
      }}
    />
  ) : (
    <button
      onDoubleClick={() => { setDraft(String(value ?? "")); setEditing(true); }}
      className="w-full text-left text-xs text-gray-400 hover:text-gray-200 px-2 py-0.5 rounded hover:bg-gray-700/40 transition-colors truncate"
      title="Double-click to edit"
    >
      {value !== null && value !== undefined && value !== ""
        ? String(value)
        : <span className="text-gray-700">—</span>}
    </button>
  );
}

// ── Sortable Grid Row ────────────────────────────────────────────────────────

// ── Sortable Part Group ──────────────────────────────────────────────────────

function SortablePartGroup({
  partId,
  partRows,
  visibleRowIndices,
  isCollapsed,
  onToggleCollapse,
  onRemovePart,
  onCellChange,
  model,
  doorProfile,
  version,
  topPanel,
  rows,
}: {
  partId: string;
  partRows: VaultRow[];
  visibleRowIndices: Map<string, number>;
  isCollapsed: boolean;
  onToggleCollapse: (partId: string) => void;
  onRemovePart: (partId: string) => void;
  onCellChange: (id: string, key: keyof VaultRow, val: any) => void;
  model: string;
  doorProfile: string;
  version: string;
  topPanel: string;
  rows: VaultRow[];
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: partId });

  const style = {
    transform: transform ? CSS.Transform.toString(transform) : undefined,
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 50 : undefined,
  };

  const displayRows = isCollapsed ? [partRows[0]] : partRows;

  return (
    <tbody
      ref={setNodeRef}
      style={style}
      className={`transition-all ${isDragging ? "bg-blue-950/20 shadow-2xl relative z-30" : ""}`}
    >
      {displayRows.map((row, idx) => {
        if (!row) return null;
        const isPrimary = idx === 0;
        const visibleIdx = visibleRowIndices.get(row.id) ?? 0;

        return (
          <tr
            key={row.id}
            className={`group border-b border-gray-800/60 transition-colors ${
              row.isNew
                ? "bg-emerald-950/10 hover:bg-emerald-950/20"
                : "hover:bg-gray-800/20"
            }`}
          >
            {/* Drag handle (primary row only) */}
            <td className="sticky left-0 z-10 bg-gray-900 group-hover:bg-gray-800/60 border-r border-gray-800/60 w-8 pl-2 py-2">
              {isPrimary ? (
                <button
                  {...attributes}
                  {...listeners}
                  className="cursor-grab active:cursor-grabbing text-gray-500 hover:text-gray-300 transition-colors touch-none"
                  title="Drag part to reorder"
                >
                  <GripVertical className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </td>

            {/* Row # */}
            <td className="sticky left-8 z-10 bg-gray-900 group-hover:bg-gray-800/60 border-r border-gray-800/60 w-10 text-center py-2 font-mono text-[10px] text-gray-500 select-none">
              {visibleIdx + 1}
            </td>

            {/* Dynamic columns */}
            {COLUMNS.map((col) => {
              let value = row[col.key as keyof VaultRow];

              // Custom layout for Part Name to include expand/collapse toggle
              if (col.key === "partName" && isPrimary && partRows.length > 1) {
                return (
                  <td key={col.key} className={`py-1.5 px-1 border-r border-gray-800/40 ${col.width}`}>
                    <div className="flex items-center gap-1.5 pl-1">
                      <button
                        onClick={() => onToggleCollapse(partId)}
                        className="p-0.5 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300 transition-colors shrink-0"
                        title={isCollapsed ? "Expand part" : "Collapse part"}
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <span className="text-xs font-semibold text-gray-300 truncate max-w-[140px]" title={String(value ?? "")}>
                        {value}
                      </span>
                      <span className="text-[8px] bg-gray-800 text-gray-400 px-1 rounded shrink-0 font-mono">
                        {partRows.length} RMs
                      </span>
                    </div>
                  </td>
                );
              }

              // Compute totalCon and orcleCons dynamically
              if (col.key === "totalCon") {
                const qty = Number(row.qty) || 0;
                const cons = Number(row.consumption) || 0;
                const total = qty * cons;
                value = total > 0 ? total : null;
              } else if (col.key === "orcleCons") {
                const recipeSum = partRows.reduce(
                  (s, r) => s + (Number(r.materialRecipe) || 0), 0
                );
                const scale = recipeSum > 1.1 ? 100 : 1;

                const qty = Number(row.qty) || 0;
                const cons = Number(row.consumption) || 0;
                const total = qty * cons;
                const recipe = Number(row.materialRecipe) || 0;
                const rmBom = total * recipe / scale;
                const allowance = Number(row.allowancePct) || 0;
                const oracle = rmBom * (allowance / 100);
                value = oracle > 0 ? oracle : null;
              }

              return (
                <td key={col.key} className={`py-1.5 px-1 border-r border-gray-800/40 ${col.width}`}>
                  <EditableCell
                    value={
                      typeof value === "number"
                        ? col.key === "orcleCons"
                          ? value.toFixed(6)
                          : value.toFixed(4)
                        : value
                    }
                    col={col}
                    rowId={row.id}
                    onChange={onCellChange}
                  />
                </td>
              );
            })}

            {/* Pinned metadata */}
            <td className="py-2 px-2 w-28 text-xs text-gray-600 border-r border-gray-800/40">{model || "—"}</td>
            <td className="py-2 px-2 w-24 text-xs text-gray-600 border-r border-gray-800/40">{doorProfile || "—"}</td>
            <td className="py-2 px-2 w-20 text-xs text-gray-600 border-r border-gray-800/40">{version || "—"}</td>
            <td className="py-2 px-2 w-24 text-xs text-gray-600 border-r border-gray-800/40">{topPanel || "—"}</td>

            {/* Remove part (clicking removes the whole part) */}
            <td className="py-2 pr-2 w-8 text-right">
              <button
                onClick={() => onRemovePart(partId)}
                className="p-1 rounded text-gray-500 hover:text-red-400 hover:bg-red-900/20 transition-all opacity-60 group-hover:opacity-100"
                title="Remove entire part (all raw material rows)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </td>
          </tr>
        );
      })}
    </tbody>
  );
}

// ── Drop Zone (Dummy wrapper for table droppable state) ──────────────────────

function TableDropZone({ children }: { children: React.ReactNode }) {
  // Let table be the drop zone, handled at table level instead of nesting tbody
  return <>{children}</>;
}

// ── Draggable Part Card (side panel) ─────────────────────────────────────────

function DraggablePart({ part }: { part: SidePanelPart }) {
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({
    id: `panel-${part.id}`,
    data: { type: "panel-part", part },
  });

  const rmCount = part.rawMaterials?.length ?? 0;

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={`group flex items-start gap-2 p-2.5 rounded-lg border transition-all cursor-grab active:cursor-grabbing select-none ${
        isDragging
          ? "opacity-40 border-blue-500 bg-blue-900/20"
          : "border-gray-800 hover:border-blue-500/40 hover:bg-gray-800/50"
      }`}
    >
      <GripVertical className="w-3.5 h-3.5 text-gray-600 mt-0.5 shrink-0 group-hover:text-gray-400" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-gray-300 group-hover:text-white transition-colors leading-tight truncate">
          {part.partName}
        </p>
        <div className="flex flex-wrap gap-1 mt-0.5">
          {part.partCode && (
            <span className="text-[9px] font-mono bg-blue-900/30 text-blue-400 px-1 rounded">
              {part.partCode}
            </span>
          )}
          {part.declaredHead && (
            <span className="text-[9px] bg-purple-900/30 text-purple-400 px-1 rounded">
              {part.declaredHead}
            </span>
          )}
          {rmCount > 0 && (
            <span className="text-[9px] bg-gray-800 text-gray-500 px-1 rounded">
              {rmCount} RM{rmCount > 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Side Panel ───────────────────────────────────────────────────────────────

function SidePanel({
  addedPartIds,
  onAdd,
}: {
  addedPartIds: Set<string>;
  onAdd: (part: SidePanelPart) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SidePanelPart[]>([]);
  const [loading, setLoading] = useState(false);
  const [grouped, setGrouped] = useState<Record<string, SidePanelPart[]>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // Load all parts (grouped by segment) with raw materials
  useEffect(() => {
    fetch("/api/parts")
      .then((r) => r.json())
      .then((data: any) => {
        const g: Record<string, SidePanelPart[]> = {};
        (Array.isArray(data) ? data : []).forEach((p: any) => {
          const seg = p.segmentName || "Uncategorized";
          if (!g[seg]) g[seg] = [];
          g[seg].push({
            id: p.id,
            partName: p.partName,
            partCode: p.partCode,
            declaredHead: p.declaredHead,
            segmentName: p.segmentName,
            sfgCode: p.sfgCode,
            sfgName: p.sfg?.recipeName ?? null,
            rawMaterials: p.rawMaterials ?? [],
          });
        });
        setGrouped(g);
      })
      .catch(() => {});
  }, []);

  // Search with debounce
  useEffect(() => {
    if (query.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/parts/search?q=${encodeURIComponent(query)}`);
        const d = await res.json();
        setResults(
          (Array.isArray(d) ? d : []).slice(0, 30).map((p: any) => ({
            id: p.id,
            partName: p.partName,
            partCode: p.partCode,
            declaredHead: p.declaredHead,
            segmentName: p.segmentName,
            sfgCode: p.sfgCode,
            sfgName: p.sfg?.recipeName ?? null,
            rawMaterials: p.rawMaterials ?? [],
          }))
        );
      } catch { setResults([]); } finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const toggleGroup = (seg: string) => {
    setExpanded((prev) => {
      const n = new Set(prev);
      n.has(seg) ? n.delete(seg) : n.add(seg);
      return n;
    });
  };

  const displayParts = query.length >= 2 ? results : [];
  const showGrouped = query.length < 2;

  const renderPart = (p: SidePanelPart) =>
    addedPartIds.has(p.id) ? (
      <div
        key={p.id}
        className="flex items-center gap-2 px-2 py-2 rounded-lg bg-emerald-900/10 border border-emerald-800/30"
      >
        <Package className="w-3 h-3 text-emerald-500 shrink-0" />
        <p className="text-[10px] text-emerald-500 truncate">{p.partName}</p>
      </div>
    ) : (
      <DraggablePart key={p.id} part={p} />
    );

  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="p-3 border-b border-gray-800">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-600" />
          <input
            type="text"
            placeholder="Search parts..."
            className="w-full bg-gray-800 border border-gray-700 rounded-lg pl-8 pr-7 py-2 text-xs text-gray-300 placeholder:text-gray-600 outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {loading && (
            <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-blue-500 animate-spin" />
          )}
          {query && !loading && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Parts list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {showGrouped ? (
          Object.keys(grouped).length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <Loader2 className="w-5 h-5 text-gray-700 animate-spin" />
              <p className="text-center text-gray-700 text-xs">Loading parts...</p>
            </div>
          ) : (
            Object.entries(grouped).map(([seg, parts]) => (
              <div key={seg}>
                <button
                  onClick={() => toggleGroup(seg)}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 text-[10px] font-bold text-gray-500 hover:text-gray-300 uppercase tracking-wider transition-colors"
                >
                  {expanded.has(seg)
                    ? <ChevronDown className="w-3 h-3 shrink-0" />
                    : <ChevronRight className="w-3 h-3 shrink-0" />}
                  <span className="flex-1 text-left truncate">{seg}</span>
                  <span className="bg-gray-800 text-gray-600 px-1.5 rounded text-[9px] shrink-0">
                    {parts.length}
                  </span>
                </button>
                {expanded.has(seg) && (
                  <div className="pl-2 space-y-0.5 mb-1">
                    {parts.map(renderPart)}
                  </div>
                )}
              </div>
            ))
          )
        ) : (
          displayParts.length === 0 && !loading ? (
            <p className="text-center text-gray-700 text-xs py-8 italic">No parts found</p>
          ) : (
            <div className="space-y-0.5">{displayParts.map(renderPart)}</div>
          )
        )}
      </div>

      <div className="px-3 py-2 border-t border-gray-800">
        <p className="text-[9px] text-gray-700 text-center">
          Drag a part into the sheet — expands one row per raw material
        </p>
      </div>
    </div>
  );
}

// ── Main BomVaultGrid ────────────────────────────────────────────────────────

// Helper to reorder parts as complete blocks of raw material rows
function reorderParts(rows: VaultRow[], activePartId: string, overPartId: string): VaultRow[] {
  const uniqueParts = Array.from(new Set(rows.map((r) => r.partId)));
  const oldIndex = uniqueParts.indexOf(activePartId);
  const newIndex = uniqueParts.indexOf(overPartId);
  if (oldIndex === -1 || newIndex === -1) return rows;

  const movedParts = arrayMove(uniqueParts, oldIndex, newIndex);
  const newRows: VaultRow[] = [];
  movedParts.forEach((partId) => {
    newRows.push(...rows.filter((r) => r.partId === partId));
  });
  return newRows;
}

export default function BomVaultGrid({
  rows,
  onChange,
  originalIds,
  model,
  doorProfile,
  version,
  topPanel,
}: {
  rows: VaultRow[];
  onChange: (rows: VaultRow[]) => void;
  originalIds?: Set<string>;
  model?: string;
  doorProfile?: string;
  version?: string;
  topPanel?: string;
}) {
  const [panelOpen, setPanelOpen] = useState(true);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [activePart, setActivePart] = useState<SidePanelPart | null>(null);
  const [collapsedParts, setCollapsedParts] = useState<Set<string>>(new Set());

  // Set of unique part ids already in the grid (a part may expand to multiple rows)
  const addedPartIds = new Set(rows.map((r) => r.partId));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const uniquePartIds = useMemo(() => Array.from(new Set(rows.map((r) => r.partId))), [rows]);

  // Compute visible rows list based on collapsed parts
  const visibleRows = useMemo(() => {
    const res: VaultRow[] = [];
    uniquePartIds.forEach((partId) => {
      const partRows = rows.filter((r) => r.partId === partId);
      if (collapsedParts.has(partId)) {
        if (partRows[0]) res.push(partRows[0]);
      } else {
        res.push(...partRows);
      }
    });
    return res;
  }, [rows, uniquePartIds, collapsedParts]);

  // Compute visible indices
  const visibleRowIndices = useMemo(() => {
    const indices = new Map<string, number>();
    visibleRows.forEach((r, idx) => {
      indices.set(r.id, idx);
    });
    return indices;
  }, [visibleRows]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
    if (event.active.data.current?.type === "panel-part") {
      setActivePart(event.active.data.current.part);
    }
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveDragId(null);
      setActivePart(null);

      if (!over) return;

      // Panel → table drop
      if (String(active.id).startsWith("panel-")) {
        const part: SidePanelPart = active.data.current?.part;
        if (!part || addedPartIds.has(part.id)) return;

        const newRows = partToRows(part);
        // Find index of the part we dropped over
        const overIdx = rows.findIndex((r) => r.partId === over.id || r.id === over.id);
        if (overIdx !== -1) {
          const updated = [...rows];
          updated.splice(overIdx, 0, ...newRows);
          onChange(updated);
        } else {
          onChange([...rows, ...newRows]);
        }
        return;
      }

      // Table row reorder (reorder whole parts as blocks)
      if (active.id !== over.id && !String(over.id).startsWith("panel-")) {
        onChange(reorderParts(rows, String(active.id), String(over.id)));
      }
    },
    [rows, onChange, addedPartIds]
  );

  const handleRemovePart = useCallback(
    (partId: string) => onChange(rows.filter((r) => r.partId !== partId)),
    [rows, onChange]
  );

  const handleCellChange = useCallback(
    (id: string, key: keyof VaultRow, val: any) =>
      onChange(rows.map((r) => (r.id === id ? { ...r, [key]: val } : r))),
    [rows, onChange]
  );

  const toggleCollapse = useCallback((partId: string) => {
    setCollapsedParts((prev) => {
      const next = new Set(prev);
      if (next.has(partId)) {
        next.delete(partId);
      } else {
        next.add(partId);
      }
      return next;
    });
  }, []);

  const { setNodeRef, isOver } = useDroppable({ id: "vault-table" });

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-0 h-full min-h-[500px] rounded-2xl border border-gray-800 overflow-hidden">

        {/* Side Panel */}
        {panelOpen && (
          <div className="w-64 shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col">
            <div className="px-3 py-2.5 border-b border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-3.5 h-3.5 text-blue-400" />
                <span className="text-xs font-bold text-gray-300">Parts Library</span>
              </div>
              <button
                onClick={() => setPanelOpen(false)}
                className="p-1 rounded text-gray-600 hover:text-gray-300 hover:bg-gray-800 transition-colors"
                title="Collapse panel"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <SortableContext items={[]} strategy={verticalListSortingStrategy}>
              <SidePanel addedPartIds={addedPartIds} onAdd={() => {}} />
            </SortableContext>
          </div>
        )}

        {/* Collapsed panel toggle */}
        {!panelOpen && (
          <button
            onClick={() => setPanelOpen(true)}
            className="w-9 shrink-0 bg-gray-900 border-r border-gray-800 flex items-center justify-center text-gray-600 hover:text-gray-300 hover:bg-gray-800/50 transition-colors"
            title="Open parts panel"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}

        {/* Grid */}
        <div className="flex-1 overflow-auto bg-gray-950">
          {rows.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full py-20 text-center">
              <div className="w-16 h-16 rounded-2xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center mb-4">
                <Package className="w-8 h-8 text-blue-500/50" />
              </div>
              <p className="text-gray-500 text-sm font-semibold mb-1">No parts yet</p>
              <p className="text-gray-700 text-xs">
                Drag parts from the left panel into the sheet
              </p>
            </div>
          )}

          {rows.length > 0 && (
            <table
              ref={setNodeRef}
              className={`text-left border-collapse transition-colors ${isOver ? "bg-blue-900/5" : ""}`}
              style={{ minWidth: "1800px" }}
            >
              <thead className="sticky top-0 z-20">
                <tr className="bg-gray-900 border-b-2 border-gray-800 text-gray-500 text-[9px] font-bold uppercase tracking-widest">
                  <th className="sticky left-0 z-30 bg-gray-900 border-r border-gray-800 w-8 pl-2 py-3" />
                  <th className="sticky left-8 z-30 bg-gray-900 border-r border-gray-800 w-10 py-3 text-center">#</th>
                  {COLUMNS.map((col) => (
                    <th key={col.key} className={`py-3 px-2 border-r border-gray-800 ${col.width} whitespace-nowrap`}>
                      {col.label}
                    </th>
                  ))}
                  <th className="py-3 px-2 w-28 border-r border-gray-800">Model</th>
                  <th className="py-3 px-2 w-24 border-r border-gray-800">Door Profile</th>
                  <th className="py-3 px-2 w-20 border-r border-gray-800">Version</th>
                  <th className="py-3 px-2 w-24 border-r border-gray-800">Top Panel</th>
                  <th className="py-3 pr-2 w-8" />
                </tr>
              </thead>

              <SortableContext
                items={uniquePartIds}
                strategy={verticalListSortingStrategy}
              >
                <TableDropZone>
                  {uniquePartIds.map((partId) => {
                    const partRows = rows.filter((r) => r.partId === partId);
                    return (
                      <SortablePartGroup
                        key={partId}
                        partId={partId}
                        partRows={partRows}
                        visibleRowIndices={visibleRowIndices}
                        isCollapsed={collapsedParts.has(partId)}
                        onToggleCollapse={toggleCollapse}
                        onRemovePart={handleRemovePart}
                        onCellChange={handleCellChange}
                        model={model ?? ""}
                        doorProfile={doorProfile ?? ""}
                        version={version ?? ""}
                        topPanel={topPanel ?? ""}
                        rows={rows}
                      />
                    );
                  })}
                </TableDropZone>
              </SortableContext>

              {isOver && (
                <tbody>
                  <tr>
                    <td
                      colSpan={COLUMNS.length + 7}
                      className="py-6 text-center text-blue-400 text-xs font-bold animate-pulse border-2 border-dashed border-blue-500/20 bg-blue-950/10"
                    >
                      ↓ Drop anywhere in table to add part
                    </td>
                  </tr>
                </tbody>
              )}
            </table>
          )}
        </div>
      </div>

      {/* Drag overlay ghost */}
      <DragOverlay>
        {activePart ? (
          <div className="bg-blue-900/80 border border-blue-500/60 rounded-lg px-3 py-2 shadow-2xl shadow-blue-900/40 backdrop-blur-sm">
            <p className="text-xs font-bold text-blue-200">{activePart.partName}</p>
            {activePart.partCode && (
              <p className="text-[9px] font-mono text-blue-400 mt-0.5">{activePart.partCode}</p>
            )}
            {(activePart.rawMaterials?.length ?? 0) > 0 && (
              <p className="text-[9px] text-blue-500 mt-0.5">
                → {activePart.rawMaterials!.length} row{activePart.rawMaterials!.length > 1 ? "s" : ""} will be added
              </p>
            )}
          </div>
        ) : activeDragId ? (
          <div className="bg-gray-800/80 border border-gray-600 rounded-lg px-3 py-2 shadow-xl backdrop-blur-sm">
            <p className="text-xs text-gray-300">Moving part group…</p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
