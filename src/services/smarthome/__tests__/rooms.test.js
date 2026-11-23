import { describe, expect, it } from "vitest";
import { NO_ROOM_ID, groupSwitchesByRoom } from "../rooms";

const sw = (id, room) => ({ id, room });
const ids = (group) => group.switches.map((item) => item.id);

describe("groupSwitchesByRoom", () => {
  it("returns no groups for no switches", () => {
    expect(groupSwitchesByRoom([])).toEqual([]);
  });

  it("groups by room name in the order Aqara lists them", () => {
    const groups = groupSwitchesByRoom([
      sw("a", "Phong"),
      sw("b", "Bang"),
      sw("c", "Phong"),
    ]);
    expect(groups.map((g) => g.name)).toEqual(["Phong", "Bang"]);
    expect(ids(groups[0])).toEqual(["a", "c"]);
    expect(ids(groups[1])).toEqual(["b"]);
  });

  it("puts switches without a room last, in a group with a null name", () => {
    const groups = groupSwitchesByRoom([
      sw("a", null),
      sw("b", "Bang"),
      sw("c", undefined),
    ]);
    expect(groups.map((g) => [g.id, g.name])).toEqual([
      ["room:Bang", "Bang"],
      [NO_ROOM_ID, null],
    ]);
    expect(ids(groups[1])).toEqual(["a", "c"]);
  });

  it("gives one group when no switch has a room", () => {
    const groups = groupSwitchesByRoom([sw("a", null), sw("b", null)]);
    expect(groups).toHaveLength(1);
    expect(groups[0].id).toBe(NO_ROOM_ID);
  });

  it("treats room names as different when the spelling differs", () => {
    const groups = groupSwitchesByRoom([sw("a", "Hiến"), sw("b", "Hien")]);
    expect(groups.map((g) => g.name)).toEqual(["Hiến", "Hien"]);
  });
});
