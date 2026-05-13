const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');

/**
 * Sample Real Data Import Script
 * 
 * This is a TEMPLATE showing how to structure a real data import.
 * Copy this file and customize it with your actual company data.
 * 
 * Usage: node src/database/seedReal.js
 * 
 * Before running:
 * 1. Clean the database: npm run clean:database
 * 2. Customize the data below with your real information
 * 3. Run this script: node src/database/seedReal.js
 */

async function seedReal() {
  try {
    console.log('📥 Importing real data...\n');

    // ===== Step 1: Create Roles (if not already exist) =====
    console.log('Step 1: Ensuring roles exist...');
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
    console.log('✅ Roles ready\n');

    // ===== Step 2: Create Companies =====
    console.log('Step 2: Creating companies...');
    const companies = [
      {
        name: 'Your Company Name',
        code: 'YC001',
        description: 'Your company description here',
      },
      // Add more companies as needed
      // {
      //   name: 'Another Company',
      //   code: 'AC001',
      //   description: 'Another company description',
      // },
    ];
    
    const companyMap = {};
    for (const c of companies) {
      const company = await prisma.company.create({ data: c });
      companyMap[c.code] = company;
      console.log(`   ✓ Created company: ${company.name}`);
    }
    console.log('✅ Companies created\n');

    // ===== Step 3: Create Users =====
    console.log('Step 3: Creating users...');
    const hash = await bcrypt.hash('SecurePassword123!', 12);
    const adminCompany = Object.values(companyMap)[0]; // First company
    
    const users = [
      {
        username: 'admin.real',
        email: 'admin@yourcompany.com',
        passwordHash: hash,
        firstName: 'Admin',
        lastName: 'User',
        roleId: adminRole.id,
        companyId: adminCompany.id,
      },
      {
        username: 'manager.real',
        email: 'manager@yourcompany.com',
        passwordHash: hash,
        firstName: 'Manager',
        lastName: 'User',
        roleId: managerRole.id,
        companyId: adminCompany.id,
      },
      // Add more users as needed
    ];
    
    const userMap = {};
    for (const u of users) {
      const user = await prisma.user.create({ data: u });
      userMap[u.username] = user;
      console.log(`   ✓ Created user: ${user.email}`);
    }
    console.log('✅ Users created\n');

    // ===== Step 4: Create Departments =====
    console.log('Step 4: Creating departments...');
    const departments = [
      {
        name: 'Warehouse',
        code: 'WH-DEPT',
        companyId: adminCompany.id,
        description: 'Warehouse and inventory management',
      },
      {
        name: 'Procurement',
        code: 'PROC-DEPT',
        companyId: adminCompany.id,
        description: 'Purchasing and supplier management',
      },
      // Add more departments as needed
    ];
    
    const departmentMap = {};
    for (const d of departments) {
      const dept = await prisma.department.create({ data: d });
      departmentMap[d.code] = dept;
      console.log(`   ✓ Created department: ${dept.name}`);
    }
    console.log('✅ Departments created\n');

    // ===== Step 5: Create Warehouses =====
    console.log('Step 5: Creating warehouses...');
    const warehouses = [
      {
        name: 'Main Warehouse',
        code: 'WH-MAIN-001',
        warehouseType: 'building',
        address: '123 Warehouse St',
        city: 'Your City',
        state: 'Your State',
        country: 'Your Country',
        capacity: 10000,
        managerId: Object.values(userMap)[0]?.id, // Assign first user as manager
      },
      // Add more warehouses as needed
    ];
    
    const warehouseMap = {};
    for (const w of warehouses) {
      const warehouse = await prisma.warehouse.create({ data: w });
      warehouseMap[w.code] = warehouse;
      console.log(`   ✓ Created warehouse: ${warehouse.name}`);
    }
    console.log('✅ Warehouses created\n');

    // ===== Step 6: Create Categories =====
    console.log('Step 6: Creating material categories...');
    const categories = [
      {
        name: 'Raw Materials',
        description: 'Unprocessed materials used in production',
      },
      {
        name: 'Components',
        description: 'Assembled components and parts',
      },
      // Add more categories as needed
    ];
    
    const categoryMap = {};
    for (const c of categories) {
      const category = await prisma.category.create({ data: c });
      categoryMap[c.name] = category;
      console.log(`   ✓ Created category: ${category.name}`);
    }
    console.log('✅ Categories created\n');

    // ===== Step 7: Create Suppliers =====
    console.log('Step 7: Creating suppliers...');
    const suppliers = [
      {
        name: 'Supplier One',
        code: 'SUPP-001',
        contactPerson: 'John Contact',
        email: 'contact@supplier1.com',
        phone: '+1-800-123-4567',
        address: '456 Supplier Ave',
        city: 'Supplier City',
        country: 'Your Country',
        paymentTerms: 'Net 30',
      },
      // Add more suppliers as needed
    ];
    
    const supplierMap = {};
    for (const s of suppliers) {
      const supplier = await prisma.supplier.create({ data: s });
      supplierMap[s.code] = supplier;
      console.log(`   ✓ Created supplier: ${supplier.name}`);
    }
    console.log('✅ Suppliers created\n');

    // ===== Step 8: Create Materials =====
    console.log('Step 8: Creating materials...');
    const materials = [
      {
        name: 'Sample Material 1',
        sku: 'SKU-001',
        barcode: 'BAR-001',
        categoryId: Object.values(categoryMap)[0]?.id,
        supplierId: Object.values(supplierMap)[0]?.id,
        receivingWarehouseId: Object.values(warehouseMap)[0]?.id,
        unit: 'pcs',
        unitPrice: '99.99',
        purchaseUnit: 'box',
        conversionFactor: '10',
      },
      // Add more materials as needed
    ];
    
    const materialMap = {};
    for (const m of materials) {
      const material = await prisma.material.create({
        data: {
          ...m,
          unitPrice: parseFloat(m.unitPrice),
          conversionFactor: m.conversionFactor ? parseFloat(m.conversionFactor) : null,
        },
      });
      materialMap[m.sku] = material;
      console.log(`   ✓ Created material: ${material.name}`);
    }
    console.log('✅ Materials created\n');

    // ===== Step 9: Create Stock Levels =====
    console.log('Step 9: Setting initial stock levels...');
    for (const [sku, material] of Object.entries(materialMap)) {
      for (const [code, warehouse] of Object.entries(warehouseMap)) {
        await prisma.stock.create({
          data: {
            materialId: material.id,
            warehouseId: warehouse.id,
            quantity: 100,
            minimumStock: 10,
            maximumStock: 500,
            reorderPoint: 50,
          },
        });
      }
    }
    console.log('✅ Stock levels set\n');

    console.log('═'.repeat(50));
    console.log('✅ Real data import completed successfully!');
    console.log('═'.repeat(50));
    console.log('\n📊 Summary:');
    console.log(`   Companies: ${Object.keys(companyMap).length}`);
    console.log(`   Users: ${Object.keys(userMap).length}`);
    console.log(`   Departments: ${Object.keys(departmentMap).length}`);
    console.log(`   Warehouses: ${Object.keys(warehouseMap).length}`);
    console.log(`   Categories: ${Object.keys(categoryMap).length}`);
    console.log(`   Suppliers: ${Object.keys(supplierMap).length}`);
    console.log(`   Materials: ${Object.keys(materialMap).length}`);
    console.log('\n🚀 Next steps:');
    console.log('   1. Add npm script to package.json:');
    console.log('      "seed:real": "node src/database/seedReal.js"');
    console.log('   2. Start the backend: npm run dev');
    console.log('   3. Log in with the created user credentials');
    console.log('   4. Begin managing real materials and inventory');

  } catch (error) {
    console.error('❌ Error during import:', error.message);
    console.error('Stack:', error.stack);
    if (error.code) {
      console.error(`Database error code: ${error.code}`);
    }
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedReal().catch(() => process.exit(1));
