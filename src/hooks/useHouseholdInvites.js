import { useEffect, useState } from "react";
import { observeHouseholdInvites } from "../services/firebase/index.js";

// The household's open invitation codes, for the admin who manages them. Only the
// members page shows them, so they live here and not in a Redux slice.
// status is "loading", "error" or "ready". retry() starts a new listener.
export function useHouseholdInvites(householdId) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null, invites: [], error: null });
  const key = `${householdId}:${attempt}`;

  useEffect(() => {
    if (!householdId) return undefined;
    return observeHouseholdInvites(
      householdId,
      (invites) => setResult({ key, invites, error: null }),
      (error) => setResult({ key, invites: [], error }),
    );
  }, [householdId, key]);

  // A result from a previous household or attempt never shows for the current one.
  const current = result.key === key;
  return {
    status: !current ? "loading" : result.error ? "error" : "ready",
    invites: current ? result.invites : [],
    error: current ? result.error : null,
    retry: () => setAttempt((n) => n + 1),
  };
}
