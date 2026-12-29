/**
 * Everything about hours and shifts is hidden and not counted (the client's
 * decision, 2026-12-28): shift hours, breaks, the "Available?" switch, quiet
 * hours and after-hours marks. A task or quick request reaches her at any
 * hour. Saved shift hours are kept; nothing is deleted. Same switch as
 * ../LINARA/src/lib/shift-section.ts: change both together.
 */
export const SHIFT_SECTION_ENABLED: boolean = false;
