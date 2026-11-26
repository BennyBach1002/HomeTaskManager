import { useEffect, useState } from "react";
import { observeHousehold } from "../services/firebase/households.js";

// The name of households/{householdId}. null while it loads, when there is no
// household, when the record has no name, and when it cannot be read, so the
// caller shows neutral text instead of a wrong name.
export function useHouseholdName(householdId) {
  const [household, setHousehold] = useState({ id: null, name: null });

  useEffect(() => {
    if (!householdId) return undefined;
    return observeHousehold(
      householdId,
      (record) => setHousehold({ id: householdId, name: record?.name ?? null }),
      () => setHousehold({ id: householdId, name: null }),
    );
  }, [householdId]);

  // A name read for a previous household never shows for the current one.
  return household.id === householdId ? household.name : null;
}
