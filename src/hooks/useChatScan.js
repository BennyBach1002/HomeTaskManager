import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useTranslation } from "../i18n.js";
import { MAX_SCAN_PHOTOS, scanDocument } from "../services/ai/scanService.js";
import {
  EMPTY_DOCUMENT_VALUES,
  mergeDraft,
} from "../services/documents/documentDraft.js";
import {
  isImageFile,
  toDisplayableImages,
} from "../services/images/prepareForScan.js";
import {
  addAssistantMessage,
  addUserMessage,
  saveScannedDocument,
} from "../store/chatSlice.js";

const CLOSED = { step: "closed", photos: [], values: null, error: "" };

// Turning a photo into a document from the chat. The photo goes to the scan route only,
// never into the conversation that is sent to the chat model.
// step: closed | picking | preview | scanning | confirm | editing
export function useChatScan() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [scan, setScan] = useState(CLOSED);
  const [saving, setSaving] = useState(false);
  const urlsRef = useRef([]);
  // Goes up on every reset, so a late answer for an abandoned scan is ignored.
  const runRef = useRef(0);

  function revokePhotos() {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];
  }

  useEffect(
    () => () => {
      runRef.current += 1;
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    },
    [],
  );

  function reset() {
    runRef.current += 1;
    revokePhotos();
    setSaving(false);
    setScan(CLOSED);
  }

  async function pick(rawFiles) {
    let error = "";
    if (!rawFiles.every(isImageFile)) error = t("Only image attachments are supported.");
    else if (rawFiles.length > MAX_SCAN_PHOTOS) {
      error = t("scan.tooMany", { max: MAX_SCAN_PHOTOS });
    }
    if (error) {
      setScan({ ...CLOSED, step: "picking", error });
      return;
    }
    const run = runRef.current;
    const files = await toDisplayableImages(rawFiles);
    if (run !== runRef.current) return;
    revokePhotos();
    urlsRef.current = files.map((file) => URL.createObjectURL(file));
    setScan({
      ...CLOSED,
      step: "preview",
      photos: files.map((file, index) => ({ file, url: urlsRef.current[index] })),
    });
  }

  // `retry` keeps the "I sent a photo" message from being added a second time.
  async function send({ retry = false } = {}) {
    const run = runRef.current;
    const { photos } = scan;
    if (!retry) dispatch(addUserMessage(t("scan.chat.userMessage")));
    setScan({ ...scan, step: "scanning", error: "" });
    try {
      const result = await scanDocument(photos.map(({ file }) => file));
      if (run !== runRef.current) return;
      if (result.kind === "document") {
        setScan({
          step: "confirm",
          photos,
          values: mergeDraft(EMPTY_DOCUMENT_VALUES, result.draft),
          error: "",
        });
      } else {
        dispatch(
          addAssistantMessage(
            t(result.kind === "unreadable" ? "scan.unreadable" : "scan.notDocument"),
          ),
        );
        reset();
      }
    } catch (err) {
      console.error("Could not scan document:", err);
      if (run !== runRef.current) return;
      setScan({
        step: "preview",
        photos,
        values: null,
        error: t("scan.failed", { error: err.message }),
      });
    }
  }

  // Throws when the save fails, so the edit form can show its own message.
  async function save(values) {
    const run = runRef.current;
    setSaving(true);
    try {
      await dispatch(saveScannedDocument(values)).unwrap();
    } finally {
      setSaving(false);
    }
    // The chat page closed (for example on sign-out) while the save ran.
    if (run !== runRef.current) return;
    dispatch(addAssistantMessage(t("scan.chat.saved", { title: values.title.trim() })));
    reset();
  }

  async function confirm() {
    setScan({ ...scan, error: "" });
    try {
      await save({ ...scan.values, images: scan.photos.map(({ file }) => file) });
    } catch (err) {
      console.error("Could not save document:", err);
      setScan((current) => ({
        ...current,
        error: t("Could not save the document. Please try again."),
      }));
    }
  }

  function cancel() {
    // Before sending there is nothing in the conversation to answer.
    if (scan.values) dispatch(addAssistantMessage(t("scan.chat.cancelled")));
    reset();
  }

  return {
    ...scan,
    saving,
    // While a photo is waiting on the user or the server, typed messages are held back.
    active: scan.step !== "closed",
    open: () => setScan({ ...CLOSED, step: "picking" }),
    edit: () => setScan({ ...scan, step: "editing", error: "" }),
    back: () => setScan({ ...scan, step: "confirm" }),
    pick,
    send,
    save,
    confirm,
    cancel,
    reset,
  };
}
