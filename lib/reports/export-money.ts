import { formatCurrency, getCurrencyDisplay, toDisplayAmount } from "@/lib/utils";
import type { LibraryTable } from "@/lib/reports/fetch-library-report";

/** Currency code exports are written in (matches what the screen shows). */
export function exportCurrencyCode(): string {
  return getCurrencyDisplay().code;
}

/** Header label for a money column, e.g. "Revenue (SOS)". */
export function moneyHeader(label: string): string {
  return `${label} (${exportCurrencyCode()})`;
}

function isMoneyCell(table: LibraryTable, rowIdx: number, colIdx: number): boolean {
  if (table.moneyColumns?.includes(colIdx)) return true;
  // Metric/Value tables: the value sits in column 1.
  return colIdx === 1 && (table.moneyRows?.includes(rowIdx) ?? false);
}

/** Table cells formatted for a PDF (money as "SOS 12,000" / "$4.50"). */
export function libraryTableForPdf(table: LibraryTable): string[][] {
  return table.rows.map((row, r) =>
    row.map((cell, c) =>
      typeof cell === "number" && isMoneyCell(table, r, c) ? formatCurrency(cell) : String(cell)
    )
  );
}

/**
 * Table for a spreadsheet/CSV: money converted to the display currency as plain
 * numbers, with the currency named in the column header or row label.
 */
export function libraryTableForSheet(table: LibraryTable): {
  headers: string[];
  rows: (string | number)[][];
} {
  const headers = table.headers.map((h, c) =>
    table.moneyColumns?.includes(c) ? moneyHeader(h) : h
  );
  const rows = table.rows.map((row, r) =>
    row.map((cell, c) => {
      if (c === 0 && table.moneyRows?.includes(r) && typeof row[1] === "number") {
        return moneyHeader(String(cell));
      }
      return typeof cell === "number" && isMoneyCell(table, r, c) ? toDisplayAmount(cell) : cell;
    })
  );
  return { headers, rows };
}
