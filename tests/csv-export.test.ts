import test from "node:test";
import assert from "node:assert/strict";
import { serializeCsvCell, toCsvString } from "@/lib/csv-export";

test("serializeCsvCell guards formula injection triggers and RFC 4180 quotes special characters", () => {
  assert.equal(serializeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(serializeCsvCell("  +1+2"), "'  +1+2");
  assert.equal(serializeCsvCell("-2+3"), "'-2+3");
  assert.equal(serializeCsvCell("@SUM(A1:A2)"), "'@SUM(A1:A2)");
  assert.equal(serializeCsvCell("ACME, \"Wholesale\""), '"ACME, ""Wholesale"""');
  assert.equal(serializeCsvCell(-42), "-42");
  assert.equal(serializeCsvCell(null), "");
  assert.equal(serializeCsvCell(undefined), "");
});

test("toCsvString produces header and row lines separated by CRLF", () => {
  const csv = toCsvString(
    ["Order Number", "Counterparty", "Total"],
    [
      ["BB-2026-10001", "Kirana King, Retail", 4590],
      ["BB-2026-10002", "=EVIL()", 1200.5],
    ]
  );

  assert.equal(
    csv,
    'Order Number,Counterparty,Total\r\nBB-2026-10001,"Kirana King, Retail",4590\r\nBB-2026-10002,\'=EVIL(),1200.5\r\n'
  );
});
