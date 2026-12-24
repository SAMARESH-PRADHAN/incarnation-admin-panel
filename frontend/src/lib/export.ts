import type { Cell, FillPattern } from "exceljs";

export type Row = Record<string, string | number | Date | null | undefined>;
export type ExcelColumn = { key: string; format?: string; summary?: "sum" | "average" | "none" };
export type ExcelSheet = { name: string; rows: Row[]; columns?: ExcelColumn[]; context?: string };

const THEME = {
  header: "FF1E293B", paper: "FFFFFFFF", stripe: "FFF8FAFC", ink: "FF1E293B", border: "FFCBD5E1",
  total: "FFE2E8F0", green: ["FFDCFCE7", "FF15803D"], amber: ["FFFEF3C7", "FFB45309"],
  blue: ["FFDBEAFE", "FF1D4ED8"], red: ["FFFEE2E2", "FFB91C1C"],
} as const;
const MONEY = '"₹" #,##0.00;("₹" #,##0.00);"₹" –';
const fill = (color: string): FillPattern => ({ type: "pattern", pattern: "solid", fgColor: { argb: color } });
const normalize = (value: string) => value.replace(/_/g, " ").trim().toLowerCase();

function statusColors(value: string) {
  const s = normalize(value);
  if (["delivered", "paid", "active", "approved"].includes(s)) return THEME.green;
  if (["placed", "order placed", "confirmed", "packed", "pending", "in progress", "partially paid", "scheduled"].includes(s)) return THEME.amber;
  if (["shipped", "out for delivery"].includes(s)) return THEME.blue;
  if (["failed", "overdue", "expired", "inactive", "rejected", "hidden", "exhausted", "cancelled", "refunded"].includes(s)) return THEME.red;
  return undefined;
}

function defaultFormat(key: string) {
  if (/%|percent|share/i.test(key)) return '0.0"%"';
  if (/₹|INR|amount|paid|price|revenue|spend|value|gst|discount/i.test(key) && !/type|percent|status/i.test(key)) return MONEY;
  if (/rating|average/i.test(key)) return "0.0";
  if (/percent|share/i.test(key)) return '0.0"%"';
  return "#,##0;(#,##0);–";
}

function defaultSummary(key: string): ExcelColumn["summary"] {
  if (/average|rating/i.test(key)) return "average";
  if (/price|%|percent|share|limit|minimum|maximum|cap|gsm|discount value/i.test(key)) return "none";
  return /₹|INR|amount|paid|revenue|spend|value|orders|units|quantity|usage|transactions|count|gst|discount/i.test(key) ? "sum" : "none";
}

