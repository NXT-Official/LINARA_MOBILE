/**
 * Whether an inline edit form is actually on screen. An `editingId` outlives
 * its item (a search or filter hides the row, the list empties, a refetch
 * drops it), and a Back handler keyed to the id alone would still consume the
 * hardware Back press with no form to close. The form counts as open only
 * while the item it edits is among what is rendered.
 */
export function editFormIsShown(
  editingId: string | null | undefined,
  rendered: readonly { id: string }[],
): boolean {
  return editingId != null && rendered.some((item) => item.id === editingId);
}
