import heic2any from "heic2any";

export function isHeicFile(file) {
  const name = file.name.toLowerCase();
  return (
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

// Returns a JPEG copy of a HEIC/HEIF file. Throws when the conversion fails.
export async function convertHeicToJpeg(file) {
  const converted = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality: 0.8,
  });
  const blob = Array.isArray(converted) ? converted[0] : converted;

  return new File([blob], file.name.replace(/\.(heic|heif)$/i, ".jpg"), {
    type: "image/jpeg",
  });
}
