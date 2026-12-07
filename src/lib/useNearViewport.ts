import { RefObject, useEffect, useState } from "react";

/**
 * Becomes true once the element is on screen or within `margin` of it, and stays true. For loading
 * images only when they're about to be seen, so the ones on screen load first.
 */
export function useNearViewport(ref: RefObject<Element | null>, margin = "600px"): boolean {
  const [near, setNear] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (near || !element) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      entries => { if (entries.some(e => e.isIntersecting)) setNear(true); },
      { rootMargin: margin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near, ref, margin]);

  return near;
}
