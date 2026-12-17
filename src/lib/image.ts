/** Hosts such as Vercel reject request bodies over 4.5 MB. */
const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;
const MAX_EDGE_PX = 2048;

/**
 * Returns a photo small enough to upload. Small files are sent as they are;
 * large ones (typical of phone cameras) are scaled down and saved as JPEG.
 * A file the browser cannot decode is returned unchanged, so the server can
 * give its usual error.
 */
export async function shrinkImage(file: File): Promise<File> {
  if (file.size <= MAX_UPLOAD_BYTES) return file;
  try {
    const image = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const scale = Math.min(
      1,
      MAX_EDGE_PX / Math.max(image.width, image.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    // JPEG has no transparency: without this, clear pixels turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob) return file;
    const name = file.name.replace(/\.\w+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
