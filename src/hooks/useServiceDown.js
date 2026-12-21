import { useEffect, useState } from "react";
import { isServiceDown } from "../services/ai/serviceStatus.js";

// Checks a service when the page opens. Pass null to skip. Returns [down, checkAgain].
export function useServiceDown(path) {
  const [down, setDown] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return;
    let active = true;
    isServiceDown(path).then((result) => active && setDown(result));
    return () => {
      active = false;
    };
  }, [path, attempt]);

  return [down, () => setAttempt((n) => n + 1)];
}
