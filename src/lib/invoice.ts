import { formatDate, formatDateTime } from "./format";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from "@/config/order-status";
import { categoryName, subcategoryName } from "@/config/categories";
import type { Address, Order, Payment } from "@/types";

/** The built-in PDF font has no ₹ glyph, so invoices print "Rs.". */
const rs = (n: number) => `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const addr = (a: Address) => [a.line1, a.line2, `${a.city}, ${a.state} ${a.pin}`, a.country].filter(Boolean).join("\n");

/** Generates and downloads an invoice PDF in the browser. Libraries load on demand. */
export async function downloadInvoice(order: Order, payment: Payment | undefined, storeName: string) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold").setFontSize(22).text(storeName.toUpperCase(), 40, 56);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(110).text("Custom uniforms & apparel", 40, 72);
  doc.setTextColor(20).setFontSize(18).text("TAX INVOICE", w - 40, 56, { align: "right" });
  doc.setFontSize(9).text([`Invoice: INV-${order.orderNumber}`, `Order date: ${formatDate(order.createdAt)}`, `Status: ${ORDER_STATUS_LABEL[order.status]}`], w - 40, 72, { align: "right" });

  doc.setFont("helvetica", "bold").text("Bill to", 40, 120).text("Ship to", w / 2, 120);
  doc.setFont("helvetica", "normal");
  doc.text([order.customerName, order.customerEmail, order.customerPhone, addr(order.billingAddress)].join("\n"), 40, 134);
  doc.text(addr(order.shippingAddress), w / 2, 134);

  const p = order.pricing;
  const category = order.categoryId ? `${categoryName(order.categoryId)} / ${subcategoryName(order.categoryId, order.subcategoryId)}` : "Exclusive";
  const sizes = order.sizes.map((s) => `${s.size}×${s.quantity}`).join(", ");
  autoTable(doc, {
    startY: 230,
    head: [["Item", "Details", "Qty", "Rate", "Amount"]],
    body: [
      [`${order.productName}\n${order.productCode}`, `${category}\nSizes: ${sizes}`, String(order.quantity), rs(p.tierUnitPrice), rs(p.baseAmount)],
      ...order.customization.printOptions.map((o) => [
        `${order.customization.printTypeName}`,
        o.name,
        String(order.quantity),
        rs(o.pricePerPc),
        rs(o.pricePerPc * order.quantity),
      ]),
    ],
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [38, 34, 30] },
    columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const rows: [string, string][] = [
    ["Base amount", rs(p.baseAmount)],
    ["Print charges", rs(p.printCharges)],
    ["Quantity discount", `- ${rs(p.quantityDiscount)}`],
    [`Coupon${p.couponCode ? ` (${p.couponCode})` : ""}`, `- ${rs(p.couponDiscount)}`],
    ["Taxable amount", rs(p.taxableAmount)],
    [`GST (${p.gstRate}%)`, rs(p.gst)],
  ];
  autoTable(doc, {
    startY: finalY + 16,
    margin: { left: w / 2 },
    body: rows,
    foot: [["Grand total", rs(p.total)]],
    theme: "plain",
    styles: { fontSize: 9, cellPadding: 4 },
    footStyles: { fontStyle: "bold", fontSize: 11 },
    columnStyles: { 1: { halign: "right" } },
  });

  const y2 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 30;
  if (payment) {
    doc.setFontSize(9).text(
      [`Payment: ${payment.method} · ${PAYMENT_STATUS_LABEL[payment.status]}`, `Reference: ${payment.reference}`, `Paid: ${rs(payment.amountPaid)} on ${formatDateTime(payment.transactionDate)}`],
      40,
      y2,
    );
  }
  doc.setTextColor(130).setFontSize(8).text("This is a computer-generated invoice.", 40, doc.internal.pageSize.getHeight() - 30);
  doc.save(`invoice-${order.orderNumber}.pdf`);
}
