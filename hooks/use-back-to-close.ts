import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";
import { useIsFocused } from "expo-router";

/**
 * Android Back closes an inline form, sheet or confirm that is open on the
 * screen she is looking at, before it does anything else (without this the
 * tab navigator's "back to Today" runs and the form stays open underneath,
 * QA 2026-12-02 F-04). Same pattern as the language menu: the listener exists
 * only while `open` is true and the screen is focused, and is removed when the
 * form closes, the screen is left or the component unmounts. Listeners run
 * newest first, so the form opened last closes first, and the navigator's own
 * handler (registered at start-up) is reached only when nothing is open.
 *
 * `close` is read through a ref, so passing a fresh arrow function each render
 * does not re-register the listener.
 */
export function useBackToClose(open: boolean, close: () => void): void {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  const focused = useIsFocused();
  const active = open && focused;

  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, [active]);
}
