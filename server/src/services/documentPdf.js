import PDFDocument from "pdfkit";

const money = (paise = 0) => `INR ${(Number(paise) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value) => new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));

export function sendBusinessDocumentPdf(res, { document, settings = {}, kind = "invoice" }) {
  settings ||= {};
  const isEstimate = kind === "estimate";
  const isQuotation = kind === "quotation";
  const number = isEstimate ? document.estimateNumber : isQuotation ? document.requestNumber : document.invoiceNumber;
  const title = isEstimate ? "ESTIMATE" : isQuotation ? "QUOTATION" : "TAX INVOICE";
  const doc = new PDFDocument({ size: "A4", margin: 42, info: { Title: `${settings.shopName || "Jamadar Motors"} ${kind} ${number}`, Author: settings.shopName || "Jamadar Motors" } });
  res.status(200);
  res.type("application/pdf");
  res.attachment(`${String(number || kind).replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
  doc.pipe(res);

  const left = 42;
  const right = 553;
  doc.fillColor("#111827").font("Helvetica-Bold").fontSize(20).text(settings.shopName || "Jamadar Motors", left, 42, { width: 310 });
  doc.font("Helvetica").fontSize(9).fillColor("#4b5563");
  const shopLines = [settings.address, settings.phone, settings.email, settings.gstin ? `GSTIN: ${settings.gstin}` : ""].filter(Boolean);
  if (shopLines.length) doc.text(shopLines.join("\n"), left, 70, { width: 300, lineGap: 2 });
  doc.fillColor("#15315b").font("Helvetica-Bold").fontSize(18).text(title, 365, 42, { width: 188, align: "right" });
  doc.fillColor("#111827").fontSize(10).text(number || "", 365, 68, { width: 188, align: "right" });
  doc.font("Helvetica").fontSize(9).fillColor("#4b5563").text(`Date: ${date(isEstimate || isQuotation ? document.createdAt : document.saleDate)}`, 365, 86, { width: 188, align: "right" });
  if (document.validUntil) doc.text(`Valid until: ${date(document.validUntil)}`, 365, 101, { width: 188, align: "right" });

  const partyY = 134;
  doc.roundedRect(left, partyY, right - left, 60, 6).fill("#f3f6fb");
  doc.fillColor("#15315b").font("Helvetica-Bold").fontSize(9).text("BILL TO", left + 12, partyY + 10);
  doc.fillColor("#111827").font("Helvetica-Bold").fontSize(10).text(document.customerName || "Customer", left + 12, partyY + 25);
  doc.font("Helvetica").fontSize(9).fillColor("#4b5563").text([document.customerAddress, document.customerPhone, document.customerGstin ? `GSTIN: ${document.customerGstin}` : ""].filter(Boolean).join("   |   "), left + 12, partyY + 40, { width: right - left - 24 });

  let y = 216;
  const widths = { item: 175, hsn: 48, qty: 40, price: 72, tax: 55, total: 92 };
  const xs = { item: left + 8, hsn: 230, qty: 282, price: 326, tax: 404, total: 461 };
  const header = () => {
    doc.rect(left, y, right - left, 25).fill("#15315b");
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(8);
    doc.text("ITEM", xs.item, y + 8, { width: widths.item });
    doc.text("HSN", xs.hsn, y + 8, { width: widths.hsn });
    doc.text("QTY", xs.qty, y + 8, { width: widths.qty, align: "right" });
    doc.text("UNIT", xs.price, y + 8, { width: widths.price, align: "right" });
    doc.text("GST", xs.tax, y + 8, { width: widths.tax, align: "right" });
    doc.text("AMOUNT", xs.total, y + 8, { width: widths.total - 8, align: "right" });
    y += 25;
  };
  header();
  for (const [index, item] of (document.items || []).entries()) {
    const label = `${item.name || "Part"}${item.sku ? `\n${item.sku}` : ""}`;
    const rowHeight = item.sku ? 34 : 25;
    if (y + rowHeight > 700) { doc.addPage(); y = 42; header(); }
    if (index % 2 === 0) doc.rect(left, y, right - left, rowHeight).fill("#f8fafc");
    const lineNet = Math.max(0, Number(item.quantity || 0) * Number(item.unitPricePaise || 0) - Number(item.discountPaise || 0));
    const lineTotal = lineNet + Math.round(lineNet * Number(item.gstRate || 0) / 100);
    doc.fillColor("#111827").font("Helvetica").fontSize(8);
    doc.text(label, xs.item, y + 6, { width: widths.item, height: rowHeight - 4 });
    doc.text(item.hsnCode || "—", xs.hsn, y + 8, { width: widths.hsn });
    doc.text(String(item.quantity ?? 0), xs.qty, y + 8, { width: widths.qty, align: "right" });
    doc.text(money(item.unitPricePaise), xs.price, y + 8, { width: widths.price, align: "right" });
    doc.text(`${Number(item.gstRate || 0)}%`, xs.tax, y + 8, { width: widths.tax, align: "right" });
    doc.text(money(lineTotal), xs.total, y + 8, { width: widths.total - 8, align: "right" });
    y += rowHeight;
  }

  y += 17;
  if (y + 170 > 740) { doc.addPage(); y = 42; }
  const totals = [
    ["Taxable amount", document.taxablePaise],
    ["GST", document.gstPaise],
    ...(!isEstimate && !isQuotation ? [["CGST", document.cgstPaise], ["SGST", document.sgstPaise], ["IGST", document.igstPaise]] : []),
    [isEstimate ? "Estimate total" : isQuotation ? "Quotation total" : "Invoice total", document.totalPaise],
    ...(!isEstimate && !isQuotation ? [["Returns / credits", document.returnedPaise || 0], ["Net payments", Math.max(0, (document.paidPaise || 0) - (document.refundedPaise || 0))], ["Refund due", Math.max(0, (document.paidPaise || 0) - (document.refundedPaise || 0) - (document.totalPaise - (document.returnedPaise || 0)))], ["Balance due", Math.max(0, document.totalPaise - (document.returnedPaise || 0) - (document.paidPaise || 0) + (document.refundedPaise || 0))]] : [])
  ];
  for (const [label, amount] of totals) {
    const emphasized = label === "Invoice total" || label === "Estimate total" || label === "Quotation total" || label === "Balance due" || label === "Refund due";
    if (emphasized) doc.moveTo(345, y - 4).lineTo(right, y - 4).strokeColor("#cbd5e1").stroke();
    doc.fillColor(emphasized ? "#15315b" : "#374151").font(emphasized ? "Helvetica-Bold" : "Helvetica").fontSize(emphasized ? 10 : 9);
    doc.text(label, 350, y, { width: 105 });
    doc.text(money(amount), 455, y, { width: 90, align: "right" });
    y += emphasized ? 19 : 16;
  }
  y += 24;
  if (isQuotation) doc.fillColor("#4b5563").font("Helvetica").fontSize(8).text("This quotation is subject to its stated validity. Stock is not reserved until the sale is confirmed.", left, y, { width: right - left });
  else if (isEstimate) doc.fillColor("#4b5563").font("Helvetica").fontSize(8).text("This estimate is subject to availability. Stock is not reserved until the sale is confirmed.", left, y, { width: right - left });
  else if (!isQuotation) doc.fillColor("#4b5563").font("Helvetica").fontSize(8).text(`Invoice status: ${document.status || "ACTIVE"}    Payment status: ${document.paymentStatus || "UNPAID"}    Payment method: ${document.paymentMethod || "—"}`, left, y, { width: right - left });
  doc.end();
}
