import { describe, expect, it } from "vitest";
import { getNotificationMessage, getNotificationTitle } from "../notificationText";

const t = (key) => `t:${key}`;

describe("getNotificationTitle", () => {
  it("translates by notification type", () => {
    expect(getNotificationTitle({ type: "task_assigned" }, t)).toBe("t:Task assigned to you");
    expect(getNotificationTitle({ type: "task_taken" }, t)).toBe("t:You took this task");
    expect(getNotificationTitle({ type: "task_due_soon" }, t)).toBe("t:Task due within 24 hours");
    expect(getNotificationTitle({ type: "task_completed" }, t)).toBe("t:Task completed");
    expect(getNotificationTitle({ type: "member_home" }, t)).toBe("t:A family member is home");
    expect(getNotificationTitle({ type: "member_left" }, t)).toBe("t:A family member left home");
  });

  it("translates legacy notifications by their stored title", () => {
    expect(getNotificationTitle({ title: "Task completed" }, t)).toBe("t:Task completed");
  });

  it("keeps an unknown custom title untranslated", () => {
    expect(getNotificationTitle({ type: "other", title: "Custom" }, t)).toBe("Custom");
  });
});

describe("getNotificationMessage", () => {
  it("prefers the task title, then the message, then empty", () => {
    expect(getNotificationMessage({ taskTitle: "Dishes", message: "m" })).toBe("Dishes");
    expect(getNotificationMessage({ message: "m" })).toBe("m");
    expect(getNotificationMessage({})).toBe("");
  });
});
