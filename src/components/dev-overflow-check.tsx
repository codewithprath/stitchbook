"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Dev-only horizontal overflow detector.
 * Completely inactive in production builds.
 */
export function DevOverflowCheck() {
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;

    const check = () => {
      const vw = window.innerWidth;
      const offenders = Array.from(document.querySelectorAll("*"))
        .filter((el) => {
          if (el.tagName === "HTML" || el.tagName === "BODY") return false;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return false;
          // Ignore elements intentionally clipped inside a scrollable parent
          let parent = el.parentElement;
          while (parent && parent !== document.body) {
            const ox = getComputedStyle(parent).overflowX;
            if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") {
              return false;
            }
            parent = parent.parentElement;
          }
          return rect.right > vw + 1;
        })
        .slice(0, 10)
        .map((el) => ({
          tag: el.tagName,
          className: typeof el.className === "string" ? el.className.slice(0, 80) : "",
          right: Math.round(el.getBoundingClientRect().right),
          viewportWidth: vw,
        }));

      if (offenders.length > 0) {
        console.warn(`[OverflowCheck] ${pathname} @ ${vw}px`, offenders);
      }
    };

    const timer = window.setTimeout(check, 400);
    window.addEventListener("resize", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", check);
    };
  }, [pathname]);

  return null;
}
