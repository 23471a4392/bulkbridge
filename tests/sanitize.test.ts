import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, safeDownloadFilename } from "@/lib/sanitize";

test("escapeHtml escapes all five HTML special characters and handles nullish inputs", () => {
  assert.equal(escapeHtml(null), "");
  assert.equal(escapeHtml(undefined), "");
  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;"
  );
});

test("safeDownloadFilename removes CRLF, quotes, and path traversal characters", () => {
  assert.equal(safeDownloadFilename("invoice-BB-2026-10001.html"), "invoice-BB-2026-10001.html");
  assert.equal(safeDownloadFilename('../../bad"\r\nfile?.html'), "..-..-bad-file-.html");
  assert.equal(safeDownloadFilename("///"), "download");
});
