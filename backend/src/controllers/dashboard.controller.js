const prisma = require('../config/prisma');

// GET /api/dashboard/stats
exports.getStats = async (req, res, next) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [materials, lowStockAll, suppliers, recentTxns, pendingPOs, warehouses] =
      await Promise.all([
        prisma.material.count({ where: { isActive: true } }),
        prisma.stock.findMany({
          where: { material: { isActive: true } },
          select: { quantity: true, minimumStock: true, reorderPoint: true, maximumStock: true },
        }),
        prisma.supplier.count({ where: { isActive: true } }),
        prisma.transaction.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
        prisma.purchaseOrderItem.count({
          where: {
            materialId: { not: null },
            purchaseOrder: {
              isActive: true,
              status: {
                in: ['pending', 'approved', 'partial_received'],
              },
            },
          },
        }),
        prisma.warehouse.count({ where: { isActive: true } }),
      ]);

    const lowStock = lowStockAll.filter(
      (m) => parseFloat(m.quantity) <= parseFloat(m.minimumStock),
    ).length;
    const reorderCount = lowStockAll.filter(
      (m) =>
        m.reorderPoint &&
        parseFloat(m.quantity) <= parseFloat(m.reorderPoint) &&
        parseFloat(m.quantity) > parseFloat(m.minimumStock),
    ).length;
    const overstockCount = lowStockAll.filter(
      (m) => m.maximumStock && parseFloat(m.quantity) > parseFloat(m.maximumStock),
    ).length;

    const valueRes = await prisma.stock.findMany({
      where: { material: { isActive: true } },
      select: { quantity: true, material: { select: { unitPrice: true } } },
    });
    const totalValue = valueRes.reduce(
      (sum, s) => sum + parseFloat(s.quantity) * parseFloat(s.material.unitPrice),
      0,
    );

    res.json({
      total_materials: materials,
      low_stock_count: lowStock,
      reorder_alert_count: reorderCount,
      overstock_count: overstockCount,
      total_suppliers: suppliers,
      recent_transactions: recentTxns,
      pending_purchase_orders: pendingPOs,
      total_warehouses: warehouses,
      total_inventory_value: totalValue,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/monthly-usage
exports.getMonthlyUsage = async (req, res, next) => {
  try {
    const result = await prisma.$queryRaw`
      SELECT TO_CHAR(created_at, 'YYYY-MM') as month, type,
      COUNT(*)::int as count, COALESCE(SUM(quantity), 0) as total_quantity,
      COALESCE(SUM(total_price), 0) as total_value
      FROM transactions WHERE created_at >= CURRENT_DATE - INTERVAL '12 months'
      GROUP BY TO_CHAR(created_at, 'YYYY-MM'), type ORDER BY month
    `;
    res.json(
      result.map((r) => ({
        month: r.month,
        type: r.type,
        count: r.count,
        total_quantity: Number(r.total_quantity),
        total_value: Number(r.total_value),
      })),
    );
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/stock-by-category
exports.getStockByCategory = async (req, res, next) => {
  try {
    const result = await prisma.$queryRaw`
      SELECT c.name as category, COUNT(m.id)::int as material_count,
      COALESCE(SUM(s.quantity), 0) as total_quantity,
      COALESCE(SUM(s.quantity * m.unit_price), 0) as total_value
      FROM categories c
      LEFT JOIN materials m ON m.category_id = c.id AND m.is_active = true
      LEFT JOIN stock s ON s.material_id = m.id
      WHERE c.is_active = true GROUP BY c.id, c.name ORDER BY total_value DESC
    `;
    res.json(
      result.map((r) => ({
        category: r.category,
        material_count: r.material_count,
        total_quantity: Number(r.total_quantity),
        total_value: Number(r.total_value),
      })),
    );
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/recent-transactions
exports.getRecentTransactions = async (req, res, next) => {
  try {
    const transactions = await prisma.transaction.findMany({
      include: {
        material: { select: { name: true, sku: true } },
        performer: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const rows = transactions.map((t) => ({
      id: t.id,
      material_id: t.materialId,
      type: t.type,
      quantity: t.quantity,
      previous_quantity: t.previousQuantity,
      new_quantity: t.newQuantity,
      unit_price: t.unitPrice,
      total_price: t.totalPrice,
      reference_number: t.referenceNumber,
      from_warehouse_id: t.fromWarehouseId,
      to_warehouse_id: t.toWarehouseId,
      notes: t.notes,
      performed_by: t.performedBy,
      created_at: t.createdAt,
      material_name: t.material ? t.material.name : null,
      sku: t.material ? t.material.sku : null,
      performed_by_name: t.performer ? t.performer.firstName + ' ' + t.performer.lastName : null,
    }));

    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/low-stock-alerts
exports.getLowStockAlerts = async (req, res, next) => {
  try {
    const result = await prisma.$queryRaw`
      SELECT s.id, m.id as material_id, m.name, m.sku, s.quantity, s.minimum_stock, m.unit,
      c.name as category_name, w.name as warehouse_name, s.warehouse_location,
      ROUND((s.quantity / NULLIF(s.minimum_stock, 0) * 100)::numeric, 1) as stock_percentage
      FROM stock s 
      JOIN materials m ON s.material_id = m.id
      LEFT JOIN categories c ON m.category_id = c.id
      LEFT JOIN warehouses w ON s.warehouse_id = w.id
      WHERE m.is_active = true AND s.quantity <= s.minimum_stock
      ORDER BY stock_percentage ASC LIMIT 20
    `;
    res.json(
      result.map((r) => ({
        id: r.stock_id || r.id,
        material_id: r.material_id,
        name: r.name,
        sku: r.sku,
        quantity: Number(r.quantity),
        minimum_stock: Number(r.minimum_stock),
        unit: r.unit,
        category_name: r.category_name,
        warehouse_name: r.warehouse_name,
        warehouse_location: r.warehouse_location,
        stock_percentage: Number(r.stock_percentage),
      })),
    );
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/reorder-alerts
exports.getReorderAlerts = async (req, res, next) => {
  try {
    const result = await prisma.$queryRaw`
      SELECT s.id, m.id as material_id, m.name, m.sku, s.quantity, s.reorder_point, s.minimum_stock, m.unit,
      su.name as supplier_name, w.name as warehouse_name, s.warehouse_location,
      ROUND((s.quantity / NULLIF(s.reorder_point, 0) * 100)::numeric, 1) as stock_percentage,
      (SELECT COUNT(DISTINCT po.id)::int
        FROM purchase_orders po
        JOIN purchase_order_items poi ON poi.purchase_order_id = po.id
        WHERE poi.material_id = m.id
          AND po.is_active = true
          AND po.status IN ('pending', 'approved', 'partial_received')) as pending_pos
      FROM stock s
      JOIN materials m ON s.material_id = m.id
      LEFT JOIN suppliers su ON m.supplier_id = su.id
      LEFT JOIN warehouses w ON s.warehouse_id = w.id
      WHERE m.is_active = true AND s.reorder_point IS NOT NULL AND s.reorder_point > 0
        AND s.quantity <= s.reorder_point AND s.quantity > s.minimum_stock
      ORDER BY stock_percentage ASC LIMIT 20
    `;
    res.json(
      result.map((r) => ({
        id: r.id,
        material_id: r.material_id,
        name: r.name,
        sku: r.sku,
        quantity: Number(r.quantity),
        reorder_point: Number(r.reorder_point),
        minimum_stock: Number(r.minimum_stock),
        unit: r.unit,
        supplier_name: r.supplier_name,
        warehouse_name: r.warehouse_name,
        warehouse_location: r.warehouse_location,
        stock_percentage: Number(r.stock_percentage),
        pending_pos: Number(r.pending_pos),
      })),
    );
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/overstock-alerts
exports.getOverstockAlerts = async (req, res, next) => {
  try {
    const result = await prisma.$queryRaw`
      SELECT s.id, m.id as material_id, m.name, m.sku, s.quantity, s.maximum_stock, m.unit,
      w.name as warehouse_name, s.warehouse_location, (s.quantity - s.maximum_stock) as excess
      FROM stock s
      JOIN materials m ON s.material_id = m.id
      LEFT JOIN warehouses w ON s.warehouse_id = w.id
      WHERE m.is_active = true AND s.maximum_stock IS NOT NULL AND s.maximum_stock > 0
        AND s.quantity > s.maximum_stock
      ORDER BY excess DESC LIMIT 10
    `;
    res.json(
      result.map((r) => ({
        id: r.id,
        material_id: r.material_id,
        name: r.name,
        sku: r.sku,
        quantity: Number(r.quantity),
        maximum_stock: Number(r.maximum_stock),
        unit: r.unit,
        warehouse_name: r.warehouse_name,
        warehouse_location: r.warehouse_location,
        excess: Number(r.excess),
      })),
    );
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/status-summary
exports.getStatusSummary = async (req, res, next) => {
  try {
    const [
      pendingPOs,
      approvedPOs,
      partialReceivedPOs,
      receivedPOs,
      issuedTransactions,
      returnedTransactions,
      materialCounts,
    ] = await Promise.all([
      prisma.purchaseOrder.count({ where: { status: 'pending' } }),
      prisma.purchaseOrder.count({ where: { status: 'approved' } }),
      prisma.purchaseOrder.count({ where: { status: 'partial_received' } }),
      prisma.purchaseOrder.count({ where: { status: 'received' } }),
      prisma.transaction.count({ where: { type: 'issue' } }),
      prisma.transaction.count({ where: { type: 'return' } }),
      prisma.$queryRaw`
        SELECT 
          SUM(CASE WHEN s.quantity <= s.minimum_stock THEN 1 ELSE 0 END) as low_stock,
          SUM(CASE WHEN s.quantity = 0 THEN 1 ELSE 0 END) as out_of_stock,
          SUM(CASE WHEN s.maximum_stock IS NOT NULL AND s.quantity > s.maximum_stock THEN 1 ELSE 0 END) as overstock
        FROM stock s
        JOIN materials m ON s.material_id = m.id
        WHERE m.is_active = true
      `,
    ]);

    res.json({
      purchase_orders: {
        pending: pendingPOs,
        approved: approvedPOs,
        partial_received: partialReceivedPOs,
        received: receivedPOs,
      },
      materials: {
        low_stock: Number(materialCounts[0].low_stock) || 0,
        out_of_stock: Number(materialCounts[0].out_of_stock) || 0,
        overstock: Number(materialCounts[0].overstock) || 0,
      },
      transactions: {
        issued: issuedTransactions,
        returned: returnedTransactions,
      },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/dashboard/stock-trends
exports.getStockTrends = async (req, res, next) => {
  try {
    const result = await prisma.$queryRaw`
      SELECT TO_CHAR(t.created_at, 'YYYY-MM-DD') as date,
      SUM(CASE WHEN t.type IN ('purchase','return') THEN t.quantity ELSE 0 END) as stock_in,
      SUM(CASE WHEN t.type = 'issue' THEN t.quantity ELSE 0 END) as stock_out
      FROM transactions t WHERE t.created_at >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY TO_CHAR(t.created_at, 'YYYY-MM-DD') ORDER BY date
    `;
    res.json(
      result.map((r) => ({
        date: r.date,
        stock_in: Number(r.stock_in),
        stock_out: Number(r.stock_out),
      })),
    );
  } catch (err) {
    next(err);
  }
};
