import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./client";
import { logError, toISO, toTimestamp } from "./utils";
import { addTaskNotification, alertAssignee } from "./notifications";
import { addExpenseToBatch } from "./expenses";
import { countRecord, requireRoom } from "./usage";

/* ------------------------------ Tasks ------------------------------ */

export async function createTask({
  householdId,
  title,
  description = "",
  category = "",
  status = "todo",
  assignedTo = null,
  createdBy,
  dueDate = null,
  estimatedCost = null,
}) {
  try {
    await requireRoom(householdId, "tasks");
    const taskRef = doc(collection(db, "tasks"));
    const batch = writeBatch(db);

    batch.set(taskRef, {
      householdId,
      title,
      description,
      category,
      status,
      assignedTo,
      createdBy,
      dueDate: toTimestamp(dueDate),
      estimatedCost:
        estimatedCost === "" || estimatedCost == null
          ? null
          : Math.round(Number(estimatedCost)),
      expenseId: null,
      createdAt: serverTimestamp(),
      assignedAt: assignedTo ? serverTimestamp() : null,
      completedAt: status === "completed" ? serverTimestamp() : null,
    });

    countRecord(batch, householdId, "tasks", taskRef.id, 1);

    if (assignedTo) {
      batch.update(doc(db, "users", assignedTo), {
        myTasks: arrayUnion(taskRef.id),
      });
      addTaskNotification(batch, {
        userId: assignedTo,
        householdId,
        taskId: taskRef.id,
        taskTitle: title,
      });
    }

    await batch.commit();
    if (assignedTo) alertAssignee(taskRef.id, assignedTo);
    return taskRef.id;
  } catch (err) {
    logError("createTask", err);
    throw err;
  }
}

export async function updateTask(taskId, updates) {
  try {
    const taskRef = doc(db, "tasks", taskId);
    const snap = await getDoc(taskRef);
    if (!snap.exists()) throw new Error("Task not found");

    const data = { ...updates };
    if ("dueDate" in data) data.dueDate = toTimestamp(data.dueDate);
    const previous = snap.data();
    if (
      "assignedTo" in data &&
      data.assignedTo !== (previous.assignedTo ?? null)
    ) {
      data.assignedAt = data.assignedTo ? serverTimestamp() : null;
    }
    if ("status" in data && data.status !== previous.status) {
      data.completedAt = data.status === "completed" ? serverTimestamp() : null;
    }

    const batch = writeBatch(db);
    batch.update(taskRef, data);
    let newAssignee = null;

    // Keep users.myTasks in sync when the assignee changes.
    if ("assignedTo" in data) {
      const previousAssignee = previous.assignedTo;
      const next = data.assignedTo;
      if (previousAssignee !== next) {
        if (previousAssignee) {
          batch.update(doc(db, "users", previousAssignee), {
            myTasks: arrayRemove(taskId),
          });
        }
        if (next) {
          batch.update(doc(db, "users", next), {
            myTasks: arrayUnion(taskId),
          });
          newAssignee = next;
          addTaskNotification(batch, {
            userId: next,
            householdId: previous.householdId,
            taskId,
            taskTitle: data.title ?? previous.title,
          });
        }
      }
    }

    await batch.commit();
    if (newAssignee) alertAssignee(taskId, newAssignee);
  } catch (err) {
    logError("updateTask", err);
    throw err;
  }
}

// Marks the task done and, when `expense` is given, records what was spent
// in the same batch (linked both ways: expense.source and task.expenseId).
export async function completeTask(task, expense = null, { createdBy } = {}) {
  try {
    const batch = writeBatch(db);
    const updates = { status: "completed", completedAt: serverTimestamp() };

    if (expense) {
      updates.expenseId = addExpenseToBatch(batch, {
        ...expense,
        householdId: task.householdId,
        createdBy,
        paidBy: task.assignedTo ?? createdBy,
        source: { type: "task", id: task.id },
      });
    }

    batch.update(doc(db, "tasks", task.id), updates);
    await batch.commit();
  } catch (err) {
    logError("completeTask", err);
    throw err;
  }
}

export async function deleteTask(taskId, { withExpense = false } = {}) {
  try {
    const taskRef = doc(db, "tasks", taskId);
    const snap = await getDoc(taskRef);
    if (!snap.exists()) return;

    const batch = writeBatch(db);
    batch.delete(taskRef);

    const { assignedTo, expenseId, householdId } = snap.data();
    countRecord(batch, householdId, "tasks", taskId, -1);
    if (assignedTo) {
      batch.update(doc(db, "users", assignedTo), {
        myTasks: arrayRemove(taskId),
      });
    }
    if (withExpense && expenseId) {
      batch.delete(doc(db, "expenses", expenseId));
    }

    await batch.commit();
  } catch (err) {
    logError("deleteTask", err);
    throw err;
  }
}

const mapTask = (d) => {
  // why we need this
  // ex: snap.docs[0]
  // a DocumentSnapshot, not your task:
  //   .id      -> "abc123"
  //   .data()  -> { title: "Wash dishes", status: "pending", dueDate: Timestamp, ... }
  const data = d.data();
  return {
    id: d.id,
    ...data,
    createdAt: toISO(data.createdAt),
    assignedAt: toISO(data.assignedAt),
    completedAt: toISO(data.completedAt),
    dueDate: toISO(data.dueDate),
  };
};

export async function getAllTasks(householdId) {
  try {
    const q = query(
      collection(db, "tasks"),
      where("householdId", "==", householdId),
    );
    const snap = await getDocs(q);
    return snap.docs.map(mapTask);
  } catch (err) {
    logError("getAllTasks", err);
    throw err;
  }
}

export function observeTasks(householdId, onChange, onError) {
  try {
    const q = query(
      collection(db, "tasks"),
      where("householdId", "==", householdId),
    );
    return onSnapshot(
      q,
      (snap) => onChange(snap.docs.map(mapTask)),
      (err) => {
        logError("observeTasks", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeTasks", err);
    throw err;
  }
}
