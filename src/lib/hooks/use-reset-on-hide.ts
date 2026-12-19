"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Next.js keeps visited pages alive but hidden (React Activity) instead of
 * unmounting them. Run `onHide` when the page is hidden, to drop unsaved
 * input and messages so coming back never shows an old draft.
 */
export function useResetOnHide(onHide: () => void) {
  const latest = useRef(onHide);
  useLayoutEffect(() => {
    latest.current = onHide;
  });
  useLayoutEffect(() => {
    return () => latest.current();
  }, []);
}
