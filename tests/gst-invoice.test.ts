import test from "node:test";
import assert from "node:assert/strict";
import {
  amountInWordsInr,
  computeGstTaxSplit,
  extractStateCodeFromGstin,
  isInterstateSupply,
} from "@/lib/gst-invoice";

test("extractStateCodeFromGstin extracts two-digit state prefix or returns null", () => {
  assert.equal(extractStateCodeFromGstin(" 27aabcn1234k1z5 "), "27");
  assert.equal(extractStateCodeFromGstin("BADGSTIN"), null);
  assert.equal(extractStateCodeFromGstin(null), null);
});

test("isInterstateSupply compares GSTIN state codes first and falls back to state names", () => {
  assert.equal(
    isInterstateSupply({
      sellerGstin: "27AABCN1234K1Z5",
      buyerGstin: "29AAECS8821M1ZQ",
      sellerState: "Maharashtra",
      buyerState: "Maharashtra",
    }),
    true
  );

  assert.equal(
    isInterstateSupply({
      sellerGstin: "27AABCN1234K1Z5",
      buyerGstin: "27AAJCD1122F1Z8",
    }),
    false
  );

  assert.equal(
    isInterstateSupply({
      sellerState: "Gujarat",
      buyerState: "Maharashtra",
    }),
    true
  );
});

test("computeGstTaxSplit preserves exact sum across CGST+SGST odd-paise splits and IGST", () => {
  const intra = computeGstTaxSplit(10.01, false);
  assert.equal(intra.mode, "CGST_SGST");
  assert.equal(intra.cgst, 5.01);
  assert.equal(intra.sgst, 5);
  assert.equal(intra.cgst + intra.sgst, 10.01);

  const inter = computeGstTaxSplit(540.25, true);
  assert.deepEqual(inter, {
    mode: "IGST",
    cgst: 0,
    sgst: 0,
    igst: 540.25,
    totalTax: 540.25,
  });
});

test("amountInWordsInr converts Indian Rupees and Paise clearly", () => {
  assert.equal(amountInWordsInr(0), "Zero Rupees Only");
  assert.equal(amountInWordsInr(125430), "One Lakh Twenty Five Thousand Four Hundred Thirty Rupees Only");
  assert.equal(amountInWordsInr(1019.5), "One Thousand Nineteen Rupees and Fifty Paise Only");
});
