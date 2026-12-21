import test from "node:test";
import assert from "node:assert/strict";
import { matchesImageSignature, validateImagePayload } from "@/lib/upload-guard";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

test("matchesImageSignature recognizes PNG, JPEG, and WEBP headers and rejects spoofed bytes", () => {
  assert.equal(matchesImageSignature(PNG_BYTES, "image/png"), true);
  assert.equal(matchesImageSignature(JPEG_BYTES, "image/jpeg"), true);
  assert.equal(matchesImageSignature(WEBP_BYTES, "image/webp"), true);
  assert.equal(matchesImageSignature(new TextEncoder().encode("<svg>"), "image/png"), false);
});

test("validateImagePayload enforces MIME type, empty files, max size, and safe filename", () => {
  const okRes = validateImagePayload({ name: "../hero?.png", type: "image/png", bytes: PNG_BYTES });
  assert.equal(okRes.ok, true);
  if (okRes.ok) assert.equal(okRes.safeName, "..-hero-.png");

  const emptyRes = validateImagePayload({ name: "a.png", type: "image/png", bytes: new Uint8Array(0) });
  assert.deepEqual(emptyRes, { ok: false, status: 400, message: "The uploaded file is empty." });

  const bigRes = validateImagePayload({
    name: "big.jpg",
    type: "image/jpeg",
    bytes: JPEG_BYTES,
    maxBytes: 2,
  });
  assert.equal(bigRes.ok, false);
  if (!bigRes.ok) assert.equal(bigRes.status, 413);

  const spoofRes = validateImagePayload({
    name: "fake.png",
    type: "image/png",
    bytes: JPEG_BYTES,
  });
  assert.equal(spoofRes.ok, false);
  if (!spoofRes.ok) assert.equal(spoofRes.status, 415);
});
