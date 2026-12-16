/**
 * What a hardware Back press does while an inline form is open (see
 * hooks/use-back-to-close.ts). The press is always consumed, so the tab
 * navigator's "back to Today" never runs under an open form. While a save is
 * in flight the form must stay put ("ignore"), or its result lands on a
 * screen she has left; otherwise it closes.
 */
export function backPressAction(busy: boolean): "ignore" | "close" {
  return busy ? "ignore" : "close";
}
