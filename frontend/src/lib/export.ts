import type { Cell, FillPattern, Workbook } from "exceljs";
import { CHART_HEIGHT, CHART_WIDTH, drawChart, type Chart, type ChartItem } from "./export-charts.ts";

export type Row = Record<string, string | number | Date | null | undefined>;
export type ExcelColumn = { key: string; format?: string; summary?: "sum" | "average" | "none" };
export type ExcelSheet = { name: string; rows: Row[]; columns?: ExcelColumn[]; context?: string };

const THEME = {
  paper: "FFFFFFFF", ink: "FF1E293B", border: "FFCBD5E1",
  green: ["FFDCFCE7", "FF15803D"], amber: ["FFFEF3C7", "FFB45309"], blue: ["FFDBEAFE", "FF1D4ED8"],
  violet: ["FFEDE9FE", "FF6D28D9"], red: ["FFFEE2E2", "FFB91C1C"],
} as const;

/** Each page gets its own colour: main is the title and tab, soft is the stripe, chart is used in charts. */
type Palette = { main: string; soft: string; pale: string; chart: string };
const PALETTES: [RegExp, Palette][] = [
  [/order|sales|revenue/i, { main: "FF1D4ED8", soft: "FFDBEAFE", pale: "FFF3F8FF", chart: "#257de0" }],
  [/payment/i, { main: "FF047857", soft: "FFD1FAE5", pale: "FFF0FDF7", chart: "#00b894" }],
  [/customer/i, { main: "FF0E7490", soft: "FFCFFAFE", pale: "FFF0FCFF", chart: "#257de0" }],
  [/review/i, { main: "FFB45309", soft: "FFFEF3C7", pale: "FFFFFBEE", chart: "#f2a600" }],
  [/coupon|discount/i, { main: "FFBE185D", soft: "FFFCE7F3", pale: "FFFFF5FA", chart: "#ee7fac" }],
  [/product|exclusive/i, { main: "FF6D28D9", soft: "FFEDE9FE", pale: "FFF9F7FF", chart: "#6a4ce2" }],
  [/categor/i, { main: "FFC2410C", soft: "FFFFEDD5", pale: "FFFFF9F2", chart: "#f47230" }],
];
const DEFAULT_PALETTE: Palette = { main: "FF1E293B", soft: "FFE2E8F0", pale: "FFF8FAFC", chart: "#257de0" };
const paletteFor = (name: string) => PALETTES.find(([test]) => test.test(name))?.[1] ?? DEFAULT_PALETTE;
const RAINBOW = ["FF257DE0", "FFF47230", "FF00B894", "FFF2A600", "FFEE7FAC", "FF6A4CE2"];

const isMoney = (config: ExcelColumn) => (config.format ?? defaultFormat(config.key)) === MONEY;
/** Column headings are coloured by the kind of data below them. */
function headerColor(config: ExcelColumn, rows: Row[], palette: Palette) {
  const sample = rows.find((r) => r[config.key] != null)?.[config.key];
  if (sample instanceof Date) return "FF7C3AED";
  if (/status|payment$|fulfilment/i.test(config.key)) return "FFC2410C";
  if (typeof sample !== "number") return palette.main;
  if (/rating/i.test(config.key)) return "FFB45309";
  return isMoney(config) ? "FF047857" : "FF1D4ED8";
}

const MONEY = '"₹" #,##0.00;("₹" #,##0.00);"₹" –';
const fill = (color: string): FillPattern => ({ type: "pattern", pattern: "solid", fgColor: { argb: color } });
const normalize = (value: string) => value.replace(/_/g, " ").trim().toLowerCase();

