import { z } from "zod";

export const actionSchema = z.strictObject({
  id: z.string().min(1).max(100),
  kind: z.enum(["native", "custom"]),
  label: z.string().trim().min(1).max(80),
  instruction: z.string().max(10000),
  placement: z.enum(["inline", "more", "hidden"]),
  behavior: z.enum(["modal", "add", "send"]),
  /** BB icon name. Missing means the action's default icon, and an empty string means no icon. */
  icon: z.string().max(80).regex(/^[\w/-]*$/).optional(),
});
export const actionsSchema = z.array(actionSchema).min(1).max(30).superRefine((actions, ctx) => {
  if (new Set(actions.map((action) => action.id)).size !== actions.length ||
    actions.filter((action) => action.kind === "native").length !== 1 ||
    actions.some((action) => action.kind === "native" && action.id !== "native")) {
    ctx.addIssue({ code: "custom", message: "Keep the Add to chat action and use unique IDs." });
  }
  const missing = actions.find((action) => action.kind === "custom" && action.behavior !== "modal" && !action.instruction.trim());
  if (missing) ctx.addIssue({ code: "custom", message: `Enter instructions for "${missing.label}", or set it to open the feedback box.` });
});
export type SelectionAction = z.infer<typeof actionSchema>;

const defaultIcons: Record<SelectionAction["kind"], string> = { native: "MessageSquarePlus", custom: "" };
/** The BB icon name the action shows, or an empty string for no icon. */
export function actionIcon(action: Pick<SelectionAction, "kind" | "icon">) {
  return action.icon ?? defaultIcons[action.kind];
}
export const defaultActions: SelectionAction[] = [
  { id: "native", kind: "native", label: "Add to chat", instruction: "", placement: "inline", behavior: "modal" },
  { id: "quote", kind: "custom", label: "Quote", instruction: "", placement: "inline", behavior: "modal", icon: "MessageSquare" },
  { id: "agree", kind: "custom", label: "Agree", instruction: "I agree, do this now.", placement: "more", behavior: "modal", icon: "Check" },
  { id: "new-thread", kind: "custom", label: "Do in a new bb thread", instruction: "Do this in a new BB thread. Create the thread and give it the selected passage as its task.", placement: "more", behavior: "modal", icon: "ChildThread" },
  { id: "parallel", kind: "custom", label: "Dispatch to parallel workers", instruction: "Dispatch this work to parallel workers in new BB subthreads. Split it into independent tasks and give each worker the context it needs.", placement: "more", behavior: "modal", icon: "Workflow" },
];

/**
 * Converts saved actions from older versions, where Feedback was a built-in action, into the current shape.
 * Feedback becomes the Quote custom action and keeps its position, placement, icon, and name setting.
 */
export function migrateActions(saved: unknown): unknown {
  if (!Array.isArray(saved)) return saved;
  const ids = new Set(saved.map((action) => (action as { id?: unknown })?.id));
  return saved.map((action) => {
    if ((action as { kind?: unknown })?.kind !== "feedback") return action;
    const old = action as Record<string, unknown>;
    return {
      ...old,
      id: old.id === "feedback" && !ids.has("quote") ? "quote" : old.id,
      kind: "custom",
      label: old.label === "Feedback" ? "Quote" : old.label,
      instruction: "",
      behavior: "modal",
      icon: old.icon ?? "MessageSquare",
    };
  });
}

let pending: SelectionAction | undefined;
export function queueSelectionAction(action: SelectionAction) { pending = action; }
export function takeSelectionAction() {
  const action = pending;
  pending = undefined;
  return action;
}
