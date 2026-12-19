import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function reducedMotionQuery() {
  return typeof window.matchMedia === "function" ? window.matchMedia(QUERY) : null;
}

/** Tracks the visitor's reduced-motion setting, including changes made while the page is open. */
export default function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => reducedMotionQuery()?.matches ?? false);

  useEffect(() => {
    const query = reducedMotionQuery();
    if (!query) return;
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return reduced;
}