function statusColors(value: string) {
  const s = normalize(value);
  if (["delivered", "paid", "active", "approved"].includes(s)) return THEME.green;
  if (["placed", "order placed", "pending", "in progress", "partially paid", "scheduled"].includes(s)) return THEME.amber;
  if (["confirmed", "shipped", "dispatched", "out for delivery"].includes(s)) return THEME.blue;
  if (["packed", "in production", "quality check"].includes(s)) return THEME.violet;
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
    const palette = paletteFor(source.name);
    const ws = workbook.addWorksheet(name, { properties: { tabColor: { argb: palette.main } } });
    const columns: ExcelColumn[] = source.columns ?? [...new Set(source.rows.flatMap((r) => Object.keys(r)))].map((key) => ({ key }));
    const count = Math.max(1, columns.length);
    ws.mergeCells(1, 1, 1, count);
    ws.getCell(1, 1).value = `INCARNATION · ${source.name}`;
    ws.getRow(1).height = 32;
    ws.getCell(1, 1).font = { name: "Arial", size: 16, bold: true, color: { argb: THEME.paper } };
    ws.getCell(1, 1).fill = fill(palette.main);
    ws.getCell(1, 1).alignment = { vertical: "middle", indent: 1 };
    ws.mergeCells(2, 1, 2, count);
    ws.getCell(2, 1).value = `${source.context ?? "Current filtered records"} · ${source.rows.length} records · Exported ${new Date().toLocaleString("en-IN")}`;
    ws.getCell(2, 1).font = { name: "Arial", size: 10, color: { argb: THEME.ink } };
    ws.getCell(2, 1).fill = fill(palette.soft);
    ws.getRow(2).height = 28;
    ws.getCell(2, 1).alignment = { wrapText: true, vertical: "middle", indent: 1 };
    ws.getRow(3).height = 6;
    for (let i = 1; i <= count; i++) ws.getCell(3, i).fill = fill(RAINBOW[(i - 1) % RAINBOW.length] ?? palette.main);
    const header = ws.getRow(4);
    header.values = columns.length ? columns.map((c) => c.key) : ["No records in this selection"];
    header.height = 30;
    header.eachCell((cell, col) => {
      const config = columns[col - 1];
      cell.fill = fill(config ? headerColor(config, source.rows, palette) : palette.main);
      cell.font = { name: "Arial", size: 12, bold: true, color: { argb: THEME.paper } };
      cell.alignment = { vertical: "middle", wrapText: true, indent: 1, horizontal: typeof source.rows[0]?.[columns[col - 1]?.key ?? ""] === "number" ? "right" : "left" };
      cell.border = { bottom: { style: "medium", color: { argb: THEME.border } } };
    });
    source.rows.forEach((record, index) => {
      const row = ws.getRow(index + 5);
      row.values = columns.map((c) => record[c.key] ?? null);
      row.height = 30;
      row.eachCell({ includeEmpty: true }, (cell, col) => {
        cell.font = { name: "Arial", size: 11, bold: col === 1, color: { argb: col === 1 ? palette.main : THEME.ink } };
        cell.fill = fill(index % 2 === 1 ? palette.pale : THEME.paper);
        cell.border = { bottom: { style: "hair", color: { argb: THEME.border } } };
        cell.alignment = { vertical: "middle", wrapText: true, indent: 1, horizontal: typeof cell.value === "number" ? "right" : "left" };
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
    // Heat map: the bigger the number, the stronger the colour. Excel updates it when a value changes.
    columns.forEach((config, index) => {
      const numbers = source.rows.map((r) => r[config.key]).filter((v): v is number => typeof v === "number");
      if (numbers.length < 2 || numbers.some((n) => n < 0) || Math.max(...numbers) === 0) return;
      const letter = ws.getColumn(index + 1).letter;
      const color = /rating/i.test(config.key) ? "FFFCD34D" : isMoney(config) ? "FF86EFAC" : "FF93C5FD";
      ws.addConditionalFormatting({
        ref: `${letter}5:${letter}${last}`,
        rules: [{ type: "colorScale", priority: 1, cfvo: [{ type: "num", value: 0 }, { type: "max" }], color: [{ argb: THEME.paper }, { argb: color }] }],
      });
    });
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
      cell.fill = fill(palette.soft);
      cell.border = { top: { style: "medium", color: { argb: palette.main } }, bottom: { style: "double", color: { argb: palette.main } } };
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
      row.eachCell((cell: Cell, col) => { const width = ws.getColumn(col).width ?? 20; if (cell.value instanceof Date) return; lines = Math.max(lines, ...String(cell.value ?? "").split("\n").map((line) => Math.ceil(line.length / Math.max(1, width - 4)))); });
      row.height = Math.max(30, lines * 16 + 12);
    });
    if (columns.length && source.rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: columns.length } };
    ws.views = [{ state: "frozen", ySplit: 4, xSplit: 1, showGridLines: false }];
    ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:4" };
  }
  return workbook;
}

