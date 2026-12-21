export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

/** Checks the leading binary signature (magic bytes) for supported image formats. */
export function matchesImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 4) return false;
  switch (mimeType) {
    case "image/png":
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47
      );
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/gif":
      return (
        bytes.length >= 6 &&
        bytes[0] === 0x47 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x38
      );
    case "image/webp":
      return (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    case "image/avif":
      return (
        bytes.length >= 12 &&
        bytes[4] === 0x66 &&
        bytes[5] === 0x74 &&
        bytes[6] === 0x79 &&
        bytes[7] === 0x70
      );
    default:
      return false;
  }
}

export function validateImagePayload(input: {
  name: string;
  type: string;
  bytes: Uint8Array;
  maxBytes?: number;
}): { ok: true; safeName: string } | { ok: false; status: number; message: string } {
  const maxBytes = input.maxBytes ?? MAX_IMAGE_BYTES;
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(input.type as AllowedImageMime)) {
    return {
      ok: false,
      status: 415,
      message: `Unsupported image type "${input.type}". Use JPG, PNG, WEBP, GIF or AVIF.`,
    };
  }
  if (input.bytes.length === 0) {
    return { ok: false, status: 400, message: "The uploaded file is empty." };
  }
  if (input.bytes.length > maxBytes) {
    return {
      ok: false,
      status: 413,
      message: "Image is larger than the 2 MB limit. Compress and retry.",
    };
  }
  if (!matchesImageSignature(input.bytes, input.type)) {
    return {
      ok: false,
      status: 415,
      message: "File content does not match the declared image format.",
    };
  }
  const safeName =
    input.name
      .replace(/[\r\n\0]/g, "")
      .replace(/[\\/:"*?<>|]+/g, "-")
      .trim()
      .slice(0, 120) || "upload";
  return { ok: true, safeName };
}
