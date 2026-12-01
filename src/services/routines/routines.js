// The one list of quick actions. `status` is a key of MEMBER_STATUSES, and
// `lightsOn` is the state each of the member's own lights is set to.
export const ROUTINES = {
  arrive: { labelKey: "routine.arrive", icon: "home", status: "home", lightsOn: true },
  leave: { labelKey: "routine.leave", icon: "door-exit", status: "away", lightsOn: false },
  sleep: { labelKey: "routine.sleep", icon: "moon", status: "sleeping", lightsOn: false },
};

// users/{uid}.lights: switch ids ("did:endpointId") the member picked. Stored
// data is not trusted, so anything else is dropped.
export function parseLights(raw) {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id) => typeof id === "string" && id))];
}
