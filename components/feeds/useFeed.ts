import { useEffect, useState } from "react";

// undefined is loading, null is unavailable, and [] is a successful empty feed.
export function useFeed<T>(url: string, field: string, initial?: T[] | null) {
  const [state, setState] = useState<T[] | null>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (initial !== undefined) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Feed unavailable");
        const payload = await response.json();
        if (!controller.signal.aborted)
          setState(Array.isArray(payload[field]) ? payload[field] : null);
      } catch {
        if (!controller.signal.aborted) setState(null);
      }
    }
    void load();
    return () => controller.abort();
  }, [url, field, initial, attempt]);
  function retry() {
    setState(undefined);
    setAttempt((n) => n + 1);
  }
  return { items: initial === undefined ? state : initial, retry };
}
