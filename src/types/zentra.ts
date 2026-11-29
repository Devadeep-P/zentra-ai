export type NavSection =
  | "dashboard"
  | "inventory"
  | "credit"
  | "expenses"
  | "analytics";

export type AnalyticsTab =
  | "sales"
  | "profitability"
  | "stock"
  | "customers";

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold: number;
  supplier: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Sale {
  id: string;
  invoiceNo: string;
  productId: string | null;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  costAmount: number;
  profitAmount: number;
  paymentMode: "UPI" | "CASH" | "CREDIT" | string;
  customerId: string | null;
  customerName: string | null;
  notes: string | null;
  soldAt: string;
}

export interface CreditEntry {
  id: string;
  customerId: string;
  type: "CREDIT_GIVEN" | "PAYMENT_RECEIVED" | string;
  amount: number;
  description: string;
  paymentMode: string | null;
  dueDate: string | null;
  status: string;
  entryDate: string;
  customer?: {
    id: string;
    name: string;
    phone: string | null;
  };
}

export interface CustomerWithBalance {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  creditGiven: number;
  paymentReceived: number;
  balance: number;
  hasOverdue: boolean;
  creditEntries: CreditEntry[];
}

export interface Expense {
  id: string;
  title: string;
  category: string;
  amount: number;
  paymentMode: string;
  vendor: string | null;
  notes: string | null;
  expenseDate: string;
}

export interface VoiceLog {
  id: string;
  rawTranscript: string;
  detectedIntent: "SALE" | "CREDIT" | "EXPENSE" | "INVENTORY" | "NOTE" | string;
  parsedPayload: string;
  summaryText: string;
  executionBadge: string;
  executionDetail: string;
  amount: number | null;
  status: "PENDING" | "CONFIRMED" | "UNDONE" | "CORRECTED" | "CANCELLED" | string;
  linkedEntityType: string | null;
  linkedEntityId: string | null;
  undoPayload: string | null;
  source: string;
  createdAt: string;
}

export interface DashboardSummary {
  metrics: {
    totalSales: number;
    todaySales: number;
    todayGrossProfit: number;
    totalGrossProfit: number;
    totalExpenses: number;
    netProfit: number;
    profitMarginPct: number;
    salesCount: number;
    todaySalesCount: number;
    upiTotal: number;
    cashTotal: number;
    creditSalesTotal: number;
    totalReceivableCredit: number;
    openKhataCustomers: number;
    totalProducts: number;
    lowStockCount: number;
    inventoryValue: number;
    voiceLogCount: number;
  };
  urgentAlerts: {
    id: string;
    type: "stock" | "credit";
    title: string;
    badge: string;
    detail: string;
    targetView: "inventory" | "credit";
  }[];
  lowStockProducts: Product[];
  customerBalances: {
    id: string;
    name: string;
    phone: string | null;
    balance: number;
    hasOverdue: boolean;
  }[];
  dailyTrend: {
    label: string;
    dateKey: string;
    sales: number;
    expenses: number;
    profit: number;
  }[];
  categorySales: {
    category: string;
    amount: number;
  }[];
  expenseBreakdown: {
    category: string;
    amount: number;
  }[];
  recentVoiceLogs: VoiceLog[];
  recentSales: Sale[];
  recentExpenses: Expense[];
}

export interface SalesReportData {
  summary: {
    totalRevenue: number;
    todayRevenue: number;
    todayOrders: number;
    totalOrders: number;
    totalUnits: number;
    avgOrderValue: number;
  };
  paymentModes: { mode: string; count: number; amount: number; sharePct: number }[];
  dailySeries: { date: string; label: string; revenue: number; orders: number; units: number }[];
  topItems: { itemName: string; category: string; units: number; revenue: number; orders: number }[];
  recentSales: Sale[];
}

export interface ProfitabilityData {
  summary: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    operatingExpenses: number;
    netProfit: number;
    grossMarginPct: number;
    netMarginPct: number;
  };
  expensesByCategory: { category: string; amount: number; sharePct: number }[];
  dailyProfitability: {
    label: string;
    revenue: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
  }[];
  productMargins: {
    name: string;
    revenue: number;
    cost: number;
    profit: number;
    units: number;
    marginPct: number;
  }[];
  highestCatalogMargin: {
    id: string;
    name: string;
    unitMargin: number;
    marginPct: number;
  }[];
}

export interface StockTrendsData {
  summary: {
    totalSkus: number;
    totalUnitsOnHand: number;
    lowStockCount: number;
    healthyCount: number;
    totalCostValue: number;
    totalRetailValue: number;
    potentialMarginValue: number;
  };
  skuTrends: {
    id: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    stockQty: number;
    lowStockThreshold: number;
    unitsSold7d: number;
    dailyVelocity: number;
    daysCover: number;
    status: "CRITICAL" | "LOW" | "HEALTHY";
    supplier: string | null;
    reorderSuggestedQty: number;
  }[];
  reorderQueue: StockTrendsData["skuTrends"];
  categoryStock: {
    category: string;
    skus: number;
    totalUnits: number;
    stockCostValue: number;
  }[];
}

export interface CustomerInsightsData {
  summary: {
    totalCustomers: number;
    repeatBuyers: number;
    overdueAccounts: number;
    totalOutstanding: number;
    collectionRatePct: number;
  };
  topCustomers: {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    orderCount: number;
    totalSpend: number;
    avgTicket: number;
    creditGiven: number;
    paymentReceived: number;
    khataBalance: number;
    hasOverdue: boolean;
    lastActivity: string;
  }[];
  creditExposure: CustomerInsightsData["topCustomers"];
}
