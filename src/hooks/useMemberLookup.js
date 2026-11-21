import { useCallback } from "react";
import { useSelector } from "react-redux";

// Returns a function that finds a household member by uid. The signed-in user
// is used when the member list has not loaded their entry.
export function useMemberLookup() {
  const membersById = useSelector((state) => state.members.byId);
  const user = useSelector((state) => state.auth.user);

  return useCallback(
    (id) => {
      if (!id) return null;
      return membersById[id] ?? (id === user?.uid ? user : null);
    },
    [membersById, user],
  );
}
