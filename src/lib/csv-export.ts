export type CsvCellValue = string | number | boolean | null | undefined;

const FORMULA_TRIGGER_REGEX = /^[\s\u0000-\u001f]*[=+\-@]/;

/** Escapes a single CSV cell per RFC 4180 while neutralizing spreadsheet formula injection triggers. */
export function serializeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) return "";
  let text = String(value);

  if (typeof value === "string" && (FORMULA_TRIGGER_REGEX.test(text) || /^[\t\r]/.test(text))) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/** Builds a formula-safe RFC 4180 CSV document using CRLF line separators. */
export function toCsvString(headers: string[], rows: CsvCellValue[][]): string {
  const headerLine = headers.map((h) => serializeCsvCell(h)).join(",");
  const rowLines = rows.map((row) => row.map((cell) => serializeCsvCell(cell)).join(","));
  return [headerLine, ...rowLines].join("\r\n") + "\r\n";
}