/* ------------------------------------------------------------------ */
/* The "Analytics" sheet: number cards and charts for every table.     */
/* ------------------------------------------------------------------ */
type Card = { label: string; value: number; formula?: string; format: string };
const CARD_COLORS = [
  ["FFDBEAFE", "FF1D4ED8"], ["FFD1FAE5", "FF047857"], ["FFFFEDD5", "FFC2410C"], ["FFEDE9FE", "FF6D28D9"],
] as const;
const periodLabel = (value: string) => {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3] ?? 1));
  return date.toLocaleDateString("en-IN", match[3] ? { day: "numeric", month: "short" } : { month: "short", year: "2-digit" });
};
const text = (value: Row[string]) => (value == null || value instanceof Date ? "" : String(value).trim());

function group(rows: Row[], key: string, metric?: string): ChartItem[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const label = text(row[key]);
    if (!label || label === "—") continue;
    const value = metric ? row[metric] : 1;
    totals.set(label, (totals.get(label) ?? 0) + (typeof value === "number" ? value : 0));
  }
  return [...totals].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

/** Keeps the biggest five and joins the rest, so a chart stays easy to read. */
function topFive(items: ChartItem[], keep = 6) {
  if (items.length <= keep) return items;
  return [...items.slice(0, 5), { label: "Other", value: items.slice(5).reduce((s, i) => s + i.value, 0) }];
}

