const prisma = require('../config/prisma');

/**
 * Clean Database Script
 * 
 * This script removes all dummy data from the database while preserving the schema.
 * It respects foreign key constraints by deleting in the correct order.
 * 
 * Run with: npm run clean:database
 * 
 * Tables cleared (in dependency order):
 * - Notifications
 * - AuditLogs
 * - FloorSeat
 * - FloorZone
 * - FloorPlan
 * - PurchaseOrderItem
 * - PurchaseOrder
 * - Transaction
 * - Stock
 * - Material
 * - Employee
 * - Department
 * - Supplier
 * - Warehouse
 * - Category
 * - User (except system defaults)
 * - Company
 * - (Roles are preserved - they are system defaults)
 */

async function cleanDatabase() {
  try {
    console.log('🗑️  Starting database cleanup...\n');

    // Count records before deletion
    const countBefore = {
      notifications: await prisma.notification.count(),
      auditLogs: await prisma.auditLog.count(),
      floorSeats: await prisma.floorSeat.count(),
      floorZones: await prisma.floorZone.count(),
      floorPlans: await prisma.floorPlan.count(),
      purchaseOrderItems: await prisma.purchaseOrderItem.count(),
      purchaseOrders: await prisma.purchaseOrder.count(),
      transactions: await prisma.transaction.count(),
      stock: await prisma.stock.count(),
      materials: await prisma.material.count(),
      employees: await prisma.employee.count(),
      departments: await prisma.department.count(),
      suppliers: await prisma.supplier.count(),
      warehouses: await prisma.warehouse.count(),
      categories: await prisma.category.count(),
      users: await prisma.user.count(),
      companies: await prisma.company.count(),
    };

    console.log('📊 Records before cleanup:');
    Object.entries(countBefore).forEach(([key, count]) => {
      if (count > 0) console.log(`   ${key}: ${count}`);
    });
    console.log('');

    // Delete in dependency order (respecting foreign keys)

    // 1. Notifications (depends on User)
    if (countBefore.notifications > 0) {
      const deleted = await prisma.notification.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} notifications`);
    }

    // 2. Audit Logs (depends on User)
    if (countBefore.auditLogs > 0) {
      const deleted = await prisma.auditLog.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} audit logs`);
    }

    // 3. Floor Seats (depends on FloorZone, Employee)
    if (countBefore.floorSeats > 0) {
      const deleted = await prisma.floorSeat.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} floor seats`);
    }

    // 4. Floor Zones (depends on FloorPlan, Department)
    if (countBefore.floorZones > 0) {
      const deleted = await prisma.floorZone.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} floor zones`);
    }

    // 5. Floor Plans (depends on Company)
    if (countBefore.floorPlans > 0) {
      const deleted = await prisma.floorPlan.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} floor plans`);
    }

    // 6. Purchase Order Items (depends on PurchaseOrder, Material)
    if (countBefore.purchaseOrderItems > 0) {
      const deleted = await prisma.purchaseOrderItem.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} purchase order items`);
    }

    // 7. Purchase Orders (depends on Supplier, Warehouse, User)
    if (countBefore.purchaseOrders > 0) {
      const deleted = await prisma.purchaseOrder.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} purchase orders`);
    }

    // 8. Transactions (depends on Material, Warehouse, User, Company, Department, Employee)
    if (countBefore.transactions > 0) {
      const deleted = await prisma.transaction.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} transactions`);
    }

    // 9. Stock (depends on Material, Warehouse)
    if (countBefore.stock > 0) {
      const deleted = await prisma.stock.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} stock records`);
    }

    // 10. Materials (depends on Category, Supplier, Warehouse)
    if (countBefore.materials > 0) {
      const deleted = await prisma.material.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} materials`);
    }

    // 11. Employees (depends on Company, Department)
    if (countBefore.employees > 0) {
      const deleted = await prisma.employee.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} employees`);
    }

    // 12. Departments (depends on Company)
    if (countBefore.departments > 0) {
      const deleted = await prisma.department.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} departments`);
    }

    // 13. Suppliers
    if (countBefore.suppliers > 0) {
      const deleted = await prisma.supplier.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} suppliers`);
    }

    // 14. Warehouses (can have parent-child relationships)
    if (countBefore.warehouses > 0) {
      const deleted = await prisma.warehouse.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} warehouses`);
    }

    // 15. Categories (can have parent-child relationships)
    if (countBefore.categories > 0) {
      const deleted = await prisma.category.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} categories`);
    }

    // 16. Users (depends on Role, Company, Department)
    if (countBefore.users > 0) {
      const deleted = await prisma.user.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} users`);
    }

    // 17. Companies
    if (countBefore.companies > 0) {
      const deleted = await prisma.company.deleteMany({});
      console.log(`✅ Deleted ${deleted.count} companies`);
    }

    // NOTE: Roles are NOT deleted - they are system defaults

    console.log('\n✅ Database cleanup completed successfully!');
    console.log('🔧 The database schema is preserved. You can now run:\n');
    console.log('   npm run seed          # to re-seed with dummy data');
    console.log('   or import your own real data\n');

  } catch (error) {
    console.error('❌ Error during cleanup:', error.message);
    if (error.code) {
      console.error(`   Database error code: ${error.code}`);
    }
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

cleanDatabase().catch(() => process.exit(1));
