import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./client";
import { logError, toISO, toTimestamp } from "./utils";
import { canUndoPayment, getBillUpdatesAfterPayment } from "../finance/bills";
import { documentFinanceCategory } from "../finance/categories";
import { parseDateOnly } from "../finance/dates";

/* ------------------------------ Expenses ------------------------------ */
// Every real payment is one expense. Tasks and documents create expenses;
// the Finance page only reads them.

const mapExpense = (snapshot) => {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    ...data,
    paidAt: toISO(data.paidAt),
    createdAt: toISO(data.createdAt),
    updatedAt: toISO(data.updatedAt),
  };
};

const toAmount = (amount) => {
  const value = Number(amount);
  if (amount === "" || amount == null || !Number.isFinite(value) || value < 0) {
    throw new Error("Expense amount must be a number of 0 or more.");
  }
  return Math.round(value);
};

// Editable fields, shared by create and update.
const expenseFields = ({
  amount,
  category = "other",
  paidAt,
  coverageStart = "",
  coverageEnd = "",
  note = "",
}) => ({
  amount: toAmount(amount),
  category,
  paidAt: toTimestamp(parseDateOnly(paidAt) ?? new Date()),
  coverageStart: coverageStart && coverageEnd ? coverageStart : null,
  coverageEnd: coverageStart && coverageEnd ? coverageEnd : null,
  note: note.trim(),
});

// Internal helper used by tasks.js and markDocumentPaid: queues the new
// expense on a batch and returns its id.
export function addExpenseToBatch(
  batch,
  { householdId, createdBy, paidBy = createdBy, source, billBefore, ...fields },
) {
  if (!householdId) throw new Error("A household is required for expenses.");
  const expenseRef = doc(collection(db, "expenses"));
  batch.set(expenseRef, {
    householdId,
    ...expenseFields(fields),
    paidBy: paidBy ?? null,
    source: source ?? { type: "manual", id: null },
    ...(billBefore && { billBefore }),
    createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return expenseRef.id;
}

export async function createExpense(expense) {
  try {
    const batch = writeBatch(db);
    const expenseId = addExpenseToBatch(batch, expense);
    await batch.commit();
    return expenseId;
  } catch (err) {
    logError("createExpense", err);
    throw err;
  }
}

export async function updateExpense(expenseId, updates) {
  try {
    await updateDoc(doc(db, "expenses", expenseId), {
      ...expenseFields(updates),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    logError("updateExpense", err);
    throw err;
  }
}

// Also takes the bill back to how it was, when this was its latest payment.
export async function deleteExpense(expenseId) {
  try {
    const expenseRef = doc(db, "expenses", expenseId);
    const expense = (await getDoc(expenseRef)).data();
    const batch = writeBatch(db);
    batch.delete(expenseRef);

    if (expense?.source?.type === "document") {
      const documentRef = doc(db, "documents", expense.source.id);
      const document = (await getDoc(documentRef)).data();
      if (canUndoPayment({ ...expense, id: expenseId }, document)) {
        batch.update(documentRef, {
          ...expense.billBefore,
          lastPaidAt: toTimestamp(expense.billBefore.lastPaidAt),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (err) {
    logError("deleteExpense", err);
    throw err;
  }
}

// Newest payment first.
export function observeExpenses(householdId, onChange, onError) {
  try {
    const q = query(
      collection(db, "expenses"),
      where("householdId", "==", householdId),
    );
    return onSnapshot(
      q,
      (snap) =>
        onChange(
          snap.docs
            .map(mapExpense)
            .sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? "")),
        ),
      (err) => {
        logError("observeExpenses", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeExpenses", err);
    throw err;
  }
}

// Records a bill payment and moves the document to its next due date in one
// batch. Returns the document fields that changed so the cached list can be patched.
export async function markDocumentPaid(document, payment, { createdBy }) {
  try {
    const batch = writeBatch(db);
    const expenseId = addExpenseToBatch(batch, {
      ...payment,
      householdId: document.householdId,
      category: documentFinanceCategory(document.category),
      createdBy,
      source: { type: "document", id: document.id },
      billBefore: {
        dueDate: document.dueDate ?? null,
        billingPeriodStart: document.billingPeriodStart ?? null,
        billingPeriodEnd: document.billingPeriodEnd ?? null,
        isPaid: Boolean(document.isPaid),
        lastPaidAt: document.lastPaidAt ?? null,
        lastPaymentId: document.lastPaymentId ?? null,
      },
    });

    const billUpdates = {
      ...getBillUpdatesAfterPayment(document, payment),
      lastPaymentId: expenseId,
    };
    batch.update(doc(db, "documents", document.id), {
      ...billUpdates,
      lastPaidAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    const now = new Date().toISOString();
    return {
      expenseId,
      documentUpdates: { ...billUpdates, lastPaidAt: now, updatedAt: now },
    };
  } catch (err) {
    logError("markDocumentPaid", err);
    throw err;
  }
}
