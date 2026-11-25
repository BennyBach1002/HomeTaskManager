const live = (v) => v.status === "pending" || v.status === "completed";

const listsOk = (v) => {
  const want = live(v) && v.assignee !== "none" ? [v.assignee] : [];
  const have = [...v.lists].sort();
  return have.length === want.length && have.every((u, i) => u === want[i]);
};

// One flat label per state. The three rule-breaking states get their own label,
// and the model stops at the first broken rule, so no label mixes two rules.
export const state = (v) => {
  if (!listsOk(v)) return "On a task list it should not be on";
  if (live(v) && v.payment === "gone") return "Points at a deleted payment";
  if (v.status === "completed" && v.assignee === "none") return "Done, nobody assigned";
  if (v.status === "absent") return "Not added yet";
  if (v.status === "deleted") return "Deleted";
  if (v.status === "pending") return v.assignee === "none" ? "Open, nobody on it" : "Taken";
  return "Done";
};

const LABELS = {
  AdminAddsTask: "an admin adds it",
  ChatAdminAddsAssigned: "an admin adds it for someone in the chat",
  TakeStarts: "someone presses Take",
  TakeFails: "a Take finds the task deleted",
  AssigneeReleases: "the assignee lets it go",
  AssigneeCompletesWithPayment: "the assignee marks it done and enters the cost",
  AssigneeCompletes: "the assignee marks it done",
  AssigneeReopens: "the assignee reopens it",
  ChatAdminMarksDone: "an admin marks it done in the chat",
  ChatAdminReopens: "an admin reopens it in the chat",
  ChatAdminAssigns: "an admin assigns it in the chat",
  ChatAdminUnassigns: "an admin unassigns it in the chat",
  PaymentDeletedOnFinance: "someone deletes its payment on Finance",
  AdminDeletes: "an admin deletes it",
  Finished: "nothing more happens",
};

export const step = (action, from) => {
  if (action === "TakeLands") {
    return from.assignee === "none"
      ? "someone takes it"
      : "a Take pressed while it was open lands";
  }
  return LABELS[action] ?? action;
};

export const title = "One household task: who can move it where";