/** Daily totals for up to a month of records, otherwise monthly totals. Empty days and months stay visible. */
function trend(rows: Row[], key: string, metric?: string): { items: ChartItem[]; monthly: boolean } {
  const dated = rows.flatMap((r) => { const d = r[key]; return d instanceof Date && !Number.isNaN(d.getTime()) ? [{ d, r }] : []; });
  if (!dated.length) return { items: [], monthly: false };
  const times = dated.map(({ d }) => d.getTime());
  const start = new Date(Math.min(...times)); const end = new Date(Math.max(...times));
  const monthly = end.getTime() - start.getTime() > 31 * 86400000;
  const id = (d: Date) => (monthly ? `${d.getFullYear()}-${d.getMonth()}` : d.toDateString());
  const buckets = new Map<string, ChartItem>();
  const cursor = monthly ? new Date(start.getFullYear(), start.getMonth(), 1) : new Date(start.getFullYear(), start.getMonth(), start.getDate());
  while (cursor <= end) {
    buckets.set(id(cursor), { label: cursor.toLocaleDateString("en-IN", monthly ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" }), value: 0 });
    if (monthly) cursor.setMonth(cursor.getMonth() + 1); else cursor.setDate(cursor.getDate() + 1);
  }
  for (const { d, r } of dated) {
    const bucket = buckets.get(id(d)); const value = metric ? r[metric] : 1;
    if (bucket && typeof value === "number") bucket.value += value;
  }
  return { items: [...buckets.values()].slice(-31), monthly };
}

/** The same status always has the same colour, in every chart. */
const STATUS_CHART_COLORS: Record<string, string> = {
  delivered: "#00b894", paid: "#00b894", active: "#00b894", approved: "#00b894", completed: "#00b894",
  "order placed": "#f2a600", placed: "#f2a600", pending: "#f2a600", scheduled: "#f2a600",
  confirmed: "#257de0", partial: "#257de0", "partially paid": "#257de0",
  "in production": "#6a4ce2", packed: "#6a4ce2", refunded: "#6a4ce2",
  "quality check": "#ee7fac", shipped: "#ee7fac",
  dispatched: "#f47230", "out for delivery": "#f47230",
  cancelled: "#ec4647", failed: "#ec4647", rejected: "#ec4647", expired: "#ec4647", inactive: "#ec4647",
};
const PLURAL: Record<string, string> = { Name: "customers", "Product Name": "products", Code: "coupons", Category: "categories", Subcategory: "subcategories" };
const plural = (key: string) => PLURAL[key] ?? `${key.toLowerCase()}s`;

function analyse(source: ExcelSheet, sheetName: string, maxCharts: number): { cards: Card[]; charts: Chart[] } {
  const { rows } = source; const first = rows[0];
  const columns: ExcelColumn[] = source.columns ?? [...new Set(rows.flatMap((r) => Object.keys(r)))].map((key) => ({ key }));
  if (!first) return { cards: [], charts: [] };
  const color = paletteFor(source.name).chart;

  // A list of single numbers, such as the Executive Summary, becomes one card for each number.
  if (columns[0]?.key === "Metric") {
    const cards = rows.flatMap((row, i) => {
      const index = columns.findIndex((c) => typeof row[c.key] === "number"); const config = columns[index];
      if (!config) return [];
      const letter = String.fromCharCode(65 + index);
      return [{ label: text(row["Metric"]), value: row[config.key] as number, formula: `'${sheetName}'!${letter}${i + 5}`, format: config.format ?? defaultFormat(config.key) }];
    });
    return { cards, charts: [] };
  }

  const numeric = columns.map((config, index) => ({ config, index, mode: config.summary ?? defaultSummary(config.key) }))
    .filter(({ config, index, mode }) => index > 0 && mode !== "none" && rows.some((r) => typeof r[config.key] === "number"));
  const rank = (key: string) => (/total \(|revenue|spend|lifetime|^amount/i.test(key) ? 0 : /paid|coupon discount/i.test(key) ? 1 : /quantity|units|rating|^orders|total orders|usage/i.test(key) ? 2 : 3);
  const important = [...numeric].sort((a, b) => rank(a.config.key) - rank(b.config.key));
  // "Records" is useful for lists, not for tables that are already grouped by day, status or category.
  const grouped = /^(Period|Status|Category|Subcategory)$/.test(columns[0]?.key ?? "");
  const cards: Card[] = grouped ? [] : [{ label: "Records", value: rows.length, format: "#,##0" }];
  for (const { config, index, mode } of important.slice(0, 3)) {
    const numbers = rows.map((r) => r[config.key]).filter((v): v is number => typeof v === "number");
    const sum = numbers.reduce((s, n) => s + n, 0);
    let letter = ""; for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) letter = String.fromCharCode(65 + ((n - 1) % 26)) + letter;
    cards.push({ label: mode === "average" && !/average/i.test(config.key) ? `Average ${config.key.toLowerCase()}` : config.key, value: mode === "average" ? sum / numbers.length : sum, formula: `'${sheetName}'!${letter}${rows.length + 6}`, format: config.format ?? defaultFormat(config.key) });
  }

  const metric = important.find(({ config, mode }) => mode === "sum" && isMoney(config))?.config.key ?? important.find(({ mode }) => mode === "sum")?.config.key;
  const money = metric ? isMoney({ key: metric }) : false;
  const clean = (key: string) => key.replace(/\s*\((₹|INR|%)\)/i, "");
  const charts: Chart[] = [];
  const splits = ["Status", "Rating", "Payment", "Method", "Category", "Subcategory", "Discount type", "City", "Fabric"].flatMap((key) => {
    if (!columns.some((c) => c.key === key)) return [];
    const counts = group(rows, key);
    if (counts.length === rows.length && rows.length > 2) return []; // one row each: nothing to group
    return counts.length ? [{ key, counts }] : [];
  });
  const [split, ...moreSplits] = splits.filter((s) => s.counts.length > 1).concat(splits.filter((s) => s.counts.length === 1));
  const addSplit = ({ key, counts }: { key: string; counts: ChartItem[] }) => {
    const items = key === "Rating" ? counts.map((i) => ({ ...i, label: `${i.label} star${i.label === "1" ? "" : "s"}` })) : counts;
    const isStatus = key === "Status" || key === "Payment";
    const nice = items.map((i) => ({ ...i, label: i.label.charAt(0).toUpperCase() + i.label.slice(1), ...(isStatus ? { color: STATUS_CHART_COLORS[i.label.toLowerCase().replace(/_/g, " ")] } : {}) }));
    charts.push({ kind: "donut", title: `${source.name} by ${key.toLowerCase()}`, color, items: topFive(nice, isStatus ? 8 : 6) });
  };
  if (split) addSplit(split);

  const nameKey = ["Product", "Product Name", "Customer", "Name", "Category", "Subcategory", "Coupon", "Code", "Status"].find((key) => columns.some((c) => c.key === key) && key !== split?.key);
  if (nameKey && metric) {
    const top = group(rows, nameKey, metric).filter((i) => i.value > 0).slice(0, nameKey === "Status" ? 8 : 6);
    if (top.length) charts.push({ kind: "bars", title: nameKey === "Status" ? `${clean(metric)} by status` : `Top ${plural(nameKey)} by ${clean(metric).toLowerCase()}`, color, items: top, money });
  } else if (nameKey) {
    const price = columns.find((c) => /final price|^price/i.test(c.key))?.key;
    const top = price ? group(rows, nameKey, price).filter((i) => i.value > 0).slice(0, 6) : [];
    if (price && top.length) charts.push({ kind: "bars", title: `${plural(nameKey).replace(/^./, (c) => c.toUpperCase())} with the highest ${clean(price).toLowerCase()}`, color, items: top, money: true });
  }

  const period = columns.find((c) => c.key === "Period");
  const dateKey = columns.find((c) => rows.some((r) => r[c.key] instanceof Date))?.key;
  if (period && metric) charts.push({ kind: "columns", title: `${clean(metric)} by period`, color, items: rows.slice(-31).map((r) => ({ label: periodLabel(text(r["Period"])), value: Number(r[metric] ?? 0) })), money });
  else if (dateKey && !/valid|expiry/i.test(dateKey)) {
    const { items, monthly } = trend(rows, dateKey, metric);
    if (items.length) charts.push({ kind: "columns", title: `${metric ? clean(metric) : source.name} by ${monthly ? "month" : "day"}`, color, items, money });
  }
  moreSplits.filter((s) => s.counts.length > 1).forEach(addSplit);
  return { cards, charts: charts.slice(0, maxCharts) };
}

/** Points that fit on one printed A4 page at 52% size. */
const PRINT_HEIGHT = 1400;

/** Adds the Analytics sheet in front of the tables. */
function addAnalytics(workbook: Workbook, sheets: ExcelSheet[]) {
  const names = workbook.worksheets.map((ws) => ws.name);
  const filled = sheets.map((source, i) => ({ source, name: names[i] ?? source.name })).filter(({ source }) => source.rows.length);
  if (!filled.length || names.some((n) => n.toLowerCase() === "analytics")) return;
  const ws = workbook.addWorksheet("Analytics", { properties: { tabColor: { argb: "FFF2A600" } } });
  for (let i = 1; i <= 12; i++) ws.getColumn(i).width = 14.3;
  const banner = (row: number, value: string, color: string, size: number, height: number) => {
    ws.mergeCells(row, 1, row, 12);
    const cell = ws.getCell(row, 1);
    cell.value = value; cell.fill = fill(color);
    cell.font = { name: "Arial", size, bold: true, color: { argb: THEME.paper } };
    cell.alignment = { vertical: "middle", indent: 1 };
    ws.getRow(row).height = height;
  };
  banner(1, "INCARNATION · Analytics", "FF1E293B", 20, 42);
  for (let i = 1; i <= 12; i++) ws.getCell(2, i).fill = fill(RAINBOW[(i - 1) % RAINBOW.length] ?? DEFAULT_PALETTE.main);
  ws.getRow(2).height = 6;
  ws.mergeCells(3, 1, 3, 12);
  ws.getCell(3, 1).value = `${filled[0]?.source.context ?? "Current filtered records"} · Exported ${new Date().toLocaleString("en-IN")}`;
  ws.getCell(3, 1).font = { name: "Arial", size: 10, color: { argb: "FF64748B" } };
  ws.getCell(3, 1).alignment = { vertical: "middle", indent: 1 };
  ws.getRow(3).height = 22;

  let row = 5;
  let printed = 75;
  for (const { source, name } of filled) {
    const { cards, charts } = analyse(source, name.replace(/'/g, "''"), filled.length > 1 ? 2 : 4);
    if (!cards.some((card) => card.value !== 0)) continue;
    // When printing many sections, start a new page rather than cut a chart in half.
    const height = 90 + Math.ceil(cards.length / 4) * 71 + Math.ceil(charts.length / 2) * 240;
    if (filled.length > 1 && printed && printed + height > PRINT_HEIGHT) { ws.getRow(row - 1).addPageBreak(); printed = 0; }
    printed += height;
    banner(row, source.name, paletteFor(source.name).main, 14, 28);
    row += 2;
    for (let start = 0; start < cards.length; start += 4) {
      cards.slice(start, start + 4).forEach((card, i) => {
        const [soft, dark] = CARD_COLORS[i] ?? CARD_COLORS[0]; const col = i * 3 + 1;
        ws.mergeCells(row, col, row, col + 2); ws.mergeCells(row + 1, col, row + 1, col + 2);
        const label = ws.getCell(row, col); const value = ws.getCell(row + 1, col);
        label.value = card.label;
        label.font = { name: "Arial", size: 10, bold: true, color: { argb: dark } };
        value.value = card.formula ? { formula: card.formula, result: card.value } : card.value;
        value.numFmt = card.format;
        value.font = { name: "Arial", size: 20, bold: true, color: { argb: dark } };
        for (const cell of [label, value]) { cell.fill = fill(soft); cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 }; }
        // A white line on the right keeps the cards apart.
        for (const r of [row, row + 1]) for (let c = col; c < col + 3; c++) ws.getCell(r, c).border = { left: { style: "thick", color: { argb: c === col ? dark : soft } } };
      });
      ws.getRow(row).height = 22; ws.getRow(row + 1).height = 34;
      row += 3;
    }
    const pictures = charts.flatMap((chart) => { const png = drawChart(chart); return png ? [png] : []; });
    const rowsPerChart = Math.ceil(CHART_HEIGHT / 20) + 1;
    pictures.forEach((base64, i) => {
      const id = workbook.addImage({ base64, extension: "png" });
      ws.addImage(id, { tl: { col: (i % 2) * 6, row: row - 1 + Math.floor(i / 2) * rowsPerChart }, ext: { width: CHART_WIDTH, height: CHART_HEIGHT } });
    });
    const used = Math.ceil(pictures.length / 2) * rowsPerChart;
    for (let r = row; r < row + used; r++) ws.getRow(r).height = 15;
    row += used + 1;
  }
  ws.views = [{ state: "normal", showGridLines: false }];
  const margins = { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 };
  ws.pageSetup = filled.length > 1
    ? { orientation: "portrait", paperSize: 9, scale: 52, margins }
    : { orientation: "portrait", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1, margins };
  // Show Analytics as the first tab.
  workbook.worksheets.forEach((sheet) => { (sheet as unknown as { orderNo: number }).orderNo = sheet === ws ? 0 : sheet.id; });
  workbook.views = [{ x: 0, y: 0, width: 20000, height: 14000, firstSheet: 0, activeTab: 0, visibility: "visible" }];
}

/** Prepare first; delivery is handled by ExportButton to retain touch-device activation. */
export async function exportToExcel(filename: string, sheets: ExcelSheet[]) {
  const workbook = await buildExcelWorkbook(sheets);
  addAnalytics(workbook, sheets);
  const bytes = await workbook.xlsx.writeBuffer();
  return new File([new Uint8Array(bytes)], `${filename.replace(/\.xlsx$/i, "")}.xlsx`, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
