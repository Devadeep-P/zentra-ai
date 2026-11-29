import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getDateRange } from "@/lib/report-utils";

export const dynamic = "force-dynamic";

function sanitizeFilename(str: string): string {
  return str.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

function formatCurrency(num: number): string {
  return "Rs. " + num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const timeframe = body.timeframe || "daily";
    const startDate = body.startDate || null;
    const endDate = body.endDate || null;
    const sections: string[] = Array.isArray(body.sections) && body.sections.length > 0
      ? body.sections
      : ["shop_details", "executive_summary", "sales", "inventory", "khata", "expenses"];
    const format = (body.format || "pdf").toLowerCase(); // "pdf" | "csv" | "excel"

    const shop = auth.ctx.activeShop;
    const user = auth.ctx.user;
    const shopId = shop.id;

    const { start, end } = getDateRange(timeframe, startDate, endDate);

    // Queries scoped strictly to shopId
    const [sales, products, expenses, customers, creditLedger] = await Promise.all([
      sections.includes("sales") || sections.includes("executive_summary")
        ? prisma.sale.findMany({
            where: { shopId, soldAt: { gte: start, lte: end } },
            orderBy: { soldAt: "desc" },
          })
        : Promise.resolve([]),
      sections.includes("inventory") || sections.includes("executive_summary")
        ? prisma.product.findMany({
            where: { shopId },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      sections.includes("expenses") || sections.includes("executive_summary")
        ? prisma.expense.findMany({
            where: { shopId, expenseDate: { gte: start, lte: end } },
            orderBy: { expenseDate: "desc" },
          })
        : Promise.resolve([]),
      sections.includes("khata")
        ? prisma.customer.findMany({
            where: { shopId },
            include: {
              creditEntries: {
                where: { shopId },
                orderBy: { dueDate: "asc" },
              },
            },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      sections.includes("executive_summary")
        ? prisma.creditLedger.findMany({
            where: { shopId },
          })
        : Promise.resolve([]),
    ]);

    // Financial calculations
    const totalSales = sales.reduce((acc, s) => acc + s.totalAmount, 0);
    const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = totalSales - totalExpenses;
    const profitMarginPct = totalSales > 0 ? ((netProfit / totalSales) * 100).toFixed(1) : "0.0";

    const paymentModes = {
      UPI: sales.filter((s) => s.paymentMode === "UPI").reduce((acc, s) => acc + s.totalAmount, 0),
      CASH: sales.filter((s) => s.paymentMode === "CASH").reduce((acc, s) => acc + s.totalAmount, 0),
      CREDIT: sales.filter((s) => s.paymentMode === "CREDIT").reduce((acc, s) => acc + s.totalAmount, 0),
    };

    const totalStockValuation = products.reduce((acc, p) => acc + p.stockQty * p.sellingPrice, 0);
    const lowStockItems = products.filter((p) => p.stockQty <= (p.lowStockThreshold || 5));

    const totalKhataDues = customers.reduce((acc, c) => {
      const pending = c.creditEntries
        .filter((e) => e.status === "OPEN")
        .reduce((sum, e) => sum + e.amount, 0);
      return acc + pending;
    }, 0);

    const periodLabel = `${start.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} to ${end.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;
    const dateStamp = new Date().toISOString().slice(0, 10);
    const safeShopName = sanitizeFilename(shop.shopName || "Shop");
    const safePeriod = sanitizeFilename(timeframe);

    // ==========================================
    // CSV / EXCEL FORMAT (.csv)
    // ==========================================
    if (format === "csv" || format === "excel" || format === "xlsx") {
      const csvLines: string[] = [];

      // Shop Details Section
      if (sections.includes("shop_details")) {
        csvLines.push("================================================================================");
        csvLines.push(`ZENTRA AI - BUSINESS REPORT: ${shop.shopName.toUpperCase()}`);
        csvLines.push("================================================================================");
        csvLines.push(`Shop Name,${escapeCsvCell(shop.shopName)}`);
        csvLines.push(`Owner Name,${escapeCsvCell(user.fullName)}`);
        csvLines.push(`Location,${escapeCsvCell(shop.location || "N/A")}`);
        csvLines.push(`Shop Type / GST,${escapeCsvCell(shop.shopType || "Retail Store")}`);
        csvLines.push(`Report Period,${escapeCsvCell(periodLabel)} (${timeframe.toUpperCase()})`);
        csvLines.push(`Generated At,${escapeCsvCell(new Date().toLocaleString("en-IN"))}`);
        csvLines.push("");
      }

      // Executive Summary Section
      if (sections.includes("executive_summary")) {
        csvLines.push("--------------------------------------------------------------------------------");
        csvLines.push("EXECUTIVE FINANCIAL SUMMARY");
        csvLines.push("--------------------------------------------------------------------------------");
        csvLines.push(`Total Sales Revenue,${formatCurrency(totalSales)}`);
        csvLines.push(`Total Business Expenses,${formatCurrency(totalExpenses)}`);
        csvLines.push(`Net Profit,${formatCurrency(netProfit)}`);
        csvLines.push(`Profit Margin %,${profitMarginPct}%`);
        csvLines.push(`Payment UPI,${formatCurrency(paymentModes.UPI)}`);
        csvLines.push(`Payment Cash,${formatCurrency(paymentModes.CASH)}`);
        csvLines.push(`Payment Credit (Udhar),${formatCurrency(paymentModes.CREDIT)}`);
        csvLines.push(`Total Stock Valuation,${formatCurrency(totalStockValuation)}`);
        csvLines.push(`Pending Khata Receivables,${formatCurrency(totalKhataDues)}`);
        csvLines.push("");
      }

      // Sales Report Section
      if (sections.includes("sales")) {
        csvLines.push("--------------------------------------------------------------------------------");
        csvLines.push("ITEMIZED SALES TRANSACTIONS");
        csvLines.push("--------------------------------------------------------------------------------");
        if (sales.length === 0) {
          csvLines.push("No sales recorded for this period.");
        } else {
          csvLines.push("Date & Time,Item Name,Quantity,Unit Price (Rs.),Total Amount (Rs.),Payment Mode,Customer Name");
          for (const s of sales) {
            csvLines.push([
              escapeCsvCell(new Date(s.soldAt).toLocaleString("en-IN")),
              escapeCsvCell(s.itemName),
              s.quantity,
              s.unitPrice.toFixed(2),
              s.totalAmount.toFixed(2),
              escapeCsvCell(s.paymentMode),
              escapeCsvCell(s.customerName || "-"),
            ].join(","));
          }
        }
        csvLines.push("");
      }

      // Inventory Section
      if (sections.includes("inventory")) {
        csvLines.push("--------------------------------------------------------------------------------");
        csvLines.push("INVENTORY & STOCK STATUS");
        csvLines.push("--------------------------------------------------------------------------------");
        if (products.length === 0) {
          csvLines.push("No products found in inventory.");
        } else {
          csvLines.push("Product Name,Category,Current Stock,Unit,Cost Price (Rs.),Selling Price (Rs.),Total Valuation (Rs.),Stock Status");
          for (const p of products) {
            const val = (p.stockQty * p.sellingPrice).toFixed(2);
            const status = p.stockQty <= (p.lowStockThreshold || 5) ? "LOW STOCK" : "NORMAL";
            csvLines.push([
              escapeCsvCell(p.name),
              escapeCsvCell(p.category || "General"),
              p.stockQty,
              escapeCsvCell(p.unit || "unit"),
              p.costPrice.toFixed(2),
              p.sellingPrice.toFixed(2),
              val,
              escapeCsvCell(status),
            ].join(","));
          }
        }
        csvLines.push("");
      }

      // Credit Book (Khata) Section
      if (sections.includes("khata")) {
        csvLines.push("--------------------------------------------------------------------------------");
        csvLines.push("CREDIT BOOK (KHATA) CUSTOMER DUES");
        csvLines.push("--------------------------------------------------------------------------------");
        if (customers.length === 0) {
          csvLines.push("No customer khata records found.");
        } else {
          csvLines.push("Customer Name,Phone,Total Dues (Rs.),Pending Dues (Rs.),Settled (Rs.),Status");
          for (const c of customers) {
            const pending = c.creditEntries.filter((e) => e.status === "OPEN").reduce((s, e) => s + e.amount, 0);
            const paid = c.creditEntries.filter((e) => e.status === "SETTLED" || e.status === "PAID").reduce((s, e) => s + e.amount, 0);
            const total = pending + paid;
            csvLines.push([
              escapeCsvCell(c.name),
              escapeCsvCell(c.phone || "-"),
              total.toFixed(2),
              pending.toFixed(2),
              paid.toFixed(2),
              escapeCsvCell(pending > 0 ? "OUTSTANDING" : "CLEARED"),
            ].join(","));
          }
        }
        csvLines.push("");
      }

      // Expense Tracker Section
      if (sections.includes("expenses")) {
        csvLines.push("--------------------------------------------------------------------------------");
        csvLines.push("BUSINESS EXPENSES");
        csvLines.push("--------------------------------------------------------------------------------");
        if (expenses.length === 0) {
          csvLines.push("No expenses recorded for this period.");
        } else {
          csvLines.push("Date,Category,Title,Vendor,Amount (Rs.),Payment Mode");
          for (const e of expenses) {
            csvLines.push([
              escapeCsvCell(new Date(e.expenseDate).toLocaleDateString("en-IN")),
              escapeCsvCell(e.category),
              escapeCsvCell(e.title || "-"),
              escapeCsvCell(e.vendor || "-"),
              e.amount.toFixed(2),
              escapeCsvCell(e.paymentMode || "CASH"),
            ].join(","));
          }
        }
        csvLines.push("");
      }

      const csvContent = csvLines.join("\r\n");
      const filename = `ZentraAI_${safeShopName}_${safePeriod}_Report_${dateStamp}.csv`;

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    // ==========================================
    // PDF FORMAT (Self-contained Printable HTML/PDF Document)
    // ==========================================
    const filename = `ZentraAI_${safeShopName}_${safePeriod}_Report_${dateStamp}.html`;

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>ZENTRA AI Business Report - ${shop.shopName}</title>
  <style>
    @page { size: A4; margin: 15mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #18181B;
      background: #FAFAF7;
      margin: 0;
      padding: 24px;
      font-size: 13px;
      line-height: 1.5;
    }
    .sheet {
      max-width: 860px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #EAE5DE;
      border-radius: 8px;
      padding: 32px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }
    .header-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #D84315;
      padding-bottom: 20px;
      margin-bottom: 24px;
    }
    .brand-title {
      font-size: 24px;
      font-weight: 800;
      color: #18181B;
      letter-spacing: -0.5px;
      text-transform: uppercase;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .brand-badge {
      font-size: 11px;
      background: #D84315;
      color: #FAFAF7;
      padding: 3px 8px;
      border-radius: 4px;
      font-weight: 700;
    }
    .header-meta {
      text-align: right;
      font-size: 12px;
      color: #5A413A;
    }
    .header-meta strong {
      color: #18181B;
    }
    .section-title {
      font-size: 14px;
      font-weight: 800;
      color: #D84315;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid #EAE5DE;
      padding-bottom: 6px;
      margin-top: 28px;
      margin-bottom: 14px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    .grid-4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
    }
    .card {
      background: #FAFAF7;
      border: 1px solid #EAE5DE;
      border-radius: 6px;
      padding: 12px 14px;
    }
    .card-label {
      font-size: 11px;
      color: #71717A;
      text-transform: uppercase;
      font-weight: 600;
      margin-bottom: 4px;
    }
    .card-value {
      font-size: 18px;
      font-weight: 700;
      color: #18181B;
    }
    .card-value.highlight {
      color: #D84315;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      font-size: 12px;
    }
    th {
      background: #F5F4F0;
      color: #18181B;
      text-align: left;
      padding: 8px 10px;
      border: 1px solid #EAE5DE;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 10px;
      letter-spacing: 0.5px;
    }
    td {
      padding: 8px 10px;
      border: 1px solid #EAE5DE;
      color: #27272A;
    }
    tr:nth-child(even) td {
      background: #FAFAF7;
    }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .empty-note {
      padding: 18px;
      text-align: center;
      background: #FAFAF7;
      border: 1px dashed #EAE5DE;
      border-radius: 6px;
      color: #71717A;
      font-style: italic;
    }
    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .badge-upi { background: #E0F2FE; color: #0369A1; }
    .badge-cash { background: #DCFCE7; color: #15803D; }
    .badge-credit { background: #FFEDD5; color: #C2410C; }
    .badge-low { background: #FEE2E2; color: #B91C1C; }
    .badge-normal { background: #F1F5F9; color: #475569; }
    .print-btn-bar {
      max-width: 860px;
      margin: 0 auto 16px auto;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      background: #D84315;
      color: #FAFAF7;
      border: none;
      padding: 10px 18px;
      border-radius: 6px;
      font-weight: 700;
      cursor: pointer;
      font-size: 13px;
    }
    .btn:hover { background: #BF360C; }
    @media print {
      .print-btn-bar { display: none; }
      body { padding: 0; background: #FFFFFF; }
      .sheet { border: none; box-shadow: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="print-btn-bar">
    <button class="btn" onclick="window.print()">Print or Save as PDF</button>
  </div>
  <div class="sheet">
    <!-- Header -->
    <div class="header-bar">
      <div>
        <h1 class="brand-title">Zentra AI <span class="brand-badge">Official Report</span></h1>
        <p style="margin: 4px 0 0 0; font-size: 14px; font-weight: 700; color: #18181B;">${shop.shopName}</p>
        <p style="margin: 2px 0 0 0; font-size: 12px; color: #5A413A;">${shop.location || "Store Location"} • ${shop.shopType || "Retail Store"}</p>
      </div>
      <div class="header-meta">
        <p style="margin: 0 0 3px 0;">Owner: <strong>${user.fullName}</strong></p>
        <p style="margin: 0 0 3px 0;">Period: <strong>${periodLabel} (${timeframe.toUpperCase()})</strong></p>
        <p style="margin: 0;">Date: <strong>${new Date().toLocaleDateString("en-IN")}</strong></p>
      </div>
    </div>

    ${sections.includes("executive_summary") ? `
    <div class="section-title">Executive Financial Summary</div>
    <div class="grid-4">
      <div class="card">
        <div class="card-label">Total Revenue</div>
        <div class="card-value highlight">${formatCurrency(totalSales)}</div>
      </div>
      <div class="card">
        <div class="card-label">Total Expenses</div>
        <div class="card-value">${formatCurrency(totalExpenses)}</div>
      </div>
      <div class="card">
        <div class="card-label">Net Profit</div>
        <div class="card-value ${netProfit >= 0 ? "highlight" : ""}">${formatCurrency(netProfit)}</div>
      </div>
      <div class="card">
        <div class="card-label">Margin %</div>
        <div class="card-value">${profitMarginPct}%</div>
      </div>
    </div>

    <div class="grid-4" style="margin-top: 12px;">
      <div class="card">
        <div class="card-label">UPI Collection</div>
        <div class="card-value" style="font-size: 15px;">${formatCurrency(paymentModes.UPI)}</div>
      </div>
      <div class="card">
        <div class="card-label">Cash Collection</div>
        <div class="card-value" style="font-size: 15px;">${formatCurrency(paymentModes.CASH)}</div>
      </div>
      <div class="card">
        <div class="card-label">Stock Valuation</div>
        <div class="card-value" style="font-size: 15px;">${formatCurrency(totalStockValuation)}</div>
      </div>
      <div class="card">
        <div class="card-label">Khata Receivables</div>
        <div class="card-value" style="font-size: 15px; color: #C2410C;">${formatCurrency(totalKhataDues)}</div>
      </div>
    </div>
    ` : ""}

    ${sections.includes("sales") ? `
    <div class="section-title">Sales Transactions (${sales.length} records)</div>
    ${sales.length === 0 ? `<div class="empty-note">No sales recorded for this period.</div>` : `
    <table>
      <thead>
        <tr>
          <th>Date & Time</th>
          <th>Item Name</th>
          <th class="text-center">Qty</th>
          <th class="text-right">Unit Price</th>
          <th class="text-right">Total Amount</th>
          <th class="text-center">Payment Mode</th>
          <th>Customer</th>
        </tr>
      </thead>
      <tbody>
        ${sales.map((s) => `
          <tr>
            <td>${new Date(s.soldAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
            <td><strong>${s.itemName}</strong></td>
            <td class="text-center">${s.quantity}</td>
            <td class="text-right">${formatCurrency(s.unitPrice)}</td>
            <td class="text-right"><strong>${formatCurrency(s.totalAmount)}</strong></td>
            <td class="text-center"><span class="badge badge-${s.paymentMode.toLowerCase()}">${s.paymentMode}</span></td>
            <td>${s.customerName || "-"}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
    `}
    ` : ""}

    ${sections.includes("inventory") ? `
    <div class="section-title">Inventory & Stock Status (${products.length} SKUs, ${lowStockItems.length} Low Stock)</div>
    ${products.length === 0 ? `<div class="empty-note">No inventory items recorded.</div>` : `
    <table>
      <thead>
        <tr>
          <th>Product Name</th>
          <th>Category</th>
          <th class="text-center">Stock Level</th>
          <th class="text-right">Cost Price</th>
          <th class="text-right">Selling Price</th>
          <th class="text-right">Stock Valuation</th>
          <th class="text-center">Status</th>
        </tr>
      </thead>
      <tbody>
        ${products.map((p) => {
          const val = p.stockQty * p.sellingPrice;
          const isLow = p.stockQty <= (p.lowStockThreshold || 5);
          return `
          <tr>
            <td><strong>${p.name}</strong></td>
            <td>${p.category || "General"}</td>
            <td class="text-center">${p.stockQty} ${p.unit || "unit"}</td>
            <td class="text-right">${formatCurrency(p.costPrice)}</td>
            <td class="text-right">${formatCurrency(p.sellingPrice)}</td>
            <td class="text-right">${formatCurrency(val)}</td>
            <td class="text-center"><span class="badge ${isLow ? "badge-low" : "badge-normal"}">${isLow ? "LOW STOCK" : "OK"}</span></td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
    `}
    ` : ""}

    ${sections.includes("khata") ? `
    <div class="section-title">Credit Book (Khata) Dues (${customers.length} Customers)</div>
    ${customers.length === 0 ? `<div class="empty-note">No customer khata records found.</div>` : `
    <table>
      <thead>
        <tr>
          <th>Customer Name</th>
          <th>Phone</th>
          <th class="text-right">Pending Dues</th>
          <th class="text-right">Cleared Amount</th>
          <th class="text-center">Account Status</th>
        </tr>
      </thead>
      <tbody>
        ${customers.map((c) => {
          const pending = c.creditEntries.filter((e) => e.status === "OPEN").reduce((s, e) => s + e.amount, 0);
          const paid = c.creditEntries.filter((e) => e.status === "SETTLED" || e.status === "PAID").reduce((s, e) => s + e.amount, 0);
          return `
          <tr>
            <td><strong>${c.name}</strong></td>
            <td>${c.phone || "-"}</td>
            <td class="text-right" style="color: ${pending > 0 ? "#C2410C" : "inherit"}; font-weight: 700;">${formatCurrency(pending)}</td>
            <td class="text-right">${formatCurrency(paid)}</td>
            <td class="text-center"><span class="badge ${pending > 0 ? "badge-credit" : "badge-cash"}">${pending > 0 ? "DUE" : "CLEARED"}</span></td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
    `}
    ` : ""}

    ${sections.includes("expenses") ? `
    <div class="section-title">Business Expenses (${expenses.length} records)</div>
    ${expenses.length === 0 ? `<div class="empty-note">No business expenses recorded for this period.</div>` : `
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Category</th>
          <th>Title &amp; Vendor</th>
          <th class="text-center">Payment</th>
          <th class="text-right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${expenses.map((e) => `
          <tr>
            <td>${new Date(e.expenseDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}</td>
            <td><strong>${e.category}</strong></td>
            <td>${e.title}${e.vendor ? ` (${e.vendor})` : ""}</td>
            <td class="text-center"><span class="badge badge-normal">${e.paymentMode || "CASH"}</span></td>
            <td class="text-right" style="font-weight: 700;">${formatCurrency(e.amount)}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
    `}
    ` : ""}

    <div style="margin-top: 40px; border-top: 1px solid #EAE5DE; padding-top: 16px; font-size: 11px; color: #71717A; display: flex; justify-content: space-between;">
      <span>Generated by ZENTRA AI • Shop Management Suite</span>
      <span>Confidential Merchant Report</span>
    </div>
  </div>
</body>
</html>`;

    return new NextResponse(htmlContent, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err: unknown) {
    console.error("Export report error:", err);
    return NextResponse.json(
      { error: "Failed to generate business report", details: String(err) },
      { status: 500 }
    );
  }
}
