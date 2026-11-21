import { describe, expect, it } from "vitest";
import { familyMembers } from "../../../data/dummyData";
import { SMART_ROOMS } from "../devices";

describe("SMART_ROOMS", () => {
  it("gives every room a unique id and a known family member", () => {
    const ids = SMART_ROOMS.map((room) => room.id);
    expect(new Set(ids).size).toBe(ids.length);
    SMART_ROOMS.forEach((room) =>
      expect(familyMembers.some((member) => member.id === room.memberId)).toBe(true),
    );
  });
});
