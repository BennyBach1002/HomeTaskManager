import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { db, storage } from "./client";
import { createImageObjectId, logError } from "./utils";
import { HOUSEHOLD_CURRENCY } from "../finance/currency";
import { isRecurringBill } from "../finance/bills";
import { MAX_DOCUMENT_IMAGE_BYTES, MAX_DOCUMENT_IMAGES } from "./constants";
import { countRecord, requireRoom } from "./usage";

/* ------------------------------ Documents ------------------------------ */

const mapDocument = (snapshot) => {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    ...data,
    createdAt: data.createdAt?.toDate?.().toISOString() ?? null,
    updatedAt: data.updatedAt?.toDate?.().toISOString() ?? null,
    lastPaidAt: data.lastPaidAt?.toDate?.().toISOString() ?? null,
  };
};

// Calls onChange with the household's full document list now and after every
// change any account makes. Returns the function that stops listening.
export function observeDocuments(householdId, onChange, onError) {
  try {
    const q = query(
      collection(db, "documents"),
      where("householdId", "==", householdId),
    );
    return onSnapshot(
      q,
      (snapshot) => onChange(snapshot.docs.map(mapDocument)),
      (err) => {
        logError("observeDocuments", err);
        onError?.(err);
      },
    );
  } catch (err) {
    logError("observeDocuments", err);
    throw err;
  }
}

export async function createDocument({
  householdId,
  createdBy,
  title,
  category,
  provider = "",
  referenceNumber = "",
  amount = null,
  billingCycle = "one-time",
  billingPeriodStart = "",
  billingPeriodEnd = "",
  dueDate = "",
  isPaid = false,
  renewalDate = "",
  description = "",
  responsibleMemberId = "",
  images = [],
}) {
  try {
    if (!householdId)
      throw new Error("A household is required to save a document.");
    if (images.some((image) => !image.type.startsWith("image/"))) {
      throw new Error("Documents can only include image attachments.");
    }
    if (images.length > MAX_DOCUMENT_IMAGES) {
      throw new Error(`A document can have at most ${MAX_DOCUMENT_IMAGES} photos.`);
    }
    if (images.some((image) => image.size >= MAX_DOCUMENT_IMAGE_BYTES)) {
      throw new Error("Each photo must be smaller than 10 MB.");
    }
    await requireRoom(householdId, "documents");

    const documentRef = doc(collection(db, "documents"));
    const uploadedImages = [];
    const uploadedRefs = [];

    // A paid one-time bill has nothing left to pay. A recurring one still comes due again.
    const savedDueDate =
      isPaid && !isRecurringBill({ billingCycle }) ? null : dueDate || null;

    try {
      for (const [index, image] of images.entries()) {
        const imageRef = ref(
          storage,
          `documents/${documentRef.id}/images/${createImageObjectId()}-${index}`,
        );
        const upload = await uploadBytes(imageRef, image);
        uploadedRefs.push(imageRef);
        uploadedImages.push({
          name: image.name,
          contentType: upload.metadata.contentType ?? image.type,
          size: image.size,
          storagePath: imageRef.fullPath,
          downloadUrl: await getDownloadURL(imageRef),
        });
      }

      const batch = writeBatch(db);
      batch.set(documentRef, {
        householdId,
        title: title.trim(),
        category,
        provider: provider.trim(),
        referenceNumber: referenceNumber.trim(),
        amount: amount === "" || amount == null ? null : Number(amount),
        currency: HOUSEHOLD_CURRENCY,
        billingCycle,
        billingPeriodStart: billingPeriodStart || null,
        billingPeriodEnd: billingPeriodEnd || null,
        dueDate: savedDueDate,
        dueDay: savedDueDate ? Number(savedDueDate.slice(8, 10)) : null,
        isPaid: Boolean(isPaid),
        renewalDate: renewalDate || null,
        description: description.trim(),
        responsibleMemberId: responsibleMemberId || null,
        images: uploadedImages,
        createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      countRecord(batch, householdId, "documents", documentRef.id, 1);
      await batch.commit();
    } catch (err) {
      await Promise.all(
        uploadedRefs.map(async (imageRef) => {
          try {
            await deleteObject(imageRef);
          } catch (cleanupError) {
            logError("createDocument cleanup", cleanupError);
          }
        }),
      );
      throw err;
    }

    return {
      id: documentRef.id,
      householdId,
      title: title.trim(),
      category,
      provider: provider.trim(),
      referenceNumber: referenceNumber.trim(),
      amount: amount === "" || amount == null ? null : Number(amount),
      currency: HOUSEHOLD_CURRENCY,
        billingCycle,
      billingPeriodStart: billingPeriodStart || null,
      billingPeriodEnd: billingPeriodEnd || null,
      dueDate: savedDueDate,
      dueDay: savedDueDate ? Number(savedDueDate.slice(8, 10)) : null,
      isPaid: Boolean(isPaid),
      renewalDate: renewalDate || null,
      description: description.trim(),
      responsibleMemberId: responsibleMemberId || null,
      images: uploadedImages,
      createdBy,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    logError("createDocument", err);
    throw err;
  }
}

export async function deleteDocument(documentId, images = []) {
  try {
    if (!documentId) {
      throw new Error("A document ID is required to delete a document.");
    }

    // 1. Delete the record and lower the household's count together
    const documentRef = doc(db, "documents", documentId);
    const snapshot = await getDoc(documentRef);
    if (snapshot.exists()) {
      const batch = writeBatch(db);
      batch.delete(documentRef);
      countRecord(batch, snapshot.data().householdId, "documents", documentId, -1);
      await batch.commit();
    }

    // 2. Then delete the attached images, so a refused delete keeps its photos
    if (Array.isArray(images) && images.length > 0) {
      await Promise.all(
        images.map(async (image) => {
          if (!image.storagePath) return;
          try {
            const imageRef = ref(storage, image.storagePath);
            await deleteObject(imageRef);
          } catch (storageErr) {
            // Log but don't fail the whole deletion if a single file is already gone
            logError("deleteDocument storage cleanup", storageErr);
          }
        }),
      );
    }

    return { id: documentId };
  } catch (err) {
    logError("deleteDocument", err);
    throw err;
  }
}
