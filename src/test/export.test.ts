import { describe, expect, it } from "vitest";
import { buildExcelWorkbook, exportToExcel } from "@/lib/export";
import { productExportRow } from "@/components/products/product-kind";
import { buildSeedData } from "@/data/seed";

describe("Excel analysis data", () => {
  it("keeps INR amounts numeric and calculates totals from the selected records", async () => {
    const wb = await buildExcelWorkbook([{ name: "Payments", rows: [
      { Reference: "pay_1", "Amount (₹)": 651, "Paid (₹)": 591, Orders: 2 },
      { Reference: "pay_2", "Amount (₹)": 450, "Paid (₹)": 0, Orders: 3 },
    ] }]);
    const ws = wb.getWorksheet("Payments");
    if (!ws) throw new Error("Missing Payments sheet");
    expect(ws.getCell("B5").value).toBe(651);
    expect(ws.getCell("B8").value).toEqual({ formula: "SUM(B5:B6)", result: 1101 });
    expect(ws.getCell("C8").value).toEqual({ formula: "SUM(C5:C6)", result: 591 });
    expect(ws.getCell("D8").value).toEqual({ formula: "SUM(D5:D6)", result: 5 });
  });
  it("averages ratings rather than adding them and never totals prices or coupon limits", async () => {
    const wb = await buildExcelWorkbook([{ name: "Analysis", rows: [
      { Name: "One", Rating: 5, "Base price (₹)": 651, "Usage limit": 100 },
      { Name: "Two", Rating: 3, "Base price (₹)": 591, "Usage limit": 200 },
    ] }]);
    const ws = wb.getWorksheet("Analysis");
    if (!ws) throw new Error("Missing Analysis sheet");
    expect(ws.getCell("B8").value).toEqual({ formula: "AVERAGE(B5:B6)", result: 4 });
    expect(ws.getCell("C8").value).toBeNull();
    expect(ws.getCell("D8").value).toBeNull();
  });
  it("keeps phone numbers and formula-like customer text literal in the workbook", async () => {
    const wb = await buildExcelWorkbook([{ name: "Customers", rows: [{ Name: '=HYPERLINK("unsafe")', Phone: "09876543210" }] }]);
    const ws = wb.getWorksheet("Customers");
    expect(ws?.getCell("A5").value).toBe('=HYPERLINK("unsafe")');
    expect(ws?.getCell("B5").value).toBe("09876543210");
  });
  it("exports empty and duplicate-named sheets without invalid average formulas", async () => {
    const wb = await buildExcelWorkbook([{ name: "Reviews", rows: [] }, { name: "Reviews", rows: [{ Product: "Scrub", Rating: 0 }] }]);
    expect(wb.worksheets.map((s) => s.name)).toEqual(["Reviews", "Reviews (1)"]);
    expect(wb.worksheets[0]?.getCell("B6").value).toBeNull();
    expect(wb.worksheets[1]?.getCell("B7").formula).toBe("AVERAGE(B5:B5)");
    expect(wb.worksheets[1]?.getCell("B7").result).toBe(0);
  });
  it("exports existing product prices unchanged without inventing inventory", () => {
    const product = buildSeedData(new Date("2026-12-05T07:57:00Z")).products[0];
    if (!product) throw new Error("Missing product");
    const row = productExportRow(product);
    expect(row['SKU']).toBe(product.code);
    expect(row['Price (₹)']).toBe(product.price);
    expect(row['Stock status']).toBe("Not tracked");
    expect(row['Featured']).toBe("Not tracked");
  });
  it("prepares a valid XLSX file without initiating download or changing browser storage", async () => {
    const before = { ...localStorage };
    const file = await exportToExcel("analysis", [{ name: "Sales", rows: [{ Order: "ORD-1", "Total (₹)": 651 }] }]);
    expect(file.name).toBe("analysis.xlsx");
    expect(file.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(file.size).toBeGreaterThan(1000);
    expect({ ...localStorage }).toEqual(before);
  });
});