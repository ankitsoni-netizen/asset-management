const MAX_EDGE = 1600;
const QUALITY = 0.82;
const SKIP_UNDER_BYTES = 350_000;

function renamed(file: File, name: string) {
  if (file.name === name) return file;
  return new File([file], name, { type: file.type || "image/jpeg", lastModified: file.lastModified || Date.now() });
}

export async function prepareInventoryPhoto(file: File, name: string): Promise<File> {
  if (typeof document === "undefined" || file.type === "image/gif") return renamed(file, name);
  if (file.size <= SKIP_UNDER_BYTES && (file.type === "image/jpeg" || file.type === "image/jpg")) {
    return renamed(file, name);
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return renamed(file, name);
    }
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (!blob || blob.size >= file.size) return renamed(file, name);
    const jpegName = name.replace(/\.(png|webp|jpe?g|gif)$/i, ".jpg");
    return new File([blob], jpegName.toLowerCase().endsWith(".jpg") ? jpegName : `${jpegName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return renamed(file, name);
  }
}
