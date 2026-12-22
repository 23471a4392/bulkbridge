import test from "node:test";
import assert from "node:assert/strict";
import {
  displayEntityName,
  getInitials,
  maskGstin,
  maskPhone,
} from "@/lib/user-display";

test("getInitials derives monogram initials from single and multi-word names", () => {
  assert.equal(getInitials("Apex Precision Fasteners"), "AF");
  assert.equal(getInitials("Rohan"), "RO");
  assert.equal(getInitials("  "), "U");
  assert.equal(getInitials(null, "BB"), "BB");
});

test("displayEntityName prioritizes trimmed businessName over personal name", () => {
  assert.equal(
    displayEntityName({ businessName: "  Bharat Alloys Pvt Ltd  ", name: "Ankit" }),
    "Bharat Alloys Pvt Ltd"
  );
  assert.equal(displayEntityName({ businessName: "  ", name: "  Priya Nair " }), "Priya Nair");
  assert.equal(displayEntityName(null, "Guest Buyer"), "Guest Buyer");
});

test("maskGstin and maskPhone mask sensitive middle characters cleanly", () => {
  assert.equal(maskGstin("27aaaca1234a1z5"), "27AA********1Z5");
  assert.equal(maskGstin("  "), "");
  assert.equal(maskPhone("+91 9876543210"), "+91 ••••••3210");
  assert.equal(maskPhone("9876543210"), "••••••3210");
  assert.equal(maskPhone("12"), "**");
});
