import { useEffect, useState } from "react";
import { observeSmartHomeLayout } from "../../services/firebase";

// Follows the household's rooms. result is null while loading, then { layout } or { error }.
export function useSmartHomeLayout(householdId) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(
    () =>
      observeSmartHomeLayout(
        householdId,
        (layout) => setResult({ layout }),
        (error) => setResult({ error }),
      ),
    [householdId, attempt],
  );

  // A failed listener is dead, so retrying subscribes again.
  const reload = () => {
    setResult(null);
    setAttempt((value) => value + 1);
  };

  return { result, reload };
}
