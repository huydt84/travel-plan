"use client";

import { useEffect } from "react";

/**
 * Tells a full-screen element how much of it the on-screen keyboard covers, as
 * `--covered-top` and `--covered-bottom`. Phone browsers shrink and scroll only the
 * visual viewport for the keyboard; `position: fixed` and `dvh` do not follow it.
 */
export function useVisibleArea(element) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!element || !viewport) return undefined;
    let previous = "0/0";

    const update = () => {
      // Pinch zoom shrinks the visual viewport too, but nothing is covered then.
      const zoomed = viewport.scale > 1.01;
      const top = zoomed ? 0 : Math.max(0, Math.round(viewport.offsetTop));
      const bottom = zoomed ? 0 : Math.max(0, Math.round(element.clientHeight - viewport.offsetTop - viewport.height));
      if (previous === `${top}/${bottom}`) return;
      previous = `${top}/${bottom}`;
      element.style.setProperty("--covered-top", `${top}px`);
      element.style.setProperty("--covered-bottom", `${bottom}px`);
      // The field being typed in may have ended up outside a dialog that now scrolls.
      if (element.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: "nearest" });
    };

    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [element]);
}
