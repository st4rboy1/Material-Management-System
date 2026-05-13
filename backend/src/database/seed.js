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

    // ===== Warehouses (with hierarchy) =====
    // Create parent facilities first
    const parentWarehouses = [
      {
        name: 'Houston Facility',
        code: 'WH-001',
        warehouseType: 'building',
        address: '100 Industrial Blvd',
        city: 'Houston',
        state: 'TX',
        country: 'USA',
        capacity: 10000,
      },
      {
        name: 'Dallas Facility',
        code: 'WH-003',
        warehouseType: 'building',
        address: '300 Freezer Rd',
        city: 'Dallas',
        state: 'TX',
        country: 'USA',
        capacity: 5000,
      },
      {
        name: 'Austin Facility',
        code: 'WH-004',
        warehouseType: 'building',
        address: '400 Tech Lane',
        city: 'Austin',
        state: 'TX',
        country: 'USA',
        capacity: 3000,
      },
    ];

    const createdParents = {};
    for (const w of parentWarehouses) {
      const parent = await prisma.warehouse.upsert({
        where: { code: w.code },
        update: { warehouseType: w.warehouseType },
        create: w,
      });
      createdParents[w.code] = parent;
    }

    // Create child warehouses (stock rooms and receiving rooms)
    const childWarehouses = [
      // Houston children
      {
        name: 'Main Storage',
        code: 'WH-001-SR',
        warehouseType: 'stock_room',
        parentCode: 'WH-001',
        address: '100 Industrial Blvd - Storage',
        city: 'Houston',
        state: 'TX',
        country: 'USA',
        capacity: 8000,
      },
      {
        name: 'Receiving Area',
        code: 'WH-001-REC',
        warehouseType: 'receiving_room',
        parentCode: 'WH-001',
        address: '100 Industrial Blvd - Receiving',
        city: 'Houston',
        state: 'TX',
        country: 'USA',
        capacity: 2000,
      },
      // Dallas children
      {
        name: 'Cold Storage Room',
        code: 'WH-003-SR',
        warehouseType: 'stock_room',
        parentCode: 'WH-003',
        address: '300 Freezer Rd - Cold Storage',
        city: 'Dallas',
        state: 'TX',
        country: 'USA',
        capacity: 4000,
      },
      {
        name: 'Cold Receiving',
        code: 'WH-003-REC',
        warehouseType: 'receiving_room',
        parentCode: 'WH-003',
        address: '300 Freezer Rd - Receiving',
        city: 'Dallas',
        state: 'TX',
        country: 'USA',
        capacity: 1000,
      },
      // Austin children
      {
        name: 'Electronics Vault',
        code: 'WH-004-SR',
        warehouseType: 'stock_room',
        parentCode: 'WH-004',
        address: '400 Tech Lane - Storage',
        city: 'Austin',
        state: 'TX',
        country: 'USA',
        capacity: 2500,
      },
      {
        name: 'Electronics Receiving',
        code: 'WH-004-REC',
        warehouseType: 'receiving_room',
        parentCode: 'WH-004',
        address: '400 Tech Lane - Receiving',
        city: 'Austin',
        state: 'TX',
        country: 'USA',
        capacity: 500,
      },
    ];

    const createdChildren = {};
    for (const w of childWarehouses) {
      const parentWarehouse = createdParents[w.parentCode];
      const { parentCode, ...childData } = w;
      const child = await prisma.warehouse.upsert({
        where: { code: w.code },
        update: { warehouseType: w.warehouseType, parentWarehouseId: parentWarehouse.id },
        create: {
          ...childData,
          parentWarehouseId: parentWarehouse.id,
        },
      });
      createdChildren[w.code] = child;
    }

    // Keep parent warehouses for material assignment but use receiving rooms as defaults
    const receivingWarehouses = Object.values(createdChildren).filter(
      (w) => w.warehouseType === 'receiving_room',
    );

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
      const existing = await prisma.department.findFirst({
        where: { code: d.code, companyId: null },
      });
      if (!existing) {
        await prisma.department.create({ data: d });
      }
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

    // ===== Materials (Deduplicated) =====
    // Materials are now product definitions only - warehouse assignments are in Stock table
    const materials = [
      {
        name: 'Steel Sheet 4x8',
        description: 'Hot rolled steel sheet, 4ft x 8ft, 16 gauge',
        sku: 'MAT-0001',
        barcode: '1000000001',
        categoryId: cat['Raw Materials'],
        supplierId: sup['SUP-001'],
        unit: 'pcs',
        unitPrice: 45.0,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'Aluminum Rod 1"',
        description: 'Aluminum rod, 1 inch diameter, 6ft length',
        sku: 'MAT-0002',
        barcode: '1000000002',
        categoryId: cat['Raw Materials'],
        supplierId: sup['SUP-001'],
        unit: 'pcs',
        unitPrice: 12.5,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'Copper Wire 12AWG',
        description: 'Solid copper wire, 12AWG, 500ft spool',
        sku: 'MAT-0003',
        barcode: '1000000003',
        categoryId: cat['Raw Materials'],
        supplierId: sup['SUP-003'],
        unit: 'rolls',
        unitPrice: 89.0,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'Hydrochloric Acid 37%',
        description: 'Lab grade HCl, 2.5L bottle',
        sku: 'MAT-0004',
        barcode: '1000000004',
        categoryId: cat['Chemicals'],
        supplierId: sup['SUP-002'],
        unit: 'bottles',
        unitPrice: 28.0,
        receivingWarehouseCode: 'WH-003-REC',
      },
      {
        name: 'Isopropyl Alcohol 99%',
        description: 'High purity IPA, 1 gallon',
        sku: 'MAT-0005',
        barcode: '1000000005',
        categoryId: cat['Chemicals'],
        supplierId: sup['SUP-002'],
        unit: 'gallons',
        unitPrice: 15.0,
        receivingWarehouseCode: 'WH-003-REC',
      },
      {
        name: 'Arduino Uno R3',
        description: 'Microcontroller development board',
        sku: 'MAT-0006',
        barcode: '1000000006',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        unit: 'pcs',
        unitPrice: 23.0,
        receivingWarehouseCode: 'WH-004-REC',
      },
      {
        name: 'Resistor Kit 1/4W',
        description: 'Assorted resistor kit, 1000pcs',
        sku: 'MAT-0007',
        barcode: '1000000007',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        unit: 'kits',
        unitPrice: 8.5,
        receivingWarehouseCode: 'WH-004-REC',
      },
      {
        name: 'Cardboard Box 12x12x12',
        description: 'Corrugated shipping box',
        sku: 'MAT-0008',
        barcode: '1000000008',
        categoryId: cat['Packaging'],
        supplierId: sup['SUP-004'],
        unit: 'pcs',
        unitPrice: 1.25,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'Bubble Wrap 12"x100ft',
        description: 'Protective bubble wrap roll',
        sku: 'MAT-0009',
        barcode: '1000000009',
        categoryId: cat['Packaging'],
        supplierId: sup['SUP-004'],
        unit: 'rolls',
        unitPrice: 18.0,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'Safety Goggles ANSI Z87+',
        description: 'Impact resistant safety goggles',
        sku: 'MAT-0010',
        barcode: '1000000010',
        categoryId: cat['Safety Equipment'],
        supplierId: sup['SUP-005'],
        unit: 'pcs',
        unitPrice: 7.5,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'Nitrile Gloves Large',
        description: 'Disposable nitrile gloves, box of 100',
        sku: 'MAT-0011',
        barcode: '1000000011',
        categoryId: cat['Safety Equipment'],
        supplierId: sup['SUP-005'],
        unit: 'boxes',
        unitPrice: 12.0,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'Hex Key Set Metric',
        description: 'Ball-end hex key set, 9pc metric',
        sku: 'MAT-0012',
        barcode: '1000000012',
        categoryId: cat['Tools'],
        supplierId: sup['SUP-001'],
        unit: 'sets',
        unitPrice: 14.0,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'WD-40 11oz',
        description: 'Multi-use product spray',
        sku: 'MAT-0013',
        barcode: '1000000013',
        categoryId: cat['Maintenance'],
        supplierId: sup['SUP-001'],
        unit: 'cans',
        unitPrice: 5.5,
        receivingWarehouseCode: 'WH-001-REC',
      },
      {
        name: 'LED Strip 5m RGB',
        description: '5 meter RGB LED strip, 12V',
        sku: 'MAT-0014',
        barcode: '1000000014',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        unit: 'pcs',
        unitPrice: 16.0,
        receivingWarehouseCode: 'WH-004-REC',
      },
      {
        name: 'Thermal Paste 3g',
        description: 'High performance CPU thermal compound',
        sku: 'MAT-0015',
        barcode: '1000000015',
        categoryId: cat['Electronics'],
        supplierId: sup['SUP-003'],
        unit: 'tubes',
        unitPrice: 9.0,
        receivingWarehouseCode: 'WH-004-REC',
      },
    ];

    // Material-Warehouse Stock Assignments (one per unique material-warehouse combination)
    const materialStocks = [
      // Steel Sheet 4x8 (MAT-0001)
      {
        sku: 'MAT-0001',
        warehouseCode: 'WH-001-SR',
        quantity: 250,
        min: 50,
        max: 500,
        reorder: 100,
        location: 'A-01-01',
      },
      {
        sku: 'MAT-0001',
        warehouseCode: 'WH-003-SR',
        quantity: 150,
        min: 30,
        max: 300,
        reorder: 60,
        location: 'B-03-01',
      },
      // Aluminum Rod 1" (MAT-0002)
      {
        sku: 'MAT-0002',
        warehouseCode: 'WH-001-SR',
        quantity: 180,
        min: 30,
        max: 300,
        reorder: 60,
        location: 'A-01-02',
      },
      {
        sku: 'MAT-0002',
        warehouseCode: 'WH-004-SR',
        quantity: 75,
        min: 20,
        max: 200,
        reorder: 40,
        location: 'D-03-01',
      },
      // Copper Wire 12AWG (MAT-0003)
      {
        sku: 'MAT-0003',
        warehouseCode: 'WH-001-SR',
        quantity: 45,
        min: 20,
        max: 100,
        reorder: 30,
        location: 'A-02-01',
      },
      // Hydrochloric Acid 37% (MAT-0004)
      {
        sku: 'MAT-0004',
        warehouseCode: 'WH-003-SR',
        quantity: 30,
        min: 10,
        max: 50,
        reorder: 15,
        location: 'C-01-01',
      },
      // Isopropyl Alcohol 99% (MAT-0005)
      {
        sku: 'MAT-0005',
        warehouseCode: 'WH-003-SR',
        quantity: 65,
        min: 20,
        max: 100,
        reorder: 30,
        location: 'C-01-02',
      },
      // Arduino Uno R3 (MAT-0006)
      {
        sku: 'MAT-0006',
        warehouseCode: 'WH-004-SR',
        quantity: 120,
        min: 25,
        max: 200,
        reorder: 50,
        location: 'D-01-01',
      },
      {
        sku: 'MAT-0006',
        warehouseCode: 'WH-001-SR',
        quantity: 80,
        min: 15,
        max: 150,
        reorder: 30,
        location: 'A-05-01',
      },
      // Resistor Kit 1/4W (MAT-0007)
      {
        sku: 'MAT-0007',
        warehouseCode: 'WH-004-SR',
        quantity: 85,
        min: 20,
        max: 150,
        reorder: 40,
        location: 'D-01-02',
      },
      // Cardboard Box 12x12x12 (MAT-0008)
      {
        sku: 'MAT-0008',
        warehouseCode: 'WH-003-SR',
        quantity: 500,
        min: 100,
        max: 2000,
        reorder: 200,
        location: 'B-01-01',
      },
      {
        sku: 'MAT-0008',
        warehouseCode: 'WH-001-SR',
        quantity: 300,
        min: 50,
        max: 1000,
        reorder: 150,
        location: 'A-06-01',
      },
      // Bubble Wrap 12"x100ft (MAT-0009)
      {
        sku: 'MAT-0009',
        warehouseCode: 'WH-003-SR',
        quantity: 75,
        min: 15,
        max: 100,
        reorder: 25,
        location: 'B-01-02',
      },
      // Safety Goggles ANSI Z87+ (MAT-0010)
      {
        sku: 'MAT-0010',
        warehouseCode: 'WH-001-SR',
        quantity: 200,
        min: 50,
        max: 500,
        reorder: 80,
        location: 'A-03-01',
      },
      {
        sku: 'MAT-0010',
        warehouseCode: 'WH-003-SR',
        quantity: 120,
        min: 30,
        max: 300,
        reorder: 50,
        location: 'B-04-01',
      },
      {
        sku: 'MAT-0010',
        warehouseCode: 'WH-004-SR',
        quantity: 90,
        min: 20,
        max: 200,
        reorder: 35,
        location: 'D-04-01',
      },
      // Nitrile Gloves Large (MAT-0011)
      {
        sku: 'MAT-0011',
        warehouseCode: 'WH-001-SR',
        quantity: 8,
        min: 20,
        max: 200,
        reorder: 30,
        location: 'A-03-02',
      },
      // Hex Key Set Metric (MAT-0012)
      {
        sku: 'MAT-0012',
        warehouseCode: 'WH-001-SR',
        quantity: 35,
        min: 10,
        max: 50,
        reorder: 15,
        location: 'A-04-01',
      },
      // WD-40 11oz (MAT-0013)
      {
        sku: 'MAT-0013',
        warehouseCode: 'WH-003-SR',
        quantity: 48,
        min: 12,
        max: 100,
        reorder: 20,
        location: 'B-02-01',
      },
      // LED Strip 5m RGB (MAT-0014)
      {
        sku: 'MAT-0014',
        warehouseCode: 'WH-004-SR',
        quantity: 60,
        min: 15,
        max: 100,
        reorder: 25,
        location: 'D-02-01',
      },
      // Thermal Paste 3g (MAT-0015)
      {
        sku: 'MAT-0015',
        warehouseCode: 'WH-004-SR',
        quantity: 5,
        min: 20,
        max: 150,
        reorder: 30,
        location: 'D-02-02',
      },
    ];

    // Create materials (clear existing first)
    // Transform receivingWarehouseCode to receivingWarehouseId
    await prisma.material.deleteMany({ where: {} });
    const materialsWithReceivingWarehouse = materials.map((m) => ({
      ...m,
      receivingWarehouseId: m.receivingWarehouseCode ? wh[m.receivingWarehouseCode] : null,
      receivingWarehouseCode: undefined, // Remove the temporary code field
    }));
    await prisma.material.createMany({ data: materialsWithReceivingWarehouse });

    // Create Stock records (warehouse assignments)
    await prisma.stock.deleteMany({ where: {} });
    const materialBySku = Object.fromEntries(
      (await prisma.material.findMany()).map((m) => [m.sku, m.id]),
    );
    for (const stock of materialStocks) {
      await prisma.stock.create({
        data: {
          materialId: materialBySku[stock.sku],
          warehouseId: wh[stock.warehouseCode],
          quantity: stock.quantity,
          minimumStock: stock.min,
          maximumStock: stock.max,
          reorderPoint: stock.reorder,
          warehouseLocation: stock.location,
        },
      });
    }

    // ===== Sample Transactions =====
    const adminUser = await prisma.user.findUnique({ where: { username: 'admin' } });
    if (adminUser) {
      const txnCount = await prisma.transaction.count();
      if (txnCount === 0) {
        // Get specific material IDs by SKU (materials are now decoupled from warehouses)
        const steel = await prisma.material.findFirst({ where: { sku: 'MAT-0001' } });
        const aluminum = await prisma.material.findFirst({ where: { sku: 'MAT-0002' } });
        const box = await prisma.material.findFirst({ where: { sku: 'MAT-0008' } });
        const arduino = await prisma.material.findFirst({ where: { sku: 'MAT-0006' } });
        const gloves = await prisma.material.findFirst({ where: { sku: 'MAT-0011' } });
        const copper = await prisma.material.findFirst({ where: { sku: 'MAT-0003' } });
        const goggles = await prisma.material.findFirst({ where: { sku: 'MAT-0010' } });

        const txns = [
          {
            materialId: steel.id,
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
            materialId: aluminum.id,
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
            materialId: box.id,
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
            materialId: steel.id,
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
            materialId: arduino.id,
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
            materialId: gloves.id,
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
            materialId: copper.id,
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
            materialId: goggles.id,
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
            materialId: aluminum.id,
            type: 'transfer',
            quantity: 30,
            previousQuantity: 180,
            newQuantity: 150,
            unitPrice: 12.5,
            totalPrice: 375.0,
            referenceNumber: 'TXN-20260125-001',
            notes: 'Transfer from Main to Electronics Vault',
            fromWarehouseId: wh['WH-001-SR'],
            toWarehouseId: wh['WH-004-SR'],
            performedBy: adminUser.id,
          },
          // Sample transfer transaction from boxes WH-002 to WH-001
          {
            materialId: box.id,
            type: 'transfer',
            quantity: 100,
            previousQuantity: 500,
            newQuantity: 400,
            unitPrice: 1.25,
            totalPrice: 125.0,
            referenceNumber: 'TXN-20260128-001',
            notes: 'Transfer packaging materials',
            fromWarehouseId: wh['WH-003-SR'],
            toWarehouseId: wh['WH-001-SR'],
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
