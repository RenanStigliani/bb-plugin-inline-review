import { useEffect, useId, useState, type ReactNode } from "react";
import { experimental_Icon as Icon, useRpc } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent, type Modifier } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { rpcContract } from "../contract";
import { actionIcon, type SelectionAction } from "../lib/actions";
import { iconNames } from "../lib/icon-names";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";

const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** One action card that can be dragged by its handle. Matches the sortable rows in BB's own settings. */
function SortableAction({ id, label, disabled, children }: { id: string; label: string; disabled: boolean; children: ReactNode }) {
  const { attributes, isDragging, listeners, setActivatorNodeRef, setNodeRef, transform, transition } = useSortable({ id, disabled });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("flex items-start gap-2 rounded-lg border border-border bg-background p-3", isDragging && "relative z-10 bg-card shadow-lift")}>
      <Button ref={setActivatorNodeRef} type="button" variant="ghost" size="icon" disabled={disabled} aria-label={`Reorder ${label}`}
        className={cn("-ml-2 h-8 w-7 shrink-0 touch-none text-muted-foreground", !disabled && "cursor-grab active:cursor-grabbing")}
        {...attributes} {...listeners}>
        <Icon name="DragDropVertical" aria-hidden="true" />
      </Button>
      <div className="min-w-0 flex-1 space-y-2">{children}</div>
    </li>
  );
}

/** Chooses one of BB's built-in icons, or no icon. */
function IconPicker({ value, label, disabled, onChange }: { value: string; label: string; disabled: boolean; onChange: (icon: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const gridId = useId();
  const matches = iconNames.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));
  const choose = (icon: string) => { onChange(icon); setOpen(false); setQuery(""); };
  return (
    <div className="space-y-2">
      <Button type="button" size="sm" variant="outline" disabled={disabled} aria-expanded={open} aria-controls={gridId}
        aria-label={`Icon for ${label}: ${value || "none"}`} onClick={() => setOpen(!open)}>
        {value ? <Icon name={value} aria-hidden="true" /> : null}
        {value || "No icon"}
      </Button>
      {open ? (
        <div id={gridId} className="space-y-2 rounded-md border border-border p-2">
          <div className="flex gap-2">
            <input className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm" placeholder="Search icons"
              aria-label={`Search icons for ${label}`} value={query} autoFocus onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setOpen(false); } }} />
            <Button type="button" size="sm" variant="ghost" onClick={() => choose("")}>No icon</Button>
          </div>
          <div role="listbox" aria-label={`Icons for ${label}`} className="grid max-h-48 grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-1 overflow-y-auto">
            {matches.map((name) => (
              <button key={name} type="button" role="option" aria-selected={name === value} aria-label={name} title={name}
                className={cn("flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-state-hover hover:text-foreground", name === value && "bg-state-active text-foreground")}
                onClick={() => choose(name)}>
                <Icon name={name} className="size-4" aria-hidden="true" />
              </button>
            ))}
          </div>
          {matches.length ? null : <p className="text-muted-foreground">No icons match.</p>}
        </div>
      ) : null}
    </div>
  );
}

export function ActionSettings() {
  const rpc = useRpc<typeof rpcContract>();
  const [actions, setActions] = useState<SelectionAction[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  useEffect(() => {
    let active = true;
    void rpc.call("getActions", {}).then((next) => { if (active) setActions(next); })
      .catch(() => { if (active) setError("Could not load actions. Reopen these settings to try again."); });
    return () => { active = false; };
  }, [rpc]);
  const change = (next: SelectionAction[]) => { setActions(next); setDirty(true); setError(""); };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (busy || !actions || !over || active.id === over.id) return;
    const from = actions.findIndex((action) => action.id === active.id);
    const to = actions.findIndex((action) => action.id === over.id);
    if (from >= 0 && to >= 0) change(arrayMove(actions, from, to));
  };
  const patch = (id: string, value: Partial<SelectionAction>) => {
    if (actions) change(actions.map((action) => action.id === id ? { ...action, ...value } : action));
  };
  const field = "rounded-md border border-border bg-background px-2 py-1.5 text-sm";
  if (!actions) return <p role={error ? "alert" : "status"}>{error || "Loading actions…"}</p>;
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">Drag the handle to reorder actions. More puts an action behind the three-dot button. Instructions go to the current agent with the selected passage.</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[verticalOnly]} onDragEnd={onDragEnd}>
        <SortableContext items={actions.map((action) => action.id)} strategy={verticalListSortingStrategy}>
          <ol className="space-y-3">
            {actions.map((action) => (
              <SortableAction key={action.id} id={action.id} label={action.label} disabled={busy}>
                <div className="flex min-h-8 items-center gap-2">
                  {actionIcon(action) ? <Icon name={actionIcon(action)} className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
                  <span className="flex-1 font-medium">{action.label || "New action"}</span>
                  {action.kind === "custom" ? <Button size="sm" variant="ghost" disabled={busy} aria-label={`Delete ${action.label}`} onClick={() => change(actions.filter((item) => item.id !== action.id))}>×</Button> : null}
                </div>
                {action.kind === "custom" ? <label className="block space-y-1">Label<input className={`${field} block w-full`} aria-label={`Label for ${action.id}`} value={action.label} maxLength={80} disabled={busy} onChange={(event) => patch(action.id, { label: event.target.value })} /></label> : null}
                <div className="flex flex-wrap gap-3">
                  <label className="space-y-1">Display<select className={`${field} block`} aria-label={`Display ${action.label}`} disabled={busy} value={action.placement} onChange={(event) => patch(action.id, { placement: event.target.value as SelectionAction["placement"] })}>
                    <option value="inline">Main menu</option><option value="more">More (⋯)</option><option value="hidden">Hidden</option>
                  </select></label>
                  <div className="space-y-1">Icon<IconPicker value={actionIcon(action)} label={action.label} disabled={busy}
                    onChange={(icon) => patch(action.id, { icon })} /></div>
                  {action.kind === "custom" ? <label className="space-y-1">When clicked<select className={`${field} block`} aria-label={`Behavior ${action.label}`} disabled={busy} value={action.behavior} onChange={(event) => patch(action.id, { behavior: event.target.value as SelectionAction["behavior"] })}>
                    <option value="modal">Open feedback box</option><option value="add">Add to feedback</option><option value="send">Send directly</option>
                  </select></label> : null}
                </div>
                {action.kind === "custom" ? <label className="block space-y-1">{action.behavior === "modal" ? "Instructions (optional)" : "Instructions"}<textarea className={`${field} block w-full`} rows={3} maxLength={10000} aria-label={`Instructions ${action.label}`} value={action.instruction} disabled={busy} onChange={(event) => patch(action.id, { instruction: event.target.value })} /></label> : null}
              </SortableAction>
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      <div className="flex justify-between gap-2">
        <Button size="sm" variant="outline" disabled={busy || actions.length >= 30} onClick={() => change([...actions, { id: crypto.randomUUID(), kind: "custom", label: "New action", instruction: "", placement: "more", behavior: "modal" }])}>Add action</Button>
        <Button size="sm" disabled={busy || !dirty} onClick={async () => {
          setBusy(true); setError("");
          try { setActions(await rpc.call("saveActions", { actions })); setDirty(false); toast.success("Actions saved."); }
          catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
          finally { setBusy(false); }
        }}>{busy ? "Saving…" : "Save actions"}</Button>
      </div>
    </div>
  );
}
