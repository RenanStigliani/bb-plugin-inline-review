import { useEffect, useRef, useState } from "react";
import { useRpc } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import type { rpcContract } from "../contract";
import { type SelectionAction } from "../lib/actions";
import { Button } from "./ui/button";

export function ActionSettings() {
  const rpc = useRpc<typeof rpcContract>();
  const [actions, setActions] = useState<SelectionAction[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  useEffect(() => {
    let active = true;
    void rpc.call("getActions", {}).then((next) => { if (active) setActions(next); })
      .catch(() => { if (active) setError("Could not load actions. Reopen these settings to try again."); });
    return () => { active = false; };
  }, [rpc]);
  const change = (next: SelectionAction[]) => { setActions(next); setDirty(true); setError(""); };
  const move = (id: string, target: number) => {
    setActions((current) => {
      if (!current) return current;
      const index = current.findIndex((action) => action.id === id);
      if (index < 0 || target < 0 || target >= current.length || index === target) return current;
      const next = [...current];
      next.splice(target, 0, next.splice(index, 1)[0]);
      setDirty(true);
      setError("");
      return next;
    });
  };
  // The target index is the number of other rows whose middle is above the pointer.
  const dragTo = (id: string, y: number) => {
    if (!actions) return;
    const target = actions.filter((action) => {
      const row = action.id === id ? undefined : rows.current.get(action.id);
      if (!row) return false;
      const box = row.getBoundingClientRect();
      return box.top + box.height / 2 < y;
    }).length;
    move(id, target);
  };
  const patch = (id: string, value: Partial<SelectionAction>) => {
    if (actions) change(actions.map((action) => action.id === id ? { ...action, ...value } : action));
  };
  const field = "rounded-md border border-border bg-background px-2 py-1.5 text-sm";
  if (!actions) return <p role={error ? "alert" : "status"}>{error || "Loading actions…"}</p>;
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">Drag the grip to reorder actions. More puts an action behind the three-dot button. Instructions go to the current agent with the selected passage.</p>
      <ol className="space-y-3">
        {actions.map((action, index) => (
          <li key={action.id} ref={(row) => { if (row) rows.current.set(action.id, row); else rows.current.delete(action.id); }}
            className={`rounded-lg border p-3 space-y-2 ${dragging === action.id ? "border-primary bg-muted/50 shadow-md" : "border-border"}`}>
            <div className="flex items-center gap-2">
              <button type="button" disabled={busy} aria-label={`Drag ${action.label}`} title="Drag to reorder, or use the arrow keys"
                className={`touch-none select-none p-1 text-muted-foreground ${dragging === action.id ? "cursor-grabbing" : "cursor-grab"}`}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  event.preventDefault();
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                  setDragging(action.id);
                }}
                onPointerMove={(event) => { if (dragging === action.id) dragTo(action.id, event.clientY); }}
                onPointerUp={() => setDragging(null)}
                onPointerCancel={() => setDragging(null)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                  event.preventDefault();
                  move(action.id, index + (event.key === "ArrowUp" ? -1 : 1));
                }}>
                <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
                  {[3, 8, 13].flatMap((y) => [6, 10].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />))}
                </svg>
              </button>
              <span className="flex-1 font-medium">{action.label || "New action"}</span>
              <Button size="sm" variant="ghost" disabled={busy || index === 0} aria-label={`Move ${action.label} up`} onClick={() => move(action.id, index - 1)}>↑</Button>
              <Button size="sm" variant="ghost" disabled={busy || index === actions.length - 1} aria-label={`Move ${action.label} down`} onClick={() => move(action.id, index + 1)}>↓</Button>
              {action.kind === "custom" ? <Button size="sm" variant="ghost" disabled={busy} aria-label={`Delete ${action.label}`} onClick={() => change(actions.filter((item) => item.id !== action.id))}>×</Button> : null}
            </div>
            {action.kind === "custom" ? <label className="block space-y-1">Label<input className={`${field} block w-full`} aria-label={`Label for ${action.id}`} value={action.label} maxLength={80} disabled={busy} onChange={(event) => patch(action.id, { label: event.target.value })} /></label> : null}
            <div className="flex flex-wrap gap-3">
              <label className="space-y-1">Display<select className={`${field} block`} aria-label={`Display ${action.label}`} disabled={busy} value={action.placement} onChange={(event) => patch(action.id, { placement: event.target.value as SelectionAction["placement"] })}>
                <option value="inline">Main menu</option><option value="more">More (⋯)</option><option value="hidden">Hidden</option>
              </select></label>
              {action.kind === "custom" ? <label className="space-y-1">When clicked<select className={`${field} block`} aria-label={`Behavior ${action.label}`} disabled={busy} value={action.behavior} onChange={(event) => patch(action.id, { behavior: event.target.value as SelectionAction["behavior"] })}>
                <option value="modal">Open feedback box</option><option value="send">Send directly</option>
              </select></label> : null}
            </div>
            {action.kind === "custom" ? <label className="block space-y-1">Instructions<textarea className={`${field} block w-full`} rows={3} maxLength={10000} aria-label={`Instructions ${action.label}`} value={action.instruction} disabled={busy} onChange={(event) => patch(action.id, { instruction: event.target.value })} /></label> : null}
          </li>
        ))}
      </ol>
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
