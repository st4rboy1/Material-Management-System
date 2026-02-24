const bcrypt = require('bcryptjs');
const pool = require('../config/database');

async function seed() {
  const client = await pool.connect();
  try {
    console.log('🌱 Seeding database...');
    await client.query('BEGIN');

    // ===== Roles =====
    await client.query(`
      INSERT INTO roles (name, description) VALUES
        ('admin', 'Full system access'),
        ('manager', 'Management access with approval capabilities'),
        ('staff', 'Basic operational access')
      ON CONFLICT (name) DO NOTHING;
    `);

    // ===== Users (password: "Password123!") =====
    const hash = await bcrypt.hash('Password123!', 12);
    await client.query(`
      INSERT INTO users (username, email, password_hash, first_name, last_name, role_id)
      VALUES
        ('admin', 'admin@mms.com', $1, 'System', 'Admin', (SELECT id FROM roles WHERE name='admin')),
        ('manager', 'manager@mms.com', $1, 'John', 'Manager', (SELECT id FROM roles WHERE name='manager')),
        ('staff1', 'staff1@mms.com', $1, 'Jane', 'Staff', (SELECT id FROM roles WHERE name='staff')),
        ('staff2', 'staff2@mms.com', $1, 'Bob', 'Worker', (SELECT id FROM roles WHERE name='staff'))
      ON CONFLICT (username) DO NOTHING;
    `, [hash]);

    // ===== Categories =====
    await client.query(`
      INSERT INTO categories (name, description) VALUES
        ('Raw Materials', 'Unprocessed materials used in production'),
        ('Chemicals', 'Chemical substances and compounds'),
        ('Electronics', 'Electronic components and parts'),
        ('Packaging', 'Packaging materials and supplies'),
        ('Tools', 'Hand tools and power tools'),
        ('Safety Equipment', 'PPE and safety gear'),
        ('Office Supplies', 'General office consumables'),
        ('Maintenance', 'Maintenance and repair supplies')
      ON CONFLICT (name) DO NOTHING;
    `);

    // ===== Warehouses =====
    await client.query(`
      INSERT INTO warehouses (name, code, address, city, state, country, capacity)
      VALUES
        ('Main Warehouse', 'WH-001', '100 Industrial Blvd', 'Houston', 'TX', 'USA', 10000),
        ('Secondary Storage', 'WH-002', '200 Commerce St', 'Houston', 'TX', 'USA', 5000),
        ('Cold Storage', 'WH-003', '300 Freezer Rd', 'Dallas', 'TX', 'USA', 2000),
        ('Electronics Vault', 'WH-004', '400 Tech Lane', 'Austin', 'TX', 'USA', 3000)
      ON CONFLICT (code) DO NOTHING;
    `);

    // ===== Suppliers =====
    await client.query(`
      INSERT INTO suppliers (name, code, contact_person, email, phone, address, city, state, country, payment_terms, rating)
      VALUES
        ('Global Materials Inc.', 'SUP-001', 'Alice Johnson', 'alice@globalmat.com', '+1-555-0101', '50 Supply Chain Dr', 'Chicago', 'IL', 'USA', 'NET30', 4.5),
        ('ChemPro Solutions', 'SUP-002', 'Bob Chen', 'bob@chempro.com', '+1-555-0102', '75 Chemical Way', 'Newark', 'NJ', 'USA', 'NET45', 4.2),
        ('TechParts Ltd.', 'SUP-003', 'Carol White', 'carol@techparts.com', '+1-555-0103', '120 Silicon Ct', 'San Jose', 'CA', 'USA', 'NET30', 4.8),
        ('PackRight Co.', 'SUP-004', 'David Park', 'david@packright.com', '+1-555-0104', '88 Box St', 'Memphis', 'TN', 'USA', 'NET15', 3.9),
        ('SafetyFirst Equipment', 'SUP-005', 'Eva Martinez', 'eva@safetyfirst.com', '+1-555-0105', '95 Guard Blvd', 'Atlanta', 'GA', 'USA', 'NET30', 4.6)
      ON CONFLICT (code) DO NOTHING;
    `);

    // ===== Materials =====
    await client.query(`
      INSERT INTO materials (name, description, sku, barcode, category_id, supplier_id, warehouse_id, quantity, unit, unit_price, minimum_stock, maximum_stock, reorder_point, warehouse_location)
      VALUES
        ('Steel Sheet 4x8', 'Hot rolled steel sheet, 4ft x 8ft, 16 gauge', 'MAT-0001', '1000000001', 1, 1, 1, 250, 'pcs', 45.00, 50, 500, 100, 'A-01-01'),
        ('Aluminum Rod 1"', 'Aluminum rod, 1 inch diameter, 6ft length', 'MAT-0002', '1000000002', 1, 1, 1, 180, 'pcs', 12.50, 30, 300, 60, 'A-01-02'),
        ('Copper Wire 12AWG', 'Solid copper wire, 12AWG, 500ft spool', 'MAT-0003', '1000000003', 1, 3, 1, 45, 'rolls', 89.00, 20, 100, 30, 'A-02-01'),
        ('Hydrochloric Acid 37%', 'Lab grade HCl, 2.5L bottle', 'MAT-0004', '1000000004', 2, 2, 3, 30, 'bottles', 28.00, 10, 50, 15, 'C-01-01'),
        ('Isopropyl Alcohol 99%', 'High purity IPA, 1 gallon', 'MAT-0005', '1000000005', 2, 2, 3, 65, 'gallons', 15.00, 20, 100, 30, 'C-01-02'),
        ('Arduino Uno R3', 'Microcontroller development board', 'MAT-0006', '1000000006', 3, 3, 4, 120, 'pcs', 23.00, 25, 200, 50, 'D-01-01'),
        ('Resistor Kit 1/4W', 'Assorted resistor kit, 1000pcs', 'MAT-0007', '1000000007', 3, 3, 4, 85, 'kits', 8.50, 20, 150, 40, 'D-01-02'),
        ('Cardboard Box 12x12x12', 'Corrugated shipping box', 'MAT-0008', '1000000008', 4, 4, 2, 500, 'pcs', 1.25, 100, 2000, 200, 'B-01-01'),
        ('Bubble Wrap 12"x100ft', 'Protective bubble wrap roll', 'MAT-0009', '1000000009', 4, 4, 2, 75, 'rolls', 18.00, 15, 100, 25, 'B-01-02'),
        ('Safety Goggles ANSI Z87+', 'Impact resistant safety goggles', 'MAT-0010', '1000000010', 6, 5, 1, 200, 'pcs', 7.50, 50, 500, 80, 'A-03-01'),
        ('Nitrile Gloves Large', 'Disposable nitrile gloves, box of 100', 'MAT-0011', '1000000011', 6, 5, 1, 8, 'boxes', 12.00, 20, 200, 30, 'A-03-02'),
        ('Hex Key Set Metric', 'Ball-end hex key set, 9pc metric', 'MAT-0012', '1000000012', 5, 1, 1, 35, 'sets', 14.00, 10, 50, 15, 'A-04-01'),
        ('WD-40 11oz', 'Multi-use product spray', 'MAT-0013', '1000000013', 8, 1, 2, 48, 'cans', 5.50, 12, 100, 20, 'B-02-01'),
        ('LED Strip 5m RGB', '5 meter RGB LED strip, 12V', 'MAT-0014', '1000000014', 3, 3, 4, 60, 'pcs', 16.00, 15, 100, 25, 'D-02-01'),
        ('Thermal Paste 3g', 'High performance CPU thermal compound', 'MAT-0015', '1000000015', 3, 3, 4, 5, 'tubes', 9.00, 20, 150, 30, 'D-02-02')
      ON CONFLICT (sku) DO NOTHING;
    `);

    // ===== Sample Transactions =====
    const adminUser = await client.query(`SELECT id FROM users WHERE username='admin' LIMIT 1`);
    const adminId = adminUser.rows[0]?.id;

    if (adminId) {
      await client.query(`
        INSERT INTO transactions (material_id, type, quantity, previous_quantity, new_quantity, unit_price, total_price, reference_number, notes, performed_by)
        VALUES
          (1, 'purchase', 100, 150, 250, 45.00, 4500.00, 'TXN-20260101-001', 'Initial stock purchase', $1),
          (2, 'purchase', 80, 100, 180, 12.50, 1000.00, 'TXN-20260105-001', 'Restocking', $1),
          (8, 'purchase', 200, 300, 500, 1.25, 250.00, 'TXN-20260110-001', 'Bulk purchase', $1),
          (1, 'issue', 25, 275, 250, 45.00, 1125.00, 'TXN-20260112-001', 'Issued to production floor A', $1),
          (6, 'issue', 10, 130, 120, 23.00, 230.00, 'TXN-20260115-001', 'Issued for R&D project', $1),
          (11, 'issue', 5, 13, 8, 12.00, 60.00, 'TXN-20260118-001', 'Issued to lab', $1),
          (3, 'return', 5, 40, 45, 89.00, 445.00, 'TXN-20260120-001', 'Returned unused from project', $1),
          (10, 'purchase', 50, 150, 200, 7.50, 375.00, 'TXN-20260122-001', 'Safety equipment restock', $1)
      `, [adminId]);

      // ===== Sample Purchase Orders =====
      await client.query(`
        INSERT INTO purchase_orders (order_number, supplier_id, warehouse_id, status, total_amount, expected_delivery, notes, created_by)
        VALUES
          ('PO-2026-0001', 1, 1, 'received', 6500.00, '2026-01-15', 'Monthly steel and aluminum order', $1),
          ('PO-2026-0002', 3, 4, 'approved', 1450.00, '2026-02-28', 'Electronics components restock', $1),
          ('PO-2026-0003', 2, 3, 'pending', 780.00, '2026-03-10', 'Chemical supplies order', $1),
          ('PO-2026-0004', 5, 1, 'pending', 2100.00, '2026-03-15', 'Safety equipment bulk order', $1)
      `, [adminId]);
    }

    await client.query('COMMIT');
    console.log('✅ Database seeded successfully!');
    console.log('\n📋 Sample Test Accounts:');
    console.log('  Admin:   admin@mms.com   / Password123!');
    console.log('  Manager: manager@mms.com / Password123!');
    console.log('  Staff:   staff1@mms.com  / Password123!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seeding failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch(() => process.exit(1));
