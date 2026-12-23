import { PrismaClient, TransactionType, TransactionStatus, ShrinkageReason, PurchaseOrderStatus, InvoiceStatus, ActivityAction, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const now = new Date();
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
const daysFromNow = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
const monthsAgo = (months: number, dayOfMonth = 12) => {
  const d = new Date(now.getFullYear(), now.getMonth() - months, dayOfMonth, 10, 0, 0);
  // Clamp to today if the computed date falls in the future (e.g., current month)
  return d > now ? daysAgo(2) : d;
};

async function main() {
  const adminEmail    = process.env.SEED_ADMIN_EMAIL    ?? 'admin@example.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';
  const adminName     = process.env.SEED_ADMIN_NAME     ?? 'Administrator';

  console.log('🌱 Seeding database...');

  const [adminHash, demoHash, staffHash] = await Promise.all([
    bcrypt.hash(adminPassword, 10),
    bcrypt.hash('Demo@12345', 10),
    bcrypt.hash('Staff@12345', 10),
  ]);

  // ── Users ────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: adminName,
      email: adminEmail,
      password: adminHash,
      role: UserRole.Admin,
      status: 'Active',
      workplace: 'Headquarters - Phnom Penh',
      department: 'Administration',
      twoFactorEnabled: false,
      auditLoggingEnabled: true,
    },
  });

  const demoAdmin = await prisma.user.upsert({
    where: { email: 'demo@inventorypro.app' },
    update: {
      password: demoHash,
      role: UserRole.Admin,
      status: 'Active',
      twoFactorEnabled: false,
    },
    create: {
      name: 'Demo Admin',
      email: 'demo@inventorypro.app',
      password: demoHash,
      role: UserRole.Admin,
      status: 'Active',
      workplace: 'Headquarters - Phnom Penh',
      department: 'Operations',
      phone: '+855 12 345 678',
      twoFactorEnabled: false,
      auditLoggingEnabled: true,
    },
  });

  const sokha = await prisma.user.upsert({
    where: { email: 'sokha.manager@inventorypro.app' },
    update: {},
    create: {
      name: 'Sokha Chan',
      email: 'sokha.manager@inventorypro.app',
      password: staffHash,
      role: UserRole.Warehouse_Manager,
      status: 'Active',
      workplace: 'Headquarters - Phnom Penh',
      department: 'Logistics',
      phone: '+855 17 890 123',
      twoFactorEnabled: false,
      auditLoggingEnabled: true,
    },
  });

  const dara = await prisma.user.upsert({
    where: { email: 'dara.staff@inventorypro.app' },
    update: {},
    create: {
      name: 'Dara Kim',
      email: 'dara.staff@inventorypro.app',
      password: staffHash,
      role: UserRole.Inventory_Staff,
      status: 'Active',
      workplace: 'Branch Office - Siem Reap',
      department: 'Operations',
      phone: '+855 96 456 789',
      twoFactorEnabled: false,
      auditLoggingEnabled: true,
    },
  });

  const mealea = await prisma.user.upsert({
    where: { email: 'mealea.auditor@inventorypro.app' },
    update: {},
    create: {
      name: 'Mealea Pov',
      email: 'mealea.auditor@inventorypro.app',
      password: staffHash,
      role: UserRole.Auditor,
      status: 'Active',
      workplace: 'Headquarters - Phnom Penh',
      department: 'Finance',
      phone: '+855 10 234 567',
      twoFactorEnabled: false,
      auditLoggingEnabled: true,
    },
  });

  console.log('✅ Users ready:', [admin.email, demoAdmin.email, sokha.email, dara.email, mealea.email].join(', '));

  // ── System Settings (singleton) ──────────────────────────
  await prisma.systemSettings.upsert({
    where: { id: 'system' },
    update: {},
    create: {
      id: 'system',
      lowStockThresholdPercent: 20,
      defaultCategory: 'Electronics',
    },
  });
  console.log('✅ SystemSettings ready');

  // ── Guard demo inventory seed for idempotency ────────────
  const productCount = await prisma.product.count();
  if (productCount > 0) {
    console.log(`ℹ️  Database already contains ${productCount} products — skipping demo data seed.`);
    console.log('🎉 Seeding complete!\n');
    return;
  }

  // ── Suppliers (5) ────────────────────────────────────────
  const [supTech, supFresh, supOffice, supBev, supHardware] = await Promise.all([
    prisma.supplier.create({
      data: {
        name: 'Mekong Tech Distribution',
        contact: '+855 23 880 112',
        email: 'orders@mekongtech.com.kh',
        address: 'No. 45 Monivong Blvd, Phnom Penh',
      },
    }),
    prisma.supplier.create({
      data: {
        name: 'Angkor Fresh Foods Co.',
        contact: '+855 63 761 204',
        email: 'supply@angkorfresh.com.kh',
        address: 'National Rd 6, Siem Reap',
      },
    }),
    prisma.supplier.create({
      data: {
        name: 'Phnom Penh Office Hub',
        contact: '+855 23 991 450',
        email: 'sales@ppofficehub.com.kh',
        address: 'St. 271, Toul Kork, Phnom Penh',
      },
    }),
    prisma.supplier.create({
      data: {
        name: 'Lotus Beverage Supply',
        contact: '+855 23 428 776',
        email: 'distribution@lotusbev.com.kh',
        address: 'Russian Federation Blvd, Phnom Penh',
      },
    }),
    prisma.supplier.create({
      data: {
        name: 'Bayon Hardware & Logistics',
        contact: '+855 53 952 310',
        email: 'info@bayonhardware.com.kh',
        address: 'St. 3, Battambang',
      },
    }),
  ]);
  console.log('✅ Created 5 suppliers');

  // ── Products (12) ────────────────────────────────────────
  const [
    pScanner,
    pPrinter,
    pTablet,
    pLabels,
    pCartons,
    pCoffee,
    pWater,
    pRice,
    pPalmSugar,
    pCoconutMilk,
    pPalletJack,
    pShelving,
  ] = await Promise.all([
    prisma.product.create({
      data: {
        sku: 'SKU-EL-1001',
        name: 'Barcode Scanner Pro',
        category: 'Electronics',
        unit: 'unit',
        costPrice: 125.0,
        stockQuantity: 42,
        minStock: 15,
        status: 'Active',
        supplierId: supTech.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-EL-1002',
        name: 'Thermal Label Printer',
        category: 'Electronics',
        unit: 'unit',
        costPrice: 210.0,
        stockQuantity: 8, // Low stock
        minStock: 12,
        status: 'Active',
        supplierId: supTech.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-EL-1003',
        name: 'Industrial Tablet 10"',
        category: 'Electronics',
        unit: 'unit',
        costPrice: 340.0,
        stockQuantity: 24,
        minStock: 10,
        status: 'Active',
        supplierId: supTech.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-OF-2001',
        name: 'Thermal Label Rolls 1000pc',
        category: 'Office Supplies',
        unit: 'roll',
        costPrice: 14.5,
        stockQuantity: 160,
        minStock: 50,
        status: 'Active',
        supplierId: supOffice.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-OF-2002',
        name: 'Heavy-Duty Shipping Cartons',
        category: 'Office Supplies',
        unit: 'bundle',
        costPrice: 3.2,
        stockQuantity: 35, // Low stock
        minStock: 60,
        status: 'Active',
        supplierId: supOffice.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-BV-3001',
        name: 'Premium Roasted Coffee Beans 1kg',
        category: 'Beverages',
        unit: 'bag',
        costPrice: 18.5,
        stockQuantity: 85,
        minStock: 30,
        status: 'Active',
        hasExpiration: true,
        expirationDate: daysFromNow(14), // Expiring soon
        supplierId: supBev.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-BV-3002',
        name: 'Sparkling Mineral Water 24-Pack',
        category: 'Beverages',
        unit: 'case',
        costPrice: 11.0,
        stockQuantity: 120,
        minStock: 40,
        status: 'Active',
        hasExpiration: true,
        expirationDate: daysFromNow(180),
        supplierId: supBev.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-DF-4001',
        name: 'Jasmine Rice 25kg Sack',
        category: 'Dry Food',
        unit: 'sack',
        costPrice: 24.0,
        stockQuantity: 95,
        minStock: 30,
        status: 'Active',
        hasExpiration: true,
        expirationDate: daysFromNow(120),
        supplierId: supFresh.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-DF-4002',
        name: 'Organic Palm Sugar 5kg',
        category: 'Dry Food',
        unit: 'box',
        costPrice: 16.0,
        stockQuantity: 14, // Low stock
        minStock: 20,
        status: 'Active',
        hasExpiration: true,
        expirationDate: daysFromNow(22), // Expiring soon
        supplierId: supFresh.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-FF-5001',
        name: 'Cold-Pressed Coconut Milk 1L',
        category: 'Fresh Food',
        unit: 'carton',
        costPrice: 4.5,
        stockQuantity: 18,
        minStock: 15,
        status: 'Active',
        hasExpiration: true,
        expirationDate: daysAgo(4), // Expired
        supplierId: supFresh.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-TH-6001',
        name: 'Hydraulic Pallet Jack 2.5T',
        category: 'Tools & Hardware',
        unit: 'unit',
        costPrice: 385.0,
        stockQuantity: 12,
        minStock: 4,
        status: 'Active',
        supplierId: supHardware.id,
      },
    }),
    prisma.product.create({
      data: {
        sku: 'SKU-TH-6002',
        name: 'Steel Storage Shelving Unit',
        category: 'Tools & Hardware',
        unit: 'unit',
        costPrice: 145.0,
        stockQuantity: 30,
        minStock: 10,
        status: 'Active',
        supplierId: supHardware.id,
      },
    }),
  ]);
  console.log('✅ Created 12 products');

  // ── Purchase Orders + Linked StockTransactions & Invoices ─
  // PO 1: Received (Approved IN txn + Paid Invoice)
  const po1 = await prisma.purchaseOrder.create({
    data: {
      orderNumber: 'PO-2026-001',
      productId: pScanner.id,
      productName: pScanner.name,
      supplierId: supTech.id,
      supplierName: supTech.name,
      quantity: 25,
      unitPrice: pScanner.costPrice,
      totalAmount: 25 * pScanner.costPrice,
      orderDate: monthsAgo(1, 5),
      expectedDelivery: monthsAgo(1, 12),
      status: PurchaseOrderStatus.Received,
      createdById: demoAdmin.id,
      notes: 'Quarterly restock of handheld barcode scanners.',
      autoGenerated: false,
    },
  });
  await prisma.stockTransaction.create({
    data: {
      productId: pScanner.id,
      productName: pScanner.name,
      type: TransactionType.IN,
      quantity: 25,
      date: monthsAgo(1, 12),
      userId: sokha.id,
      userName: sokha.name,
      note: 'Received against PO-2026-001',
      status: TransactionStatus.Approved,
      warehouse: 'Phnom Penh Main Warehouse',
      purchaseOrderId: po1.id,
    },
  });
  const inv1Sub = 25 * pScanner.costPrice;
  const inv1Tax = Number((inv1Sub * 0.1).toFixed(2));
  await prisma.invoice.create({
    data: {
      invoiceNumber: 'INV-2026-001',
      supplierId: supTech.id,
      supplierName: supTech.name,
      invoiceDate: monthsAgo(1, 12),
      dueDate: monthsAgo(0, 12),
      subtotal: inv1Sub,
      tax: inv1Tax,
      totalAmount: Number((inv1Sub + inv1Tax).toFixed(2)),
      status: InvoiceStatus.Paid,
      notes: 'Auto-linked invoice for PO-2026-001',
      createdById: demoAdmin.id,
      purchaseOrderId: po1.id,
      items: {
        create: [
          {
            productId: pScanner.id,
            productName: pScanner.name,
            quantity: 25,
            unitPrice: pScanner.costPrice,
            totalPrice: inv1Sub,
          },
        ],
      },
    },
  });

  // PO 2: Received (Approved IN txn + Paid Invoice)
  const po2 = await prisma.purchaseOrder.create({
    data: {
      orderNumber: 'PO-2026-002',
      productId: pWater.id,
      productName: pWater.name,
      supplierId: supBev.id,
      supplierName: supBev.name,
      quantity: 60,
      unitPrice: pWater.costPrice,
      totalAmount: 60 * pWater.costPrice,
      orderDate: monthsAgo(2, 8),
      expectedDelivery: monthsAgo(2, 15),
      status: PurchaseOrderStatus.Received,
      createdById: sokha.id,
      notes: 'Monthly beverage allocation for Phnom Penh hub.',
      autoGenerated: false,
    },
  });
  await prisma.stockTransaction.create({
    data: {
      productId: pWater.id,
      productName: pWater.name,
      type: TransactionType.IN,
      quantity: 60,
      date: monthsAgo(2, 15),
      userId: sokha.id,
      userName: sokha.name,
      note: 'Received against PO-2026-002',
      status: TransactionStatus.Approved,
      warehouse: 'Phnom Penh Main Warehouse',
      purchaseOrderId: po2.id,
    },
  });
  const inv2Sub = 60 * pWater.costPrice;
  const inv2Tax = Number((inv2Sub * 0.1).toFixed(2));
  await prisma.invoice.create({
    data: {
      invoiceNumber: 'INV-2026-002',
      supplierId: supBev.id,
      supplierName: supBev.name,
      invoiceDate: monthsAgo(2, 15),
      dueDate: monthsAgo(1, 15),
      subtotal: inv2Sub,
      tax: inv2Tax,
      totalAmount: Number((inv2Sub + inv2Tax).toFixed(2)),
      status: InvoiceStatus.Paid,
      notes: 'Auto-linked invoice for PO-2026-002',
      createdById: sokha.id,
      purchaseOrderId: po2.id,
      items: {
        create: [
          {
            productId: pWater.id,
            productName: pWater.name,
            quantity: 60,
            unitPrice: pWater.costPrice,
            totalPrice: inv2Sub,
          },
        ],
      },
    },
  });

  // PO 3: Sent (Pending IN txn + Pending Invoice — showcases atomic PO→Stock→Invoice flow)
  const po3 = await prisma.purchaseOrder.create({
    data: {
      orderNumber: 'PO-2026-003',
      productId: pPrinter.id,
      productName: pPrinter.name,
      supplierId: supTech.id,
      supplierName: supTech.name,
      quantity: 10,
      unitPrice: pPrinter.costPrice,
      totalAmount: 10 * pPrinter.costPrice,
      orderDate: daysAgo(3),
      expectedDelivery: daysFromNow(4),
      status: PurchaseOrderStatus.Sent,
      createdById: demoAdmin.id,
      notes: 'Urgent replenishment for low-stock label printers.',
      autoGenerated: false,
    },
  });
  await prisma.stockTransaction.create({
    data: {
      productId: pPrinter.id,
      productName: pPrinter.name,
      type: TransactionType.IN,
      quantity: 10,
      date: daysAgo(2),
      userId: dara.id,
      userName: dara.name,
      note: 'Pending receipt for PO-2026-003',
      status: TransactionStatus.Pending,
      warehouse: 'Phnom Penh Main Warehouse',
      purchaseOrderId: po3.id,
    },
  });
  const inv3Sub = 10 * pPrinter.costPrice;
  const inv3Tax = Number((inv3Sub * 0.1).toFixed(2));
  await prisma.invoice.create({
    data: {
      invoiceNumber: 'INV-2026-003',
      supplierId: supTech.id,
      supplierName: supTech.name,
      invoiceDate: daysAgo(3),
      dueDate: daysFromNow(27),
      subtotal: inv3Sub,
      tax: inv3Tax,
      totalAmount: Number((inv3Sub + inv3Tax).toFixed(2)),
      status: InvoiceStatus.Pending,
      notes: 'Auto-linked invoice for PO-2026-003 (awaiting stock approval)',
      createdById: demoAdmin.id,
      purchaseOrderId: po3.id,
      items: {
        create: [
          {
            productId: pPrinter.id,
            productName: pPrinter.name,
            quantity: 10,
            unitPrice: pPrinter.costPrice,
            totalPrice: inv3Sub,
          },
        ],
      },
    },
  });

  // Standalone multi-item Invoice 4 (Paid)
  const inv4Line1 = 100 * pLabels.costPrice;
  const inv4Line2 = 80 * pCartons.costPrice;
  const inv4Sub = Number((inv4Line1 + inv4Line2).toFixed(2));
  const inv4Tax = Number((inv4Sub * 0.1).toFixed(2));
  await prisma.invoice.create({
    data: {
      invoiceNumber: 'INV-2026-004',
      supplierId: supOffice.id,
      supplierName: supOffice.name,
      invoiceDate: daysAgo(20),
      dueDate: daysFromNow(10),
      subtotal: inv4Sub,
      tax: inv4Tax,
      totalAmount: Number((inv4Sub + inv4Tax).toFixed(2)),
      status: InvoiceStatus.Paid,
      notes: 'Packaging and shipping consumables bundle.',
      createdById: demoAdmin.id,
      items: {
        create: [
          {
            productId: pLabels.id,
            productName: pLabels.name,
            quantity: 100,
            unitPrice: pLabels.costPrice,
            totalPrice: inv4Line1,
          },
          {
            productId: pCartons.id,
            productName: pCartons.name,
            quantity: 80,
            unitPrice: pCartons.costPrice,
            totalPrice: inv4Line2,
          },
        ],
      },
    },
  });

  // Standalone multi-item Invoice 5 (Pending)
  const inv5Line1 = 4 * pPalletJack.costPrice;
  const inv5Line2 = 12 * pShelving.costPrice;
  const inv5Sub = Number((inv5Line1 + inv5Line2).toFixed(2));
  const inv5Tax = Number((inv5Sub * 0.1).toFixed(2));
  await prisma.invoice.create({
    data: {
      invoiceNumber: 'INV-2026-005',
      supplierId: supHardware.id,
      supplierName: supHardware.name,
      invoiceDate: daysAgo(6),
      dueDate: daysFromNow(24),
      subtotal: inv5Sub,
      tax: inv5Tax,
      totalAmount: Number((inv5Sub + inv5Tax).toFixed(2)),
      status: InvoiceStatus.Pending,
      notes: 'Warehouse expansion equipment — Siem Reap branch.',
      createdById: sokha.id,
      items: {
        create: [
          {
            productId: pPalletJack.id,
            productName: pPalletJack.name,
            quantity: 4,
            unitPrice: pPalletJack.costPrice,
            totalPrice: inv5Line1,
          },
          {
            productId: pShelving.id,
            productName: pShelving.name,
            quantity: 12,
            unitPrice: pShelving.costPrice,
            totalPrice: inv5Line2,
          },
        ],
      },
    },
  });
  console.log('✅ Created 3 purchase orders and 5 invoices');

  // ── Additional Stock Transactions (6-month history) ──────
  // Ensure every month across the last 6 months has both IN and OUT movements
  // plus TRANSFER, SHRINKAGE, and a Pending approval item from Dara Kim.
  await prisma.stockTransaction.createMany({
    data: [
      // Month -5
      {
        productId: pRice.id,
        productName: pRice.name,
        type: TransactionType.IN,
        quantity: 80,
        date: monthsAgo(5, 6),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Seasonal jasmine rice intake',
        status: TransactionStatus.Approved,
        warehouse: 'Phnom Penh Main Warehouse',
      },
      {
        productId: pLabels.id,
        productName: pLabels.name,
        type: TransactionType.OUT,
        quantity: 45,
        date: monthsAgo(5, 19),
        userId: dara.id,
        userName: dara.name,
        note: 'Dispatched to fulfillment counters',
        status: TransactionStatus.Approved,
        warehouse: 'Phnom Penh Main Warehouse',
      },
      // Month -4
      {
        productId: pCoffee.id,
        productName: pCoffee.name,
        type: TransactionType.IN,
        quantity: 65,
        date: monthsAgo(4, 9),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Coffee beans shipment from distributor',
        status: TransactionStatus.Approved,
        warehouse: 'Siem Reap Warehouse',
      },
      {
        productId: pRice.id,
        productName: pRice.name,
        type: TransactionType.OUT,
        quantity: 38,
        date: monthsAgo(4, 21),
        userId: dara.id,
        userName: dara.name,
        note: 'Regional wholesale dispatch',
        status: TransactionStatus.Approved,
        warehouse: 'Phnom Penh Main Warehouse',
      },
      // Month -3
      {
        productId: pTablet.id,
        productName: pTablet.name,
        type: TransactionType.IN,
        quantity: 30,
        date: monthsAgo(3, 5),
        userId: demoAdmin.id,
        userName: demoAdmin.name,
        note: 'Barcode tablet rollout stock',
        status: TransactionStatus.Approved,
        warehouse: 'Phnom Penh Main Warehouse',
      },
      {
        productId: pCartons.id,
        productName: pCartons.name,
        type: TransactionType.OUT,
        quantity: 55,
        date: monthsAgo(3, 18),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Monthly packing fulfillment',
        status: TransactionStatus.Approved,
        warehouse: 'Battambang Warehouse',
      },
      // Month -2 (supplements PO-2026-002 IN)
      {
        productId: pShelving.id,
        productName: pShelving.name,
        type: TransactionType.IN,
        quantity: 18,
        date: monthsAgo(2, 7),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Storage racking installation batch',
        status: TransactionStatus.Approved,
        warehouse: 'Battambang Warehouse',
      },
      {
        productId: pCoffee.id,
        productName: pCoffee.name,
        type: TransactionType.OUT,
        quantity: 42,
        date: monthsAgo(2, 22),
        userId: dara.id,
        userName: dara.name,
        note: 'Cafe partner orders',
        status: TransactionStatus.Approved,
        warehouse: 'Siem Reap Warehouse',
      },
      // Month -1 (supplements PO-2026-001 IN)
      {
        productId: pLabels.id,
        productName: pLabels.name,
        type: TransactionType.IN,
        quantity: 100,
        date: monthsAgo(1, 10),
        userId: demoAdmin.id,
        userName: demoAdmin.name,
        note: 'Received per INV-2026-004',
        status: TransactionStatus.Approved,
        warehouse: 'Phnom Penh Main Warehouse',
      },
      {
        productId: pWater.id,
        productName: pWater.name,
        type: TransactionType.OUT,
        quantity: 50,
        date: monthsAgo(1, 23),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Hospitality bulk order',
        status: TransactionStatus.Approved,
        warehouse: 'Sihanoukville Warehouse',
      },
      // Current month IN & OUT
      {
        productId: pPalmSugar.id,
        productName: pPalmSugar.name,
        type: TransactionType.IN,
        quantity: 32,
        date: daysAgo(12),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Organic palm sugar harvest lot',
        status: TransactionStatus.Approved,
        warehouse: 'Siem Reap Warehouse',
      },
      {
        productId: pScanner.id,
        productName: pScanner.name,
        type: TransactionType.OUT,
        quantity: 14,
        date: daysAgo(8),
        userId: dara.id,
        userName: dara.name,
        note: 'Issued to retail checkpoints',
        status: TransactionStatus.Approved,
        warehouse: 'Phnom Penh Main Warehouse',
      },
      {
        productId: pRice.id,
        productName: pRice.name,
        type: TransactionType.OUT,
        quantity: 28,
        date: daysAgo(4),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Supermarket chain delivery',
        status: TransactionStatus.Approved,
        warehouse: 'Phnom Penh Main Warehouse',
      },
      // Transfers (2)
      {
        productId: pTablet.id,
        productName: pTablet.name,
        type: TransactionType.TRANSFER,
        quantity: 6,
        date: daysAgo(18),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Rebalance tablets to coastal branch',
        status: TransactionStatus.Approved,
        warehouse: 'Sihanoukville Warehouse',
        fromWarehouse: 'Phnom Penh Main Warehouse',
        toWarehouse: 'Sihanoukville Warehouse',
      },
      {
        productId: pLabels.id,
        productName: pLabels.name,
        type: TransactionType.TRANSFER,
        quantity: 30,
        date: daysAgo(9),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Weekly stock replenishment',
        status: TransactionStatus.Approved,
        warehouse: 'Siem Reap Warehouse',
        fromWarehouse: 'Phnom Penh Main Warehouse',
        toWarehouse: 'Siem Reap Warehouse',
      },
      // Shrinkage within last 30 days (2)
      {
        productId: pCartons.id,
        productName: pCartons.name,
        type: TransactionType.SHRINKAGE,
        quantity: 5,
        date: daysAgo(11),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Water-damaged bundles during rainy transit',
        status: TransactionStatus.Approved,
        warehouse: 'Battambang Warehouse',
        shrinkageReason: ShrinkageReason.Damaged,
      },
      {
        productId: pCoconutMilk.id,
        productName: pCoconutMilk.name,
        type: TransactionType.SHRINKAGE,
        quantity: 4,
        date: daysAgo(3),
        userId: sokha.id,
        userName: sokha.name,
        note: 'Removed past-expiration cartons from cold shelf',
        status: TransactionStatus.Approved,
        warehouse: 'Siem Reap Warehouse',
        shrinkageReason: ShrinkageReason.Expired,
      },
      // Pending transaction from Inventory_Staff for recruiter approval test
      {
        productId: pCoffee.id,
        productName: pCoffee.name,
        type: TransactionType.OUT,
        quantity: 12,
        date: daysAgo(1),
        userId: dara.id,
        userName: dara.name,
        note: 'Urgent dispatch request for Siem Reap partner cafe',
        status: TransactionStatus.Pending,
        warehouse: 'Siem Reap Warehouse',
      },
    ],
  });
  console.log('✅ Created 21 total stock transactions (including PO-linked, transfers, shrinkage & pending)');

  // ── User Activity Logs (6) ───────────────────────────────
  await prisma.userActivityLog.createMany({
    data: [
      {
        userId: demoAdmin.id,
        userName: demoAdmin.name,
        action: ActivityAction.Login,
        timestamp: daysAgo(6),
        ipAddress: '203.189.132.45',
        device: 'Chrome on macOS',
        location: 'Phnom Penh, KH',
      },
      {
        userId: demoAdmin.id,
        userName: demoAdmin.name,
        action: ActivityAction.Logout,
        timestamp: daysAgo(5),
        ipAddress: '203.189.132.45',
        device: 'Chrome on macOS',
        location: 'Phnom Penh, KH',
      },
      {
        userId: sokha.id,
        userName: sokha.name,
        action: ActivityAction.Login,
        timestamp: daysAgo(4),
        ipAddress: '110.74.212.19',
        device: 'Safari on iPadOS',
        location: 'Phnom Penh, KH',
      },
      {
        userId: dara.id,
        userName: dara.name,
        action: ActivityAction.Login,
        timestamp: daysAgo(2),
        ipAddress: '175.100.41.88',
        device: 'Chrome on Windows',
        location: 'Siem Reap, KH',
      },
      {
        userId: mealea.id,
        userName: mealea.name,
        action: ActivityAction.Login,
        timestamp: daysAgo(1),
        ipAddress: '203.189.132.60',
        device: 'Edge on Windows',
        location: 'Phnom Penh, KH',
      },
      {
        userId: mealea.id,
        userName: mealea.name,
        action: ActivityAction.Logout,
        timestamp: daysAgo(1),
        ipAddress: '203.189.132.60',
        device: 'Edge on Windows',
        location: 'Phnom Penh, KH',
      },
    ],
  });
  console.log('✅ Created 6 user activity logs');

  console.log('\n📋 Recruiter Demo Credentials:');
  console.log('   Email   : demo@inventorypro.app');
  console.log('   Password: (set to Demo@12345)');
  console.log('🎉 Seeding complete!\n');
}

main()
  .catch(e => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
