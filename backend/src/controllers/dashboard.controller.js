const pool = require('../config/database');

// GET /api/dashboard/stats
exports.getStats = async (req, res, next) => {
  try {
    const [materials, lowStock, suppliers, recentTxns, pendingPOs, warehouses] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM materials WHERE is_active = true'),
      pool.query('SELECT COUNT(*) FROM materials WHERE is_active = true AND quantity <= minimum_stock'),
      pool.query('SELECT COUNT(*) FROM suppliers WHERE is_active = true'),
      pool.query('SELECT COUNT(*) FROM transactions WHERE created_at >= CURRENT_DATE - INTERVAL \'30 days\''),
      pool.query("SELECT COUNT(*) FROM purchase_orders WHERE status = 'pending'"),
      pool.query('SELECT COUNT(*) FROM warehouses WHERE is_active = true'),
    ]);

    // Total inventory value
    const valueRes = await pool.query(
      'SELECT COALESCE(SUM(quantity * unit_price), 0) as total_value FROM materials WHERE is_active = true'
    );

    res.json({
      total_materials: parseInt(materials.rows[0].count),
      low_stock_count: parseInt(lowStock.rows[0].count),
      total_suppliers: parseInt(suppliers.rows[0].count),
      recent_transactions: parseInt(recentTxns.rows[0].count),
      pending_purchase_orders: parseInt(pendingPOs.rows[0].count),
      total_warehouses: parseInt(warehouses.rows[0].count),
      total_inventory_value: parseFloat(valueRes.rows[0].total_value)
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/monthly-usage
exports.getMonthlyUsage = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        TO_CHAR(created_at, 'YYYY-MM') as month,
        type,
        COUNT(*) as count,
        COALESCE(SUM(quantity), 0) as total_quantity,
        COALESCE(SUM(total_price), 0) as total_value
      FROM transactions
      WHERE created_at >= CURRENT_DATE - INTERVAL '12 months'
      GROUP BY TO_CHAR(created_at, 'YYYY-MM'), type
      ORDER BY month
    `);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/stock-by-category
exports.getStockByCategory = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT c.name as category,
             COUNT(m.id) as material_count,
             COALESCE(SUM(m.quantity), 0) as total_quantity,
             COALESCE(SUM(m.quantity * m.unit_price), 0) as total_value
      FROM categories c
      LEFT JOIN materials m ON m.category_id = c.id AND m.is_active = true
      WHERE c.is_active = true
      GROUP BY c.id, c.name
      ORDER BY total_value DESC
    `);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/recent-transactions
exports.getRecentTransactions = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT t.*, m.name as material_name, m.sku,
             u.first_name || ' ' || u.last_name as performed_by_name
      FROM transactions t
      LEFT JOIN materials m ON t.material_id = m.id
      LEFT JOIN users u ON t.performed_by = u.id
      ORDER BY t.created_at DESC
      LIMIT 10
    `);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/low-stock-alerts
exports.getLowStockAlerts = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT m.id, m.name, m.sku, m.quantity, m.minimum_stock, m.unit,
             c.name as category_name, w.name as warehouse_name,
             ROUND((m.quantity / NULLIF(m.minimum_stock, 0) * 100)::numeric, 1) as stock_percentage
      FROM materials m
      LEFT JOIN categories c ON m.category_id = c.id
      LEFT JOIN warehouses w ON m.warehouse_id = w.id
      WHERE m.is_active = true AND m.quantity <= m.minimum_stock
      ORDER BY stock_percentage ASC
      LIMIT 20
    `);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/stock-trends
exports.getStockTrends = async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        TO_CHAR(t.created_at, 'YYYY-MM-DD') as date,
        SUM(CASE WHEN t.type IN ('purchase','return') THEN t.quantity ELSE 0 END) as stock_in,
        SUM(CASE WHEN t.type = 'issue' THEN t.quantity ELSE 0 END) as stock_out
      FROM transactions t
      WHERE t.created_at >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY TO_CHAR(t.created_at, 'YYYY-MM-DD')
      ORDER BY date
    `);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};
