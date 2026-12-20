/** Vercel rejects request bodies over 4.5 MB; leave room for the form around it. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_SIDE = 2000;

/** The photo as it is, or a smaller WebP copy when it is too big to send. */
export async function shrinkImage(file: File): Promise<File> {
  // A canvas would keep only the first frame of an animation.
  if (file.size <= MAX_UPLOAD_BYTES || file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.88),
  );
  if (!blob || blob.size >= file.size) return file;
  // Safari cannot write WebP and answers with PNG: name the file by its real type.
  const extension = blob.type.split("/")[1];
  return new File([blob], file.name.replace(/\.\w+$/, `.${extension}`), { type: blob.type });
}
