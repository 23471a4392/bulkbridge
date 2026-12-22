import test from "node:test";
import assert from "node:assert/strict";
import {
  isPgliteBuildSkip,
  isPgliteEnabled,
  resolvePgliteDataDir,
} from "@/lib/db-config";

test("isPgliteEnabled detects USE_PGLITE=true strictly", () => {
  assert.equal(isPgliteEnabled({ USE_PGLITE: "true" }), true);
  assert.equal(isPgliteEnabled({ USE_PGLITE: "false" }), false);
  assert.equal(isPgliteEnabled({}), false);
});

test("isPgliteBuildSkip identifies Next.js production build phase", () => {
  assert.equal(isPgliteBuildSkip({ NEXT_PHASE: "phase-production-build" }), true);
  assert.equal(isPgliteBuildSkip({ NEXT_PHASE: "phase-production-server" }), false);
  assert.equal(isPgliteBuildSkip({}), false);
});

test("resolvePgliteDataDir falls back to ./.pgdata and strips control characters", () => {
  assert.equal(resolvePgliteDataDir({}), "./.pgdata");
  assert.equal(resolvePgliteDataDir({ PGLITE_DATA_DIR: "   " }), "./.pgdata");
  assert.equal(resolvePgliteDataDir({ PGLITE_DATA_DIR: "memory://\r\n" }), "memory://");
  assert.equal(
    resolvePgliteDataDir({ PGLITE_DATA_DIR: "  ./custom-pgdata  " }),
    "./custom-pgdata"
  );
});
