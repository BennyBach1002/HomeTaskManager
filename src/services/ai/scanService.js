// Photo scanning backend: talks to /api/ScanDocument, which keeps the Claude API key on
// the server.

import { i18n } from "../../i18n.js";
import { auth } from "../firebase/client";
import { toScanImage } from "../images/prepareForScan.js";

export const MAX_SCAN_PHOTOS = 3;

// Resolves to { kind: "not_document" | "unreadable" } or { kind: "document", draft }.
export async function scanDocument(files) {
  const images = [];
  for (const file of files) images.push(await toScanImage(file));

  const idToken = await auth.currentUser?.getIdToken();
  const response = await fetch("/api/ScanDocument", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(idToken && { Authorization: `Bearer ${idToken}` }),
    },
    body: JSON.stringify({ images }),
  });
  const data = await response.json().catch(() => null);
  if (data?.code === "scan-refused") throw new Error(i18n.t("scan.refused"));
  if (!response.ok || !data) {
    throw new Error(data?.error ?? `/api/ScanDocument answered HTTP ${response.status}.`);
  }
  return data;
}
