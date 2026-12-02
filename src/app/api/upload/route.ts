import { requireRole, ApiError, ok, wrap } from "@/lib/api";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB per image
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

/**
 * Accepts a multipart upload and returns a self-contained data URL that is
 * persisted with the product row, so images survive restarts without an
 * external object store.
 */
export const POST = wrap(async (req) => {
  await requireRole("manufacturer", "admin", "wholesaler", "retailer");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError("Expected a multipart/form-data upload with a `file` field.", 400);
  }

  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError("No file was uploaded.", 400);
  if (!ALLOWED.includes(file.type))
    throw new ApiError(`Unsupported image type "${file.type}". Use JPG, PNG, WEBP, GIF or AVIF.`, 415);
  if (file.size > MAX_BYTES)
    throw new ApiError("Image is larger than the 2 MB limit. Compress and retry.", 413);
  if (file.size === 0) throw new ApiError("The uploaded file is empty.", 400);

  const buffer = Buffer.from(await file.arrayBuffer());
  const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;

  return ok({
    url: dataUrl,
    size: file.size,
    type: file.type,
    name: file.name,
  });
});
