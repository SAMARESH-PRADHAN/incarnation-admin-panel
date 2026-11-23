import { downloadBlob } from "./download";

export type Row = Record<string, string | number | null | undefined>;

/** Builds a real .xlsx workbook in the browser. The library is loaded on demand. */
export async function exportToExcel(filename: string, sheets: { name: string; rows: Row[] }[]) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.json_to_sheet(sheet.rows);
    const headers = Object.keys(sheet.rows[0] ?? {});
    ws["!cols"] = headers.map((h) => ({
      wch: Math.min(60, Math.max(h.length, ...sheet.rows.map((r) => String(r[h] ?? "").length)) + 2),
    }));
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  downloadBlob(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${filename}.xlsx`);
}

export function exportToCsv(filename: string, rows: Row[]) {
  const headers = Object.keys(rows[0] ?? {});
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
  downloadBlob(new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
}
