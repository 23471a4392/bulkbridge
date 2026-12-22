import test from "node:test";
import assert from "node:assert/strict";
import { carrierTrackingUrl, orderStepProgress } from "@/lib/order-timeline";

test("carrierTrackingUrl builds HTTPS URLs for supported carriers and rejects unsafe tracking IDs", () => {
  assert.equal(
    carrierTrackingUrl("Blue Dart", "BD77889900"),
    "https://www.bluedart.com/tracking?trackNo=BD77889900"
  );
  assert.equal(
    carrierTrackingUrl("Delhivery Surface", "DLV-998811"),
    "https://www.delhivery.com/track-v2/package/DLV-998811"
  );
  assert.equal(carrierTrackingUrl("Unknown Local Courier", "TRK12345"), null);
  assert.equal(carrierTrackingUrl("Blue Dart", "javascript:alert(1)"), null);
  assert.equal(carrierTrackingUrl("DHL", "12"), null);
});

test("orderStepProgress computes step index, progress percentage, and terminal flags", () => {
  assert.deepEqual(orderStepProgress("pending"), {
    stepIndex: 0,
    percent: 20,
    terminal: false,
    cancelledOrRejected: false,
  });
  assert.deepEqual(orderStepProgress("shipped"), {
    stepIndex: 3,
    percent: 80,
    terminal: false,
    cancelledOrRejected: false,
  });
  assert.deepEqual(orderStepProgress("delivered"), {
    stepIndex: 4,
    percent: 100,
    terminal: true,
    cancelledOrRejected: false,
  });
  assert.deepEqual(orderStepProgress("rejected"), {
    stepIndex: -1,
    percent: 0,
    terminal: true,
    cancelledOrRejected: true,
  });
});