/** Only call from an event handler. ExcelJS stays out of SSR and initial loading. */
export async function buildExcelWorkbook(sheets: ExcelSheet[]) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Incarnation Admin Panel";
  workbook.created = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;
  const usedNames = new Set<string>();
  for (const source of sheets) {
    const base = source.name.replace(/[\\/?*\[\]:]/g, " ").trim().slice(0, 31) || "Report";
    let name = base; let suffix = 1;
    while (usedNames.has(name.toLowerCase())) { const end = ` (${suffix++})`; name = base.slice(0, 31 - end.length) + end; }
    usedNames.add(name.toLowerCase());
    const ws = workbook.addWorksheet(name);
    const columns: ExcelColumn[] = source.columns ?? [...new Set(source.rows.flatMap((r) => Object.keys(r)))].map((key) => ({ key }));
    const count = Math.max(1, columns.length);
    ws.mergeCells(1, 1, 1, count);
    ws.getCell(1, 1).value = `INCARNATION · ${source.name}`;
    ws.getRow(1).height = 32;
    ws.getCell(1, 1).font = { name: "Arial", size: 16, bold: true, color: { argb: THEME.paper } };
    ws.getCell(1, 1).fill = fill(THEME.header);
    ws.mergeCells(2, 1, 2, count);
    ws.getCell(2, 1).value = `${source.context ?? "Current filtered records"} · ${source.rows.length} records · Exported ${new Date().toLocaleString("en-IN")}`;
    ws.getCell(2, 1).font = { name: "Arial", size: 10, color: { argb: THEME.ink } };
    ws.getRow(2).height = 28;
    ws.getCell(2, 1).alignment = { wrapText: true, vertical: "middle" };
    const header = ws.getRow(4);
    header.values = columns.length ? columns.map((c) => c.key) : ["No records in this selection"];
    header.height = 30;
    header.eachCell((cell) => {
      cell.fill = fill(THEME.header);
      cell.font = { name: "Arial", size: 12, bold: true, color: { argb: THEME.paper } };
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.border = { bottom: { style: "medium", color: { argb: THEME.border } } };
    });
    source.rows.forEach((record, index) => {
      const row = ws.getRow(index + 5);
      row.values = columns.map((c) => record[c.key] ?? null);
      row.height = 30;
      row.eachCell({ includeEmpty: true }, (cell, col) => {
        cell.font = { name: "Arial", size: 11, color: { argb: THEME.ink } };
        cell.fill = fill(index % 2 === 1 ? THEME.stripe : THEME.paper);
        cell.alignment = { vertical: "middle", wrapText: true, horizontal: typeof cell.value === "number" ? "right" : "left" };
        const config = columns[col - 1];
        if (cell.value instanceof Date) cell.numFmt = "dd mmm yyyy hh:mm";
        else if (typeof cell.value === "number") cell.numFmt = config?.format ?? defaultFormat(config?.key ?? "");
        if (typeof cell.value === "string" && /status|payment|fulfilment/i.test(config?.key ?? "")) {
          const colors = statusColors(cell.value);
          if (colors) { cell.fill = fill(colors[0]); cell.font = { name: "Arial", size: 11, bold: true, color: { argb: colors[1] } }; }
        }
      });
    });
    const last = source.rows.length + 4;
    const summary = ws.getRow(last + 2);
    summary.getCell(1).value = "Totals / averages";
    columns.forEach((config, index) => {
      const numbers = source.rows.map((r) => r[config.key]).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
      const mode = config.summary ?? defaultSummary(config.key);
      if (!numbers.length || mode === "none" || index === 0) return;
      const cell = summary.getCell(index + 1);
      const letter = ws.getColumn(index + 1).letter;
      const result = numbers.reduce((s, n) => s + n, 0) / (mode === "average" ? numbers.length : 1);
      cell.value = { formula: `${mode === "average" ? "AVERAGE" : "SUM"}(${letter}5:${letter}${last})`, result };
      cell.numFmt = config.format ?? defaultFormat(config.key);
      cell.note = mode === "average" ? "Arithmetic average of the visible numeric records." : "Total of the visible numeric records.";
    });
    summary.height = 30;
    for (let i = 1; i <= count; i++) {
      const cell = summary.getCell(i);
      cell.font = { name: "Arial", size: 11, bold: true, color: { argb: THEME.ink } };
      cell.fill = fill(THEME.total);
      cell.border = { bottom: { style: "double", color: { argb: THEME.ink } } };
    }
    columns.forEach((config, index) => {
      const col = ws.getColumn(index + 1);
      let width = Math.max(config.key.length + 3, 20);
      source.rows.forEach((r) => {
        const value = r[config.key];
        const text = value instanceof Date ? "05 Dec 2026 13:27" : typeof value === "number" ? value.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : String(value ?? "");
        width = Math.max(width, ...text.split("\n").map((line) => line.length + 5));
      });
      const total = summary.getCell(index + 1).value;
      if (total && typeof total === "object" && "result" in total) width = Math.max(width, String(total.result).length + 8);
      col.width = Math.min(70, width);
    });
    // Long notes wrap instead of being cut off at a fixed row height.
    source.rows.forEach((_, index) => {
      const row = ws.getRow(index + 5); let lines = 1;
      row.eachCell((cell: Cell, col) => { const width = ws.getColumn(col).width ?? 20; lines = Math.max(lines, ...String(cell.value ?? "").split("\n").map((line) => Math.ceil(line.length / Math.max(1, width - 4)))); });
      row.height = Math.max(30, lines * 16 + 12);
    });
    if (columns.length && source.rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: columns.length } };
    ws.views = [{ state: "frozen", ySplit: 4, xSplit: 1, showGridLines: false }];
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:4" };
  }
  return workbook;
}

/** Prepare first; delivery is handled by ExportButton to retain touch-device activation. */
export async function exportToExcel(filename: string, sheets: ExcelSheet[]) {
  const workbook = await buildExcelWorkbook(sheets);
  const bytes = await workbook.xlsx.writeBuffer();
  return new File([new Uint8Array(bytes)], `${filename.replace(/\.xlsx$/i, "")}.xlsx`, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
