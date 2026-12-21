import { requireRole, ApiError, ok, wrap } from "@/lib/api";
import { validateImagePayload } from "@/lib/upload-guard";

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

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateImagePayload({
    name: file.name,
    type: file.type,
    bytes: buffer,
  });
  if (!validation.ok) {
    throw new ApiError(validation.message, validation.status);
  }

  const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;

  return ok({
    url: dataUrl,
    size: file.size,
    type: file.type,
    name: validation.safeName,
  });
});
