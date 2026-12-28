/**
 * Everything HR in the client app is hidden (the client's decision,
 * 2026-12-28: it needs proper legal documents first): My pay, My record, the
 * wage on an invite, GCash or Maya details, leave and day off requests, rest
 * owed and notice. Records already saved are kept; nothing is deleted. Shifts
 * and the weekly rest day are scheduling and stay. Same switch as
 * ../LINARA/src/lib/hr-section.ts: change both together.
 */
export const HR_SECTION_ENABLED: boolean = false;
