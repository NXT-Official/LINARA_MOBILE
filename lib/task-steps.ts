export interface TaskStep {
  id: string;
  label: string;
}

interface SopLike {
  id: string;
  steps?: unknown;
  description?: unknown;
}

const clean = (s: unknown): string => (typeof s === "string" ? s.trim() : "");

/**
 * The checklist of a task's standard (task sheet, member reference page 10).
 * The saved steps when there are some; otherwise the description's lines (the
 * same fallback the slide deck used). A blank or non-text step is skipped but
 * keeps its place in the id, so a tick never moves to another step when the
 * list is read again.
 */
export function stepsOf(sop: SopLike | null | undefined): TaskStep[] {
  if (!sop) return [];
  const saved = Array.isArray(sop.steps)
    ? sop.steps.flatMap((s, i) => (clean(s) ? [{ id: `${sop.id}-${i}`, label: clean(s) }] : []))
    : [];
  if (saved.length > 0) return saved;
  if (typeof sop.description !== "string") return [];
  return sop.description
    .split(/\r?\n/)
    .map(clean)
    .filter(Boolean)
    .map((label, i) => ({ id: `${sop.id}-d${i}`, label }));
}

/** The ticked ids after tapping one step. Never changes the list it is given. */
export function toggleStep(done: readonly string[], id: string): string[] {
  return done.includes(id) ? done.filter((d) => d !== id) : [...done, id];
}

/** The steps with their ticks; ids that are no longer steps are ignored. */
export function withDone(
  steps: readonly TaskStep[],
  done: readonly string[],
): { id: string; label: string; done: boolean }[] {
  return steps.map((s) => ({ ...s, done: done.includes(s.id) }));
}
