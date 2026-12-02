import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import { useIsFocused } from "expo-router";

import { backPressAction } from "@/lib/back-press";

/**
 * Android Back closes an inline form, sheet or confirm that is open on the
 * screen she is looking at, before it does anything else (without this the
 * tab navigator's "back to Today" runs and the form stays open underneath,
 * QA 2026-12-02 F-04). Same pattern as the language menu: the listener exists
 * only while `open` is true and the screen is focused, and is removed when the
 * form closes, the screen is left or the component unmounts. Listeners run
 * newest REGISTERED first. That is the form opened last only until she leaves
 * the screen and comes back (a tab switch removes the listener and registers it
 * again on return), after which the order is registration order, not open
 * order. Two forms open on one screen at once should not rely on the order.
 * The navigator's own handler (registered at start-up) is reached only when
 * nothing is open.
 *
 * Pass `open` as "the form is rendered" and `busy` as "a save is in flight".
 * While busy, Back is still consumed but does nothing: the form must not close
 * (its result, a refusal or a sent confirmation, would land where she cannot
 * see it) and the press must not fall through to the navigator either, which
 * would jump to Today mid-save. Do not fold `!busy` into `open`: that removes
 * the listener and lets the press through.
 *
 * `close` and `busy` are read through refs, so passing a fresh arrow function
 * or a changing `busy` does not re-register the listener (which would change
 * the newest-first order).
 */
export function useBackToClose(open: boolean, close: () => void, busy = false): void {
  const closeRef = useRef(close);
  const busyRef = useRef(busy);
  useEffect(() => {
    closeRef.current = close;
    busyRef.current = busy;
  });
  const focused = useIsFocused();
  const active = open && focused;

  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (backPressAction(busyRef.current) === "close") closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, [active]);
}
