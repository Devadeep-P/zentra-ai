import { prisma } from "./prisma";

export async function getDashboardSummary(shopId: string) {
  const [products, sales, creditEntries, expenses, voiceLogs, customers] =
    await Promise.all([
      prisma.product.findMany({ where: { shopId }, orderBy: { stockQty: "asc" } }),
      prisma.sale.findMany({ where: { shopId }, orderBy: { soldAt: "desc" } }),
      prisma.creditLedger.findMany({
        where: { shopId },
        include: { customer: true },
        orderBy: { entryDate: "desc" },
      }),
      prisma.expense.findMany({ where: { shopId }, orderBy: { expenseDate: "desc" } }),
      prisma.voiceTransactionLog.findMany({ where: { shopId }, orderBy: { createdAt: "desc" } }),
      prisma.customer.findMany({ where: { shopId }, include: { creditEntries: true } }),
    ]);

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const totalSales = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalGrossProfit = sales.reduce((sum, s) => sum + s.profitAmount, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = totalGrossProfit - totalExpenses;

  const todaySalesList = sales.filter((s) => new Date(s.soldAt) >= todayStart);
  const todaySales = todaySalesList.reduce((sum, s) => sum + s.totalAmount, 0);
  const todayGrossProfit = todaySalesList.reduce((sum, s) => sum + s.profitAmount, 0);

  const upiTotal = sales
    .filter((s) => s.paymentMode === "UPI")
    .reduce((sum, s) => sum + s.totalAmount, 0);
  const cashTotal = sales
    .filter((s) => s.paymentMode === "CASH")
    .reduce((sum, s) => sum + s.totalAmount, 0);
  const creditSalesTotal = sales
    .filter((s) => s.paymentMode === "CREDIT")
    .reduce((sum, s) => sum + s.totalAmount, 0);

  const totalCreditsGiven = creditEntries
    .filter((c) => c.type === "CREDIT_GIVEN")
    .reduce((sum, c) => sum + c.amount, 0);
  const totalCreditsRepaid = creditEntries
    .filter((c) => c.type === "PAYMENT_RECEIVED")
    .reduce((sum, c) => sum + c.amount, 0);
  const totalReceivableCredit = Math.max(0, totalCreditsGiven - totalCreditsRepaid);

  const lowStockProducts = products.filter(
    (p) => p.stockQty <= p.lowStockThreshold
  );
  const inventoryValue = products.reduce(
    (sum, p) => sum + p.stockQty * p.costPrice,
    0
  );

  // Overdue or open customer balances
  const customerBalances = customers
    .map((cust) => {
      const given = cust.creditEntries
        .filter((e) => e.type === "CREDIT_GIVEN")
        .reduce((s, e) => s + e.amount, 0);
      const paid = cust.creditEntries
        .filter((e) => e.type === "PAYMENT_RECEIVED")
        .reduce((s, e) => s + e.amount, 0);
      const balance = Math.max(0, given - paid);
      const hasOverdue = cust.creditEntries.some((e) => e.status === "OVERDUE");
      return {
        id: cust.id,
        name: cust.name,
        phone: cust.phone,
        balance,
        hasOverdue,
      };
    })
    .filter((c) => c.balance > 0)
    .sort((a, b) => b.balance - a.balance);

  // 7-day sales & expense trend
  const dailyTrend: {
    label: string;
    dateKey: string;
    sales: number;
    expenses: number;
    profit: number;
  }[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const nextD = new Date(d);
    nextD.setDate(nextD.getDate() + 1);

    const daySales = sales.filter((s) => {
      const t = new Date(s.soldAt);
      return t >= d && t < nextD;
    });
    const dayExpenses = expenses.filter((e) => {
      const t = new Date(e.expenseDate);
      return t >= d && t < nextD;
    });

    const sTotal = daySales.reduce((sum, s) => sum + s.totalAmount, 0);
    const gpTotal = daySales.reduce((sum, s) => sum + s.profitAmount, 0);
    const eTotal = dayExpenses.reduce((sum, e) => sum + e.amount, 0);

    dailyTrend.push({
      label: d.toLocaleDateString("en-IN", { weekday: "short" }),
      dateKey: d.toISOString().slice(0, 10),
      sales: sTotal,
      expenses: eTotal,
      profit: gpTotal - eTotal,
    });
  }

  // Category breakdown
  const productMap = new Map(products.map((p) => [p.id, p]));
  const categoryTotals = new Map<string, number>();
  for (const s of sales) {
    const cat = s.productId ? productMap.get(s.productId)?.category ?? "General" : "General";
    categoryTotals.set(cat, (categoryTotals.get(cat) ?? 0) + s.totalAmount);
  }
  const categorySales = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  // Expense breakdown
  const expenseTotals = new Map<string, number>();
  for (const e of expenses) {
    expenseTotals.set(e.category, (expenseTotals.get(e.category) ?? 0) + e.amount);
  }
  const expenseBreakdown = Array.from(expenseTotals.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  // Urgent AI Action items
  const urgentAlerts: {
    id: string;
    type: "stock" | "credit";
    title: string;
    badge: string;
    detail: string;
    targetView: "inventory" | "credit";
  }[] = [];

  if (lowStockProducts.length > 0) {
    const topLow = lowStockProducts[0];
    urgentAlerts.push({
      id: `alert-stock-${topLow.id}`,
      type: "stock",
      title: `Reorder ${topLow.name}`,
      badge: `Low: ${topLow.stockQty} left`,
      detail: `${lowStockProducts.length} SKU${lowStockProducts.length > 1 ? "s" : ""} below safety threshold. Weekend bazaar demand projected high.`,
      targetView: "inventory",
    });
  }

  if (customerBalances.length > 0) {
    const topDue = customerBalances[0];
    urgentAlerts.push({
      id: `alert-credit-${topDue.id}`,
      type: "credit",
      title: `Follow-up ${topDue.hasOverdue ? "overdue " : ""}udhar (₹${topDue.balance.toLocaleString("en-IN")})`,
      badge: topDue.hasOverdue ? "Overdue" : "Due soon",
      detail: `${topDue.name} has pending Khata balance. Tap to record settlement or send reminder.`,
      targetView: "credit",
    });
  }

  return {
    metrics: {
      totalSales,
      todaySales,
      todayGrossProfit,
      totalGrossProfit,
      totalExpenses,
      netProfit,
      profitMarginPct: totalSales > 0 ? Math.round((netProfit / totalSales) * 1000) / 10 : 0,
      salesCount: sales.length,
      todaySalesCount: todaySalesList.length,
      upiTotal,
      cashTotal,
      creditSalesTotal,
      totalReceivableCredit,
      openKhataCustomers: customerBalances.length,
      totalProducts: products.length,
      lowStockCount: lowStockProducts.length,
      inventoryValue,
      voiceLogCount: voiceLogs.length,
    },
    urgentAlerts,
    lowStockProducts,
    customerBalances,
    dailyTrend,
    categorySales,
    expenseBreakdown,
    recentVoiceLogs: voiceLogs.slice(0, 20),
    recentSales: sales.slice(0, 12),
    recentExpenses: expenses.slice(0, 10),
  };
}
