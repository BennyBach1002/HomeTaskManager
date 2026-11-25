import { convertHeicToJpeg, isHeicFile } from "./heic.js";

const LONG_SIDE = 1800;
// Three images this size stay under the request limit of /api/ScanDocument.
const MAX_DATA_CHARS = 1_200_000;
const QUALITIES = [0.8, 0.6, 0.4];

export const isImageFile = (file) => file.type.startsWith("image/") || isHeicFile(file);

// Returns files browsers can show. A HEIC photo that cannot be converted is kept as it is.
export async function toDisplayableImages(files) {
  const images = [];
  for (const file of files) {
    if (!isHeicFile(file)) {
      images.push(file);
      continue;
    }
    try {
      images.push(await convertHeicToJpeg(file));
    } catch (err) {
      console.error("HEIC conversion failed:", err);
      images.push(file);
    }
  }
  return images;
}

// A smaller JPEG copy to send for reading. Redrawing also drops the photo's location data.
export async function toScanImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, LONG_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  // JPEG has no transparency, which would otherwise turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of QUALITIES) {
    const data = canvas.toDataURL("image/jpeg", quality).split(",")[1];
    if (data.length <= MAX_DATA_CHARS || quality === QUALITIES.at(-1)) {
      return { mediaType: "image/jpeg", data };
    }
  }
}
