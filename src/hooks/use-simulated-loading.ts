import { useEffect, useState } from "react";

/** Brief skeleton phase so pages transition in smoothly instead of popping. */
export function useSimulatedLoading(ms = 380): boolean {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setLoading(false), ms);
    return () => window.clearTimeout(t);
  }, [ms]);
  return loading;
}
