import { prisma } from "./prisma";
import { hashPassword } from "./auth";

function daysAgo(days: number, hours = 11, minutes = 0): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export async function seedDemoAccount(force = false) {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0 && !force) {
    return { seeded: false, message: "Database already contains users and shops" };
  }

  if (force) {
    await prisma.voiceTransactionLog.deleteMany();
    await prisma.creditLedger.deleteMany();
    await prisma.sale.deleteMany();
    await prisma.expense.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.product.deleteMany();
    await prisma.shop.deleteMany();
    await prisma.user.deleteMany();
  }

  const demoUser = await prisma.user.create({
    data: {
      fullName: "Ramesh Sharma",
      phoneOrEmail: "ramesh@zentra.ai",
      passwordHash: hashPassword("demo1234"),
      preferredLanguage: "hi",
    },
  });

  // Shop 1: Sharma Handloom & Crafts (Delhi)
  const handloomShop = await prisma.shop.create({
    data: {
      ownerId: demoUser.id,
      shopName: "Sharma Handloom & Crafts",
      shopType: "Handloom & Crafts",
      location: "Chandni Chowk, Delhi",
    },
  });

  // Shop 2: Sri Lakshmi Kirana & General (Hyderabad)
  const kiranaShop = await prisma.shop.create({
    data: {
      ownerId: demoUser.id,
      shopName: "Sri Lakshmi Kirana & General",
      shopType: "Kirana & General Store",
      location: "Jubilee Hills, Hyderabad",
    },
  });

  await prisma.user.update({
    where: { id: demoUser.id },
    data: { activeShopId: handloomShop.id },
  });

  // --- Seed Shop 1: Sharma Handloom & Crafts ---
  const hProducts = await Promise.all([
    prisma.product.create({
      data: {
        shopId: handloomShop.id,
        name: "Brass Diya Set (Pair)",
        sku: "SHC-BRS-01",
        category: "Handicrafts",
        unit: "sets",
        costPrice: 380,
        sellingPrice: 620,
        stockQty: 24,
        lowStockThreshold: 8,
        supplier: "Moradabad Brass Guild",
      },
    }),
    prisma.product.create({
      data: {
        shopId: handloomShop.id,
        name: "Handcrafted Ceramic Pour-Over",
        sku: "SHC-CER-02",
        category: "Ceramics",
        unit: "pcs",
        costPrice: 580,
        sellingPrice: 925,
        stockQty: 14,
        lowStockThreshold: 6,
        supplier: "Khurja Pottery Studio",
      },
    }),
    prisma.product.create({
      data: {
        shopId: handloomShop.id,
        name: "Terracotta Handicraft Urli Set",
        sku: "SHC-TER-03",
        category: "Terracotta",
        unit: "sets",
        costPrice: 650,
        sellingPrice: 1150,
        stockQty: 3,
        lowStockThreshold: 10,
        supplier: "Molela Terracotta Co-op",
      },
    }),
    prisma.product.create({
      data: {
        shopId: handloomShop.id,
        name: "Chanderi Silk Fabric",
        sku: "SHC-TXT-04",
        category: "Textiles",
        unit: "mtrs",
        costPrice: 420,
        sellingPrice: 780,
        stockQty: 18,
        lowStockThreshold: 12,
        supplier: "Varanasi Weaver Co-op",
      },
    }),
    prisma.product.create({
      data: {
        shopId: handloomShop.id,
        name: "Wool Pashmina Shawl",
        sku: "SHC-SHW-05",
        category: "Shawls",
        unit: "pcs",
        costPrice: 1450,
        sellingPrice: 2400,
        stockQty: 4,
        lowStockThreshold: 6,
        supplier: "Kashmir Loom House",
      },
    }),
    prisma.product.create({
      data: {
        shopId: handloomShop.id,
        name: "Handwoven Runner Mat",
        sku: "SHC-RUN-06",
        category: "Home Linen",
        unit: "pcs",
        costPrice: 290,
        sellingPrice: 550,
        stockQty: 22,
        lowStockThreshold: 8,
        supplier: "Panipat Handloom",
      },
    }),
    prisma.product.create({
      data: {
        shopId: handloomShop.id,
        name: "Madhubani Wall Plaque",
        sku: "SHC-ART-07",
        category: "Wall Art",
        unit: "pcs",
        costPrice: 720,
        sellingPrice: 1350,
        stockQty: 2,
        lowStockThreshold: 5,
        supplier: "Mithila Artisans",
      },
    }),
    prisma.product.create({
      data: {
        shopId: handloomShop.id,
        name: "Beeswax Pillar Candle",
        sku: "SHC-CND-08",
        category: "Decor",
        unit: "pcs",
        costPrice: 180,
        sellingPrice: 340,
        stockQty: 30,
        lowStockThreshold: 10,
        supplier: "Dehradun Apiary",
      },
    }),
  ]);

  const hCustomers = await Promise.all([
    prisma.customer.create({
      data: {
        shopId: handloomShop.id,
        name: "Ramesh Kumar",
        phone: "+91 98112 44019",
        address: "Karol Bagh, Delhi",
        notes: "Regular wholesale festival buyer",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: handloomShop.id,
        name: "Priya Mehta",
        phone: "+91 98731 11908",
        address: "South Extension, Delhi",
        notes: "Boutique decorator",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: handloomShop.id,
        name: "Suresh Textile Emporium",
        phone: "+91 98204 77321",
        address: "Chandni Chowk, Delhi",
        notes: "Monthly Khata settlement",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: handloomShop.id,
        name: "Ananya Verma",
        phone: "+91 99100 65214",
        address: "Hauz Khas, Delhi",
        notes: "Prefers UPI payment",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: handloomShop.id,
        name: "Vikram Malhotra",
        phone: "+91 98992 31045",
        address: "Gurugram Sector 29",
        notes: "Corporate gifting client",
      },
    }),
  ]);

  const hSalesSeed = [
    { prod: hProducts[0], cust: hCustomers[1], qty: 2, mode: "UPI", days: 0, hr: 10, min: 15 },
    { prod: hProducts[1], cust: hCustomers[3], qty: 2, mode: "UPI", days: 0, hr: 11, min: 20 },
    { prod: hProducts[3], cust: hCustomers[2], qty: 5, mode: "CREDIT", days: 0, hr: 12, min: 5 },
    { prod: hProducts[4], cust: hCustomers[4], qty: 2, mode: "UPI", days: 1, hr: 16, min: 40 },
    { prod: hProducts[2], cust: hCustomers[0], qty: 3, mode: "CASH", days: 1, hr: 13, min: 10 },
    { prod: hProducts[5], cust: hCustomers[1], qty: 4, mode: "UPI", days: 2, hr: 15, min: 25 },
    { prod: hProducts[6], cust: hCustomers[4], qty: 2, mode: "UPI", days: 2, hr: 18, min: 0 },
    { prod: hProducts[7], cust: hCustomers[3], qty: 6, mode: "CASH", days: 3, hr: 14, min: 15 },
    { prod: hProducts[4], cust: hCustomers[2], qty: 3, mode: "CREDIT", days: 4, hr: 17, min: 30 },
    { prod: hProducts[0], cust: hCustomers[0], qty: 5, mode: "CASH", days: 4, hr: 11, min: 50 },
    { prod: hProducts[2], cust: hCustomers[1], qty: 2, mode: "UPI", days: 5, hr: 16, min: 5 },
    { prod: hProducts[3], cust: hCustomers[4], qty: 8, mode: "UPI", days: 6, hr: 12, min: 45 },
  ];

  for (let idx = 0; idx < hSalesSeed.length; idx++) {
    const s = hSalesSeed[idx];
    const totalAmount = s.prod.sellingPrice * s.qty;
    const costAmount = s.prod.costPrice * s.qty;
    await prisma.sale.create({
      data: {
        shopId: handloomShop.id,
        invoiceNo: `INV-H-${1041 + idx}`,
        productId: s.prod.id,
        itemName: s.prod.name,
        quantity: s.qty,
        unitPrice: s.prod.sellingPrice,
        totalAmount,
        costAmount,
        profitAmount: totalAmount - costAmount,
        paymentMode: s.mode,
        customerId: s.cust.id,
        customerName: s.cust.name,
        soldAt: daysAgo(s.days, s.hr, s.min),
      },
    });
  }

  await Promise.all([
    prisma.creditLedger.create({
      data: {
        shopId: handloomShop.id,
        customerId: hCustomers[0].id,
        type: "CREDIT_GIVEN",
        amount: 4250,
        description: "Wedding gift Brass Diya & Urli parcel (Udhar)",
        paymentMode: "CREDIT",
        dueDate: daysAgo(-2),
        status: "OVERDUE",
        entryDate: daysAgo(5, 14, 0),
      },
    }),
    prisma.creditLedger.create({
      data: {
        shopId: handloomShop.id,
        customerId: hCustomers[2].id,
        type: "CREDIT_GIVEN",
        amount: 7200,
        description: "Pashmina Shawl & Chanderi Silk wholesale lot",
        paymentMode: "CREDIT",
        dueDate: daysAgo(-7),
        status: "OPEN",
        entryDate: daysAgo(4, 17, 30),
      },
    }),
    prisma.creditLedger.create({
      data: {
        shopId: handloomShop.id,
        customerId: hCustomers[2].id,
        type: "PAYMENT_RECEIVED",
        amount: 3500,
        description: "Partial settlement via UPI",
        paymentMode: "UPI",
        status: "SETTLED",
        entryDate: daysAgo(1, 18, 15),
      },
    }),
    prisma.creditLedger.create({
      data: {
        shopId: handloomShop.id,
        customerId: hCustomers[1].id,
        type: "CREDIT_GIVEN",
        amount: 970,
        description: "Pending balance on ceramic showcase order",
        paymentMode: "CREDIT",
        dueDate: daysAgo(-4),
        status: "OPEN",
        entryDate: daysAgo(2, 15, 30),
      },
    }),
  ]);

  await Promise.all([
    prisma.expense.create({
      data: {
        shopId: handloomShop.id,
        title: "Chai & customer hospitality",
        category: "OTHER",
        amount: 450,
        paymentMode: "CASH",
        vendor: "Chandni Chowk Tea Stall",
        expenseDate: daysAgo(0, 10, 45),
      },
    }),
    prisma.expense.create({
      data: {
        shopId: handloomShop.id,
        title: "Corrugated gift boxes & jute twine",
        category: "PACKAGING",
        amount: 1650,
        paymentMode: "UPI",
        vendor: "Sadar Packaging Co.",
        expenseDate: daysAgo(1, 12, 0),
      },
    }),
    prisma.expense.create({
      data: {
        shopId: handloomShop.id,
        title: "Tempo freight from Moradabad",
        category: "TRANSPORT",
        amount: 1850,
        paymentMode: "CASH",
        vendor: "Delhi Goods Carrier",
        expenseDate: daysAgo(2, 9, 30),
      },
    }),
    prisma.expense.create({
      data: {
        shopId: handloomShop.id,
        title: "Shop electricity & AC bill",
        category: "UTILITIES",
        amount: 2450,
        paymentMode: "UPI",
        vendor: "BSES Yamuna",
        expenseDate: daysAgo(4, 11, 15),
      },
    }),
    prisma.expense.create({
      data: {
        shopId: handloomShop.id,
        title: "Studio helper weekly wage (Raju)",
        category: "SALARY",
        amount: 2500,
        paymentMode: "CASH",
        vendor: "Raju",
        expenseDate: daysAgo(5, 19, 0),
      },
    }),
  ]);

  await Promise.all([
    prisma.voiceTransactionLog.create({
      data: {
        shopId: handloomShop.id,
        rawTranscript:
          "Sold 2 Handcrafted Ceramic Pour-Overs to Ananya for ₹1,850 via UPI.",
        detectedIntent: "RECORD_SALE",
        parsedPayload: JSON.stringify({
          intent: "RECORD_SALE",
          itemName: "Handcrafted Ceramic Pour-Over",
          quantity: 2,
          amount: 1850,
          paymentMode: "UPI",
          detected_language: "en",
        }),
        summaryText: "2× Ceramic Pour-Over • ₹1,850 UPI",
        executionBadge: "Sale Logged",
        executionDetail: "Added ₹1,850 to UPI Sales & updated inventory",
        amount: 1850,
        status: "CONFIRMED",
        detectedLanguage: "en",
        source: "Voice",
        createdAt: daysAgo(0, 11, 20),
      },
    }),
    prisma.voiceTransactionLog.create({
      data: {
        shopId: handloomShop.id,
        rawTranscript:
          "Ramesh Kumar ko 4,250 rupaye udhar khata mein likh do.",
        detectedIntent: "ADD_CREDIT",
        parsedPayload: JSON.stringify({
          intent: "ADD_CREDIT",
          customerName: "Ramesh Kumar",
          amount: 4250,
          paymentMode: "UDHAR",
          detected_language: "hinglish",
        }),
        summaryText: "Ramesh Kumar Udhar • ₹4,250",
        executionBadge: "Udhar / Khata",
        executionDetail: "Updated Ramesh Kumar Khata balance +₹4,250",
        amount: 4250,
        status: "CONFIRMED",
        detectedLanguage: "hinglish",
        source: "Voice",
        createdAt: daysAgo(0, 10, 5),
      },
    }),
    prisma.voiceTransactionLog.create({
      data: {
        shopId: handloomShop.id,
        rawTranscript:
          "Paid 450 rupees cash for chai and customer hospitality.",
        detectedIntent: "RECORD_EXPENSE",
        parsedPayload: JSON.stringify({
          intent: "RECORD_EXPENSE",
          amount: 450,
          paymentMode: "CASH",
          detected_language: "en",
        }),
        summaryText: "Chai hospitality • ₹450 Cash",
        executionBadge: "Expense Logged",
        executionDetail: "Deducted ₹450 from Cash Drawer (OTHER)",
        amount: 450,
        status: "CONFIRMED",
        detectedLanguage: "en",
        source: "Voice",
        createdAt: daysAgo(0, 9, 45),
      },
    }),
  ]);

  // --- Seed Shop 2: Sri Lakshmi Kirana & General (Hyderabad) ---
  const kProducts = await Promise.all([
    prisma.product.create({
      data: {
        shopId: kiranaShop.id,
        name: "Sona Masoori Rice (25kg Bag)",
        sku: "SLK-RIC-01",
        category: "Grains & Staples",
        unit: "bags",
        costPrice: 1280,
        sellingPrice: 1480,
        stockQty: 16,
        lowStockThreshold: 5,
        supplier: "Nizamabad Rice Mill",
      },
    }),
    prisma.product.create({
      data: {
        shopId: kiranaShop.id,
        name: "Freedom Sunflower Oil (1L)",
        sku: "SLK-OIL-02",
        category: "Oils & Ghee",
        unit: "pouches",
        costPrice: 122,
        sellingPrice: 145,
        stockQty: 4,
        lowStockThreshold: 12,
        supplier: "Hyderabad Agro Distributors",
      },
    }),
    prisma.product.create({
      data: {
        shopId: kiranaShop.id,
        name: "Toor Dal Premium (1kg)",
        sku: "SLK-DAL-03",
        category: "Pulses",
        unit: "kg",
        costPrice: 138,
        sellingPrice: 168,
        stockQty: 28,
        lowStockThreshold: 10,
        supplier: "Tandur Dal Traders",
      },
    }),
    prisma.product.create({
      data: {
        shopId: kiranaShop.id,
        name: "Aashirvaad Atta (5kg)",
        sku: "SLK-ATT-04",
        category: "Flours",
        unit: "packs",
        costPrice: 235,
        sellingPrice: 275,
        stockQty: 19,
        lowStockThreshold: 6,
        supplier: "ITC Wholesale",
      },
    }),
    prisma.product.create({
      data: {
        shopId: kiranaShop.id,
        name: "Tata Tea Gold (500g)",
        sku: "SLK-TEA-05",
        category: "Beverages",
        unit: "packs",
        costPrice: 240,
        sellingPrice: 290,
        stockQty: 3,
        lowStockThreshold: 8,
        supplier: "Secunderabad FMCG Depot",
      },
    }),
    prisma.product.create({
      data: {
        shopId: kiranaShop.id,
        name: "Amul Butter (500g)",
        sku: "SLK-DAI-06",
        category: "Dairy",
        unit: "packs",
        costPrice: 255,
        sellingPrice: 285,
        stockQty: 12,
        lowStockThreshold: 5,
        supplier: "Amul Cold Chain",
      },
    }),
  ]);

  const kCustomers = await Promise.all([
    prisma.customer.create({
      data: {
        shopId: kiranaShop.id,
        name: "Srinivas Rao",
        phone: "+91 98490 21456",
        address: "Road No. 12, Banjara Hills",
        notes: "Monthly ration Khata customer",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: kiranaShop.id,
        name: "Padma Devi",
        phone: "+91 97012 88340",
        address: "Jubilee Hills Checkpost",
        notes: "Pays via PhonePe UPI",
      },
    }),
    prisma.customer.create({
      data: {
        shopId: kiranaShop.id,
        name: "Karthik Reddy",
        phone: "+91 99850 44123",
        address: "Madhapur",
        notes: "Tiffin center bulk buyer",
      },
    }),
  ]);

  const kSalesSeed = [
    { prod: kProducts[0], cust: kCustomers[0], qty: 2, mode: "UPI", days: 0, hr: 9, min: 30 },
    { prod: kProducts[1], cust: kCustomers[1], qty: 4, mode: "UPI", days: 0, hr: 11, min: 15 },
    { prod: kProducts[2], cust: kCustomers[2], qty: 5, mode: "CASH", days: 1, hr: 10, min: 45 },
    { prod: kProducts[3], cust: kCustomers[0], qty: 3, mode: "CREDIT", days: 2, hr: 17, min: 20 },
    { prod: kProducts[4], cust: kCustomers[1], qty: 2, mode: "UPI", days: 3, hr: 15, min: 10 },
    { prod: kProducts[5], cust: kCustomers[2], qty: 4, mode: "CASH", days: 4, hr: 8, min: 50 },
  ];

  for (let idx = 0; idx < kSalesSeed.length; idx++) {
    const s = kSalesSeed[idx];
    const totalAmount = s.prod.sellingPrice * s.qty;
    const costAmount = s.prod.costPrice * s.qty;
    await prisma.sale.create({
      data: {
        shopId: kiranaShop.id,
        invoiceNo: `INV-K-${2001 + idx}`,
        productId: s.prod.id,
        itemName: s.prod.name,
        quantity: s.qty,
        unitPrice: s.prod.sellingPrice,
        totalAmount,
        costAmount,
        profitAmount: totalAmount - costAmount,
        paymentMode: s.mode,
        customerId: s.cust.id,
        customerName: s.cust.name,
        soldAt: daysAgo(s.days, s.hr, s.min),
      },
    });
  }

  await Promise.all([
    prisma.creditLedger.create({
      data: {
        shopId: kiranaShop.id,
        customerId: kCustomers[0].id,
        type: "CREDIT_GIVEN",
        amount: 2150,
        description: "Monthly rice & atta groceries (Appu)",
        paymentMode: "CREDIT",
        dueDate: daysAgo(-3),
        status: "OPEN",
        entryDate: daysAgo(2, 17, 25),
      },
    }),
    prisma.creditLedger.create({
      data: {
        shopId: kiranaShop.id,
        customerId: kCustomers[2].id,
        type: "CREDIT_GIVEN",
        amount: 1680,
        description: "Toor dal & oil bulk crate",
        paymentMode: "CREDIT",
        dueDate: daysAgo(-1),
        status: "OVERDUE",
        entryDate: daysAgo(5, 12, 0),
      },
    }),
  ]);

  await Promise.all([
    prisma.expense.create({
      data: {
        shopId: kiranaShop.id,
        title: "Auto delivery charge (Secunderabad)",
        category: "TRANSPORT",
        amount: 320,
        paymentMode: "CASH",
        vendor: "Raju Auto",
        expenseDate: daysAgo(0, 8, 30),
      },
    }),
    prisma.expense.create({
      data: {
        shopId: kiranaShop.id,
        title: "Kirana carry bags & twine",
        category: "PACKAGING",
        amount: 540,
        paymentMode: "UPI",
        vendor: "Begum Bazar Plastics",
        expenseDate: daysAgo(2, 13, 0),
      },
    }),
  ]);

  await prisma.voiceTransactionLog.create({
    data: {
      shopId: kiranaShop.id,
      rawTranscript: "Rendu Sona Masoori Rice bags Srinivas Rao ki 2960 UPI ammanu",
      detectedIntent: "RECORD_SALE",
      parsedPayload: JSON.stringify({
        intent: "RECORD_SALE",
        itemName: "Sona Masoori Rice (25kg Bag)",
        quantity: 2,
        amount: 2960,
        paymentMode: "UPI",
        detected_language: "tenglish",
      }),
      summaryText: "2× Sona Masoori Rice • ₹2,960 UPI",
      executionBadge: "Sale Logged",
      executionDetail: "Recorded ₹2,960 UPI sale & updated stock",
      amount: 2960,
      status: "CONFIRMED",
      detectedLanguage: "tenglish",
      source: "Voice",
      createdAt: daysAgo(0, 9, 30),
    },
  });

  return {
    seeded: true,
    message: "Demo user and 2 shops seeded",
    userId: demoUser.id,
    shopIds: [handloomShop.id, kiranaShop.id],
  };
}

export async function ensureSeeded(force = false) {
  return seedDemoAccount(force);
}
