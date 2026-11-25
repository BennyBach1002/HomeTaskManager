---- MODULE TaskLifecycle ----
\* One household task, through every path the app offers: the task page and
\* task list (src/pages/task/), the Finance page, and the AI chat's task
\* runners (src/store/chatSlice.js, src/services/ai/taskPermissions.js).
\* Writes are src/services/firebase/tasks.js and expenses.js.
\* "A" is an admin and "M" is a member.

Users == {"A", "M"}

VARIABLES status, assignee, lists, payment, taking
vars == <<status, assignee, lists, payment, taking>>

\* status:   "absent" before it is added, then "pending", "completed" or "deleted"
\* assignee: "none" or a user (task.assignedTo)
\* lists:    users whose users/{uid}.myTasks holds the task id
\* payment:  "none" (task.expenseId is null), "recorded" (the expense exists),
\*           "gone" (task.expenseId points at a deleted expense)
\* taking:   users whose take is in flight: updateTask has read the task
\*           while it was unassigned and has not committed its batch yet

Live == status \in {"pending", "completed"}

TypeOK ==
  /\ status \in {"absent", "pending", "completed", "deleted"}
  /\ assignee \in Users \cup {"none"}
  /\ lists \subseteq Users
  /\ payment \in {"none", "recorded", "gone"}
  /\ taking \subseteq Users

Init ==
  /\ status = "absent"
  /\ assignee = "none"
  /\ lists = {}
  /\ payment = "none"
  /\ taking = {}

\* AddTaskDialog, admin only: createTask with no assignee.
AdminAddsTask ==
  /\ status = "absent"
  /\ status' = "pending"
  /\ UNCHANGED <<assignee, lists, payment, taking>>

\* Chat create_task with assigneeId: the batch also adds the id to myTasks.
ChatAdminAddsAssigned ==
  /\ status = "absent"
  /\ \E u \in Users:
       /\ assignee' = u
       /\ lists' = {u}
  /\ status' = "pending"
  /\ UNCHANGED <<payment, taking>>

\* Take button or tickbox, and the chat's member rule: an open, unassigned
\* task. updateTask reads the task first and commits its batch afterwards.
TakeStarts ==
  \E u \in Users \ taking:
    /\ status = "pending"
    /\ assignee = "none"
    /\ taking' = taking \cup {u}
    /\ UNCHANGED <<status, assignee, lists, payment>>

\* The batch commits assignedTo = u and arrayUnion(u). The assignee it read
\* was nobody, so it removes nobody from their list.
TakeLands ==
  \E u \in taking:
    /\ Live
    /\ assignee' = u
    /\ lists' = lists \cup {u}
    /\ taking' = taking \ {u}
    /\ UNCHANGED <<status, payment>>

\* The task was deleted meanwhile, so batch.update fails and nothing changes.
TakeFails ==
  \E u \in taking:
    /\ ~Live
    /\ taking' = taking \ {u}
    /\ UNCHANGED <<status, assignee, lists, payment>>

\* Release button or untick: the assignee, while the task is open.
AssigneeReleases ==
  /\ status = "pending"
  /\ assignee # "none"
  /\ assignee' = "none"
  /\ lists' = lists \ {assignee}
  /\ UNCHANGED <<status, payment, taking>>

\* Mark done when the task usually costs money and has no expense yet: the
\* spend dialog records an expense in the same batch (completeTask).
AssigneeCompletesWithPayment ==
  /\ status = "pending"
  /\ assignee # "none"
  /\ payment = "none"
  /\ status' = "completed"
  /\ payment' = "recorded"
  /\ UNCHANGED <<assignee, lists, taking>>

\* Mark done with Skip, or with no spend dialog because task.expenseId is set.
AssigneeCompletes ==
  /\ status = "pending"
  /\ assignee # "none"
  /\ status' = "completed"
  /\ UNCHANGED <<assignee, lists, payment, taking>>

AssigneeReopens ==
  /\ status = "completed"
  /\ assignee # "none"
  /\ status' = "pending"
  /\ UNCHANGED <<assignee, lists, payment, taking>>

\* Chat update_task as an admin: taskUpdateDenial allows every change.
ChatAdminMarksDone ==
  /\ status = "pending"
  /\ status' = "completed"
  /\ UNCHANGED <<assignee, lists, payment, taking>>

ChatAdminReopens ==
  /\ status = "completed"
  /\ status' = "pending"
  /\ UNCHANGED <<assignee, lists, payment, taking>>

ChatAdminAssigns ==
  /\ Live
  /\ \E u \in Users:
       /\ u # assignee
       /\ assignee' = u
       /\ lists' = (lists \ {assignee}) \cup {u}
  /\ UNCHANGED <<status, payment, taking>>

ChatAdminUnassigns ==
  /\ Live
  /\ assignee # "none"
  /\ assignee' = "none"
  /\ lists' = lists \ {assignee}
  /\ UNCHANGED <<status, payment, taking>>

\* Finance page: an admin or the payer deletes the expense. deleteExpense
\* deletes only the expense, so task.expenseId still points at it.
PaymentDeletedOnFinance ==
  /\ Live
  /\ payment = "recorded"
  /\ payment' = "gone"
  /\ UNCHANGED <<status, assignee, lists, taking>>

\* Task page or chat, admin only. deleteTask removes the id from the
\* assignee's myTasks. (Deleting the payment too is left out: no rule
\* below looks at a deleted task's payment.)
AdminDeletes ==
  /\ Live
  /\ status' = "deleted"
  /\ lists' = lists \ {assignee}
  /\ UNCHANGED <<assignee, payment, taking>>

\* A deleted task with no take in flight is a correct end state.
Finished ==
  /\ status = "deleted"
  /\ taking = {}
  /\ UNCHANGED vars

Next ==
  \/ AdminAddsTask
  \/ ChatAdminAddsAssigned
  \/ TakeStarts
  \/ TakeLands
  \/ TakeFails
  \/ AssigneeReleases
  \/ AssigneeCompletesWithPayment
  \/ AssigneeCompletes
  \/ AssigneeReopens
  \/ ChatAdminMarksDone
  \/ ChatAdminReopens
  \/ ChatAdminAssigns
  \/ ChatAdminUnassigns
  \/ PaymentDeletedOnFinance
  \/ AdminDeletes
  \/ Finished

Spec == Init /\ [][Next]_vars

\* Every finished task has an assignee, so someone can reopen it from the task page.
DoneHasAssignee == status = "completed" => assignee # "none"

\* A task is on its assignee's own task list and on nobody else's.
ListsMatch == lists = IF Live /\ assignee # "none" THEN {assignee} ELSE {}

\* A task that says it has a payment points at a payment that is still in Finance.
PaymentLinkHolds == Live => payment # "gone"

\* Explore no further than the first broken rule, so each chart state breaks one rule at most.
StopAtFirstBreak == DoneHasAssignee /\ ListsMatch /\ PaymentLinkHolds
====
