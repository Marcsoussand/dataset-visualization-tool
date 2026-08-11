import { useEffect, useState } from "react";
import { checkBackendHealth } from "../api/client";

const DEFAULT_POLL_MS = 15_000;

export function useBackendHealth(pollIntervalMs = DEFAULT_POLL_MS) {
  const [isBackendDown, setIsBackendDown] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function probe() {
      const healthy = await checkBackendHealth();
      if (!cancelled) {
        setIsBackendDown(!healthy);
      }
    }

    probe();
    const intervalId = window.setInterval(probe, pollIntervalMs);
    window.addEventListener("online", probe);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("online", probe);
    };
  }, [pollIntervalMs]);

  return { isBackendDown };
}
