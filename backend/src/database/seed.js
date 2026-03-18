const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');

async function seed() {
  try {
    console.log('\u{1F331} Seeding database...');

    // ===== Roles =====
    const roleData = [
      { name: 'admin', description: 'Full system access' },
      { name: 'manager', description: 'Management access with approval capabilities' },
      { name: 'staff', description: 'Basic operational access' },
    ];
    for (const r of roleData) {
      await prisma.role.upsert({ where: { name: r.name }, update: {}, create: r });
    }
    const adminRole = await prisma.role.findUnique({ where: { name: 'admin' } });
    const managerRole = await prisma.role.findUnique({ where: { name: 'manager' } });
    const staffRole = await prisma.role.findUnique({ where: { name: 'staff' } });

    // ===== Users (password: "Password123!") =====
    const hash = await bcrypt.hash('Password123!', 12);
    const users = [
      {
        username: 'admin',
        email: 'admin@mms.com',
        passwordHash: hash,
        firstName: 'System',
        lastName: 'Admin',
        roleId: adminRole.id,
      },
      {
        username: 'manager',
        email: 'manager@mms.com',
        passwordHash: hash,
        firstName: 'John',
        lastName: 'Manager',
        roleId: managerRole.id,
      },
      {
        username: 'staff1',
        email: 'staff1@mms.com',
        passwordHash: hash,
        firstName: 'Jane',
        lastName: 'Staff',
        roleId: staffRole.id,
      },
      {
        username: 'staff2',
        email: 'staff2@mms.com',
        passwordHash: hash,
        firstName: 'Bob',
        lastName: 'Worker',
        roleId: staffRole.id,
      },
    ];
    for (const u of users) {
      await prisma.user.upsert({ where: { username: u.username }, update: {}, create: u });
    }

    // ===== Categories =====
    const categories = [
      { name: 'Raw Materials', description: 'Unprocessed materials used in production' },
      { name: 'Chemicals', description: 'Chemical substances and compounds' },
      { name: 'Electronics', description: 'Electronic components and parts' },
      { name: 'Packaging', description: 'Packaging materials and supplies' },
      { name: 'Tools', description: 'Hand tools and power tools' },
      { name: 'Safety Equipment', description: 'PPE and safety gear' },
      { name: 'Office Supplies', description: 'General office consumables' },
      { name: 'Maintenance', description: 'Maintenance and repair supplies' },
    ];
    for (const c of categories) {
      await prisma.category.upsert({ where: { name: c.name }, update: {}, create: c });
    }

    // ===== Warehouses =====
    const warehouses = [
      {
        name: 'Main Warehouse',
        code: 'WH-001',
        address: '100 Industrial Blvd',
        city: 'Houston',
        state: 'TX',
        country: 'USA',
        capacity: 10000,
      },
      {
        name: 'Secondary Storage',
        code: 'WH-002',
        address: '200 Commerce St',
        city: 'Houston',
        state: 'TX',
        country: 'USA',
        capacity: 5000,
      },
      {
        name: 'Cold Storage',
        code: 'WH-003',
        address: '300 Freezer Rd',
        city: 'Dallas',
        state: 'TX',
        country: 'USA',
        capacity: 2000,
      },
      {
        name: 'Electronics Vault',
        code: 'WH-004',
        address: '400 Tech Lane',
        city: 'Austin',
        state: 'TX',
        country: 'USA',
        capacity: 3000,
      },
    ];
    for (const w of warehouses) {
      await prisma.warehouse.upsert({ where: { code: w.code }, update: {}, create: w });
    }

    // ===== Departments =====
    const departmentData = [
      {
        name: 'Information Technology',
        code: 'IT',
        description: 'IT infrastructure and software development',
      },
      {
        name: 'Production',
        code: 'PROD',
        description: 'Manufacturing and production floor operations',
      },
      {
        name: 'Research & Development',
        code: 'RD',
        description: 'New product research and development',
      },
      { name: 'Maintenance', code: 'MAINT', description: 'Facility and equipment maintenance' },
      {
        name: 'Administration',
        code: 'ADMIN',
        description: 'Administrative and office operations',
      },
      { name: 'Logistics', code: 'LOGIS', description: 'Shipping, receiving, and distribution' },
    ];
    for (const d of departmentData) {
      await prisma.department.upsert({ where: { code: d.code }, update: {}, create: d });
    }

    // ===== Suppliers =====
    const suppliers = [
      {
        name: 'Global Materials Inc.',
        code: 'SUP-001',
        contactPerson: 'Alice Johnson',
        email: 'alice@globalmat.com',
        phone: '+1-555-0101',
        address: '50 Supply Chain Dr',
        city: 'Chicago',
        state: 'IL',
        country: 'USA',
        paymentTerms: 'NET30',
        rating: 4.5,
      },
      {
        name: 'ChemPro Solutions',
        code: 'SUP-002',
        contactPerson: 'Bob Chen',
        email: 'bob@chempro.com',
        phone: '+1-555-0102',
        address: '75 Chemical Way',
        city: 'Newark',
        state: 'NJ',
        country: 'USA',
        paymentTerms: 'NET45',
        rating: 4.2,
      },
      {
        name: 'TechParts Ltd.',
        code: 'SUP-003',
        contactPerson: 'Carol White',
        email: 'carol@techparts.com',
        phone: '+1-555-0103',
        address: '120 Silicon Ct',
        city: 'San Jose',
        state: 'CA',
        country: 'USA',
        paymentTerms: 'NET30',
        rating: 4.8,
      },
      {
        name: 'PackRight Co.',
        code: 'SUP-004',
        contactPerson: 'David Park',
        email: 'david@packright.com',
        phone: '+1-555-0104',
        address: '88 Box St',
        city: 'Memphis',
        state: 'TN',
        country: 'USA',
        paymentTerms: 'NET15',
        rating: 3.9,
      },
      {
        name: 'SafetyFirst Equipment',
        code: 'SUP-005',
        contactPerson: 'Eva Martinez',
        email: 'eva@safetyfirst.com',
        phone: '+1-555-0105',
        address: '95 Guard Blvd',
        city: 'Atlanta',
        state: 'GA',
        country: 'USA',
        paymentTerms: 'NET30',
        rating: 4.6,
      },
    ];
    for (const s of suppliers) {
      await prisma.supplier.upsert({ where: { code: s.code }, update: {}, create: s });
    }

    // Fetch lookup IDs
    const cat = {};
    for (const c of await prisma.category.findMany()) cat[c.name] = c.id;
    const sup = {};
    for (const s of await prisma.supplier.findMany()) sup[s.code] = s.id;
    const wh = {};
    for (const w of await prisma.warehouse.findMany()) wh[w.code] = w.id;
    const dept = {};
    for (const d of await prisma.department.findMany()) dept[d.code] = d.id;

    // ===== Materials =====
    const materials = [
      {
        name: 'Steel Sheet 4x8',
        description: 'Hot rolled steel sheet, 4ft x 8ft, 16 gauge',
        sku: 'MAT-0001',
        barcode: '1000000001',
        categoryId: cat['Raw Materials'],
        supplierId: sup['SUP-001'],
        warehouseId: wh['WH-001'],
        quantity: 250,
        unit: 'pcs',
        unitPrice: 45.0,
        minimumStock: 50,
        maximumStock: 500,
        reorderPoint: 100,
        warehouseLocation: 'A-01-01',
      },
      {
        name: 'Steel Sheet 4x8',
        description: 'Hot rolled steel sheet, 4ft x 8ft, 16 gauge',
        sku: 'MAT-0001',
        barcode: '1000000001',
        categoryId: cat['Raw Materials'],
        supplierId: sup['SUP-001'],
        warehouseId: wh['WH-002'],
        quantity: 150,
        unit: 'pcs',
        unitPrice: 45.0,
        minimumStock: 30,
        maximumStock: 300,
        reorderPoint: 60,
        warehouseLocation: 'B-03-01',
      },
      {
        name: 'Aluminum Rod 1"',
        description: 'Aluminum rod, 1 inch diameter, 6ft length',
        sku: 'MAT-0002',
        barcode: '1000000002',
        categoryId: cat['Raw Materials'],
        supplierId: sup['SUP-001'],
        warehouseId: wh['WH-001'],
        quantity: 180,
        unit: 'pcs',
        unitPrice: 12.5,
        minimumStock: 30,
        maximumStock: 300,
        reorderPoint: 60,
        warehouseLocation: 'A-01-02',
      },
      {
        name: 'Aluminum Rod 1"',
        description: 'Aluminum rod, 1 inch diameter, 6ft length',
        sku: 'MAT-0002',
        barcode: '1000000002',
        categoryId: cat['Raw Materials'],
        supplierId: sup['SUP-001'],
        warehouseId: wh['WH-004'],
        quantity: 75,
        unit: 'pcs',
        unitPrice: 12.5,
        minimumStock: 20,
        maximumStock: 200,
        reorderPoint: 40,
        warehouseLocation: 'D-03-01',
      },
      {
        name: 'Copper Wire 12AWG',
        description: 'Solid copper wire, 12AWG, 500ft spool',
        sku: 'MAT-0003',
        barcode: '1000000003',
        categoryId: cat['Raw Materials'],
        supplierId: sup['SUP-003'],
        warehouseId: wh['WH-001'],
        quantity: 45,
        unit: 'rolls',
        unitPrice: 89.0,
        minimumStock: 20,
        maximumStock: 100,
        reorderPoint: 30,
        warehouseLocation: 'A-02-01',
      },
      {
        name: 'Hydrochloric Acid 37%',
        description: 'Lab grade HCl, 2.5L bottle',
        sku: 'MAT-0004',
        barcode: '1000000004',
        categoryId: cat['Chemicals'],
        supplierId: sup['SUP-002'],
        warehouseId: wh['WH-003'],
        quantity: 30,
        unit: 'bottles',
        unitPrice: 28.0,
        minimumStock: 10,
        maximumStock: 50,
        reorderPoint: 15,
        warehouseLocation: 'C-01-01',
      },
      {
        name: 'Isopropyl Alcohol 99%',
        description: 'High purity IPA, 1 gallon',
        sku: 'MAT-0005',
        barcode: '1000000005',
        categoryId: cat['Chemicals'],
        supplierId: sup['SUP-002'],
        warehouseId: wh['WH-003'],
        quantity: 65,
        unit: 'gallons',
        unitPrice: 15.0,
        minimumStock: 20,
        maximumStock: 100,
        reorderPoint: 30,
        warehouseLocation: 'C-01-02',
      },
      {
        name: 'Arduino Uno R3',
        description: 'Microcontroller development board',
        sku: 'MAT-0006',
        barcode: '1000000006',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        warehouseId: wh['WH-004'],
        quantity: 120,
        unit: 'pcs',
        unitPrice: 23.0,
        minimumStock: 25,
        maximumStock: 200,
        reorderPoint: 50,
        warehouseLocation: 'D-01-01',
      },
      {
        name: 'Arduino Uno R3',
        description: 'Microcontroller development board',
        sku: 'MAT-0006',
        barcode: '1000000006',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        warehouseId: wh['WH-001'],
        quantity: 80,
        unit: 'pcs',
        unitPrice: 23.0,
        minimumStock: 15,
        maximumStock: 150,
        reorderPoint: 30,
        warehouseLocation: 'A-05-01',
      },
      {
        name: 'Resistor Kit 1/4W',
        description: 'Assorted resistor kit, 1000pcs',
        sku: 'MAT-0007',
        barcode: '1000000007',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        warehouseId: wh['WH-004'],
        quantity: 85,
        unit: 'kits',
        unitPrice: 8.5,
        minimumStock: 20,
        maximumStock: 150,
        reorderPoint: 40,
        warehouseLocation: 'D-01-02',
      },
      {
        name: 'Cardboard Box 12x12x12',
        description: 'Corrugated shipping box',
        sku: 'MAT-0008',
        barcode: '1000000008',
        categoryId: cat['Packaging'],
        supplierId: sup['SUP-004'],
        warehouseId: wh['WH-002'],
        quantity: 500,
        unit: 'pcs',
        unitPrice: 1.25,
        minimumStock: 100,
        maximumStock: 2000,
        reorderPoint: 200,
        warehouseLocation: 'B-01-01',
      },
      {
        name: 'Cardboard Box 12x12x12',
        description: 'Corrugated shipping box',
        sku: 'MAT-0008',
        barcode: '1000000008',
        categoryId: cat['Packaging'],
        supplierId: sup['SUP-004'],
        warehouseId: wh['WH-001'],
        quantity: 300,
        unit: 'pcs',
        unitPrice: 1.25,
        minimumStock: 50,
        maximumStock: 1000,
        reorderPoint: 150,
        warehouseLocation: 'A-06-01',
      },
      {
        name: 'Bubble Wrap 12"x100ft',
        description: 'Protective bubble wrap roll',
        sku: 'MAT-0009',
        barcode: '1000000009',
        categoryId: cat['Packaging'],
        supplierId: sup['SUP-004'],
        warehouseId: wh['WH-002'],
        quantity: 75,
        unit: 'rolls',
        unitPrice: 18.0,
        minimumStock: 15,
        maximumStock: 100,
        reorderPoint: 25,
        warehouseLocation: 'B-01-02',
      },
      {
        name: 'Safety Goggles ANSI Z87+',
        description: 'Impact resistant safety goggles',
        sku: 'MAT-0010',
        barcode: '1000000010',
        categoryId: cat['Safety Equipment'],
        supplierId: sup['SUP-005'],
        warehouseId: wh['WH-001'],
        quantity: 200,
        unit: 'pcs',
        unitPrice: 7.5,
        minimumStock: 50,
        maximumStock: 500,
        reorderPoint: 80,
        warehouseLocation: 'A-03-01',
      },
      {
        name: 'Safety Goggles ANSI Z87+',
        description: 'Impact resistant safety goggles',
        sku: 'MAT-0010',
        barcode: '1000000010',
        categoryId: cat['Safety Equipment'],
        supplierId: sup['SUP-005'],
        warehouseId: wh['WH-002'],
        quantity: 120,
        unit: 'pcs',
        unitPrice: 7.5,
        minimumStock: 30,
        maximumStock: 300,
        reorderPoint: 50,
        warehouseLocation: 'B-04-01',
      },
      {
        name: 'Safety Goggles ANSI Z87+',
        description: 'Impact resistant safety goggles',
        sku: 'MAT-0010',
        barcode: '1000000010',
        categoryId: cat['Safety Equipment'],
        supplierId: sup['SUP-005'],
        warehouseId: wh['WH-004'],
        quantity: 90,
        unit: 'pcs',
        unitPrice: 7.5,
        minimumStock: 20,
        maximumStock: 200,
        reorderPoint: 35,
        warehouseLocation: 'D-04-01',
      },
      {
        name: 'Nitrile Gloves Large',
        description: 'Disposable nitrile gloves, box of 100',
        sku: 'MAT-0011',
        barcode: '1000000011',
        categoryId: cat['Safety Equipment'],
        supplierId: sup['SUP-005'],
        warehouseId: wh['WH-001'],
        quantity: 8,
        unit: 'boxes',
        unitPrice: 12.0,
        minimumStock: 20,
        maximumStock: 200,
        reorderPoint: 30,
        warehouseLocation: 'A-03-02',
      },
      {
        name: 'Hex Key Set Metric',
        description: 'Ball-end hex key set, 9pc metric',
        sku: 'MAT-0012',
        barcode: '1000000012',
        categoryId: cat['Tools'],
        supplierId: sup['SUP-001'],
        warehouseId: wh['WH-001'],
        quantity: 35,
        unit: 'sets',
        unitPrice: 14.0,
        minimumStock: 10,
        maximumStock: 50,
        reorderPoint: 15,
        warehouseLocation: 'A-04-01',
      },
      {
        name: 'WD-40 11oz',
        description: 'Multi-use product spray',
        sku: 'MAT-0013',
        barcode: '1000000013',
        categoryId: cat['Maintenance'],
        supplierId: sup['SUP-001'],
        warehouseId: wh['WH-002'],
        quantity: 48,
        unit: 'cans',
        unitPrice: 5.5,
        minimumStock: 12,
        maximumStock: 100,
        reorderPoint: 20,
        warehouseLocation: 'B-02-01',
      },
      {
        name: 'LED Strip 5m RGB',
        description: '5 meter RGB LED strip, 12V',
        sku: 'MAT-0014',
        barcode: '1000000014',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        warehouseId: wh['WH-004'],
        quantity: 60,
        unit: 'pcs',
        unitPrice: 16.0,
        minimumStock: 15,
        maximumStock: 100,
        reorderPoint: 25,
        warehouseLocation: 'D-02-01',
      },
      {
        name: 'Thermal Paste 3g',
        description: 'High performance CPU thermal compound',
        sku: 'MAT-0015',
        barcode: '1000000015',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        warehouseId: wh['WH-004'],
        quantity: 5,
        unit: 'tubes',
        unitPrice: 9.0,
        minimumStock: 20,
        maximumStock: 150,
        reorderPoint: 30,
        warehouseLocation: 'D-02-02',
      },
    ];

    // Create materials using createMany since we now have non-unique SKUs
    await prisma.material.deleteMany({ where: {} }); // Clear existing materials first
    await prisma.material.createMany({ data: materials });

    // ===== Sample Transactions =====
    const adminUser = await prisma.user.findUnique({ where: { username: 'admin' } });
    if (adminUser) {
      const txnCount = await prisma.transaction.count();
      if (txnCount === 0) {
        // Get specific material IDs by SKU and warehouse for transactions
        const steelWH1 = await prisma.material.findFirst({
          where: { sku: 'MAT-0001', warehouseId: wh['WH-001'] },
        });
        const steelWH2 = await prisma.material.findFirst({
          where: { sku: 'MAT-0001', warehouseId: wh['WH-002'] },
        });
        const aluminumWH1 = await prisma.material.findFirst({
          where: { sku: 'MAT-0002', warehouseId: wh['WH-001'] },
        });
        const aluminumWH4 = await prisma.material.findFirst({
          where: { sku: 'MAT-0002', warehouseId: wh['WH-004'] },
        });
        const boxWH2 = await prisma.material.findFirst({
          where: { sku: 'MAT-0008', warehouseId: wh['WH-002'] },
        });
        const boxWH1 = await prisma.material.findFirst({
          where: { sku: 'MAT-0008', warehouseId: wh['WH-001'] },
        });
        const arduinoWH4 = await prisma.material.findFirst({
          where: { sku: 'MAT-0006', warehouseId: wh['WH-004'] },
        });
        const arduinoWH1 = await prisma.material.findFirst({
          where: { sku: 'MAT-0006', warehouseId: wh['WH-001'] },
        });
        const glovesWH1 = await prisma.material.findFirst({
          where: { sku: 'MAT-0011', warehouseId: wh['WH-001'] },
        });
        const copperWH1 = await prisma.material.findFirst({
          where: { sku: 'MAT-0003', warehouseId: wh['WH-001'] },
        });
        const gogglesWH1 = await prisma.material.findFirst({
          where: { sku: 'MAT-0010', warehouseId: wh['WH-001'] },
        });

        const txns = [
          {
            materialId: steelWH1.id,
            type: 'purchase',
            quantity: 100,
            previousQuantity: 150,
            newQuantity: 250,
            unitPrice: 45.0,
            totalPrice: 4500.0,
            referenceNumber: 'TXN-20260101-001',
            notes: 'Initial stock purchase - Main Warehouse',
            performedBy: adminUser.id,
          },
          {
            materialId: aluminumWH1.id,
            type: 'purchase',
            quantity: 80,
            previousQuantity: 100,
            newQuantity: 180,
            unitPrice: 12.5,
            totalPrice: 1000.0,
            referenceNumber: 'TXN-20260105-001',
            notes: 'Restocking aluminum - Main Warehouse',
            performedBy: adminUser.id,
          },
          {
            materialId: boxWH2.id,
            type: 'purchase',
            quantity: 200,
            previousQuantity: 300,
            newQuantity: 500,
            unitPrice: 1.25,
            totalPrice: 250.0,
            referenceNumber: 'TXN-20260110-001',
            notes: 'Bulk purchase - Secondary Storage',
            performedBy: adminUser.id,
          },
          {
            materialId: steelWH1.id,
            type: 'issue',
            quantity: 25,
            previousQuantity: 275,
            newQuantity: 250,
            unitPrice: 45.0,
            totalPrice: 1125.0,
            referenceNumber: 'TXN-20260112-001',
            notes: 'Issued to production floor A',
            departmentId: dept['PROD'],
            performedBy: adminUser.id,
          },
          {
            materialId: arduinoWH4.id,
            type: 'issue',
            quantity: 10,
            previousQuantity: 130,
            newQuantity: 120,
            unitPrice: 23.0,
            totalPrice: 230.0,
            referenceNumber: 'TXN-20260115-001',
            notes: 'Issued for R&D project - Electronics Vault',
            departmentId: dept['RD'],
            performedBy: adminUser.id,
          },
          {
            materialId: glovesWH1.id,
            type: 'issue',
            quantity: 5,
            previousQuantity: 13,
            newQuantity: 8,
            unitPrice: 12.0,
            totalPrice: 60.0,
            referenceNumber: 'TXN-20260118-001',
            notes: 'Issued to lab - Main Warehouse',
            departmentId: dept['RD'],
            performedBy: adminUser.id,
          },
          {
            materialId: copperWH1.id,
            type: 'return',
            quantity: 5,
            previousQuantity: 40,
            newQuantity: 45,
            unitPrice: 89.0,
            totalPrice: 445.0,
            referenceNumber: 'TXN-20260120-001',
            notes: 'Returned unused from project',
            performedBy: adminUser.id,
          },
          {
            materialId: gogglesWH1.id,
            type: 'purchase',
            quantity: 50,
            previousQuantity: 150,
            newQuantity: 200,
            unitPrice: 7.5,
            totalPrice: 375.0,
            referenceNumber: 'TXN-20260122-001',
            notes: 'Safety equipment restock',
            performedBy: adminUser.id,
          },
          // Sample transfer transaction from aluminum WH-001 to WH-004
          {
            materialId: aluminumWH1.id,
            type: 'transfer',
            quantity: 30,
            previousQuantity: 180,
            newQuantity: 150,
            unitPrice: 12.5,
            totalPrice: 375.0,
            referenceNumber: 'TXN-20260125-001',
            notes: 'Transfer from Main to Electronics Vault',
            fromWarehouseId: wh['WH-001'],
            toWarehouseId: wh['WH-004'],
            performedBy: adminUser.id,
          },
          // Sample transfer transaction from boxes WH-002 to WH-001
          {
            materialId: boxWH2.id,
            type: 'transfer',
            quantity: 100,
            previousQuantity: 500,
            newQuantity: 400,
            unitPrice: 1.25,
            totalPrice: 125.0,
            referenceNumber: 'TXN-20260128-001',
            notes: 'Transfer packaging materials',
            fromWarehouseId: wh['WH-002'],
            toWarehouseId: wh['WH-001'],
            performedBy: adminUser.id,
          },
        ];
        await prisma.transaction.createMany({ data: txns });
      }

      // ===== Sample Purchase Orders =====
      const poCount = await prisma.purchaseOrder.count();
      if (poCount === 0) {
        const poData = [
          {
            orderNumber: 'PO-2026-0001',
            supplierId: sup['SUP-001'],
            warehouseId: wh['WH-001'],
            status: 'received',
            totalAmount: 6500.0,
            expectedDelivery: new Date('2026-01-15'),
            notes: 'Monthly steel and aluminum order',
            createdBy: adminUser.id,
          },
          {
            orderNumber: 'PO-2026-0002',
            supplierId: sup['SUP-003'],
            warehouseId: wh['WH-004'],
            status: 'approved',
            totalAmount: 1450.0,
            expectedDelivery: new Date('2026-02-28'),
            notes: 'Electronics components restock',
            createdBy: adminUser.id,
          },
          {
            orderNumber: 'PO-2026-0003',
            supplierId: sup['SUP-002'],
            warehouseId: wh['WH-003'],
            status: 'pending',
            totalAmount: 780.0,
            expectedDelivery: new Date('2026-03-10'),
            notes: 'Chemical supplies order',
            createdBy: adminUser.id,
          },
          {
            orderNumber: 'PO-2026-0004',
            supplierId: sup['SUP-005'],
            warehouseId: wh['WH-001'],
            status: 'pending',
            totalAmount: 2100.0,
            expectedDelivery: new Date('2026-03-15'),
            notes: 'Safety equipment bulk order',
            createdBy: adminUser.id,
          },
        ];
        await prisma.purchaseOrder.createMany({ data: poData });
      }
    }

    console.log('\u2705 Database seeded successfully!');
    console.log('\n\u{1F4CB} Sample Test Accounts:');
    console.log('  Admin:   admin@mms.com   / Password123!');
    console.log('  Manager: manager@mms.com / Password123!');
    console.log('  Staff:   staff1@mms.com  / Password123!');
  } catch (err) {
    console.error('\u274C Seeding failed:', err.message);
    throw err;
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch(() => process.exit(1));
