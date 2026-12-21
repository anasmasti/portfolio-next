import { useEffect, useState } from "react";

/** A value that clears itself some time after it was set. */
export function useFleeting<T>(milliseconds: number) {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    if (value === null) return;
    const timer = setTimeout(() => setValue(null), milliseconds);
    return () => clearTimeout(timer);
  }, [value, milliseconds]);
  return [value, setValue] as const;
}
