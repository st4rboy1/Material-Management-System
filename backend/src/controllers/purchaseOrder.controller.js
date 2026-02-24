const pool = require('../config/database');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/purchase-orders
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, supplier_id, sort_order = 'desc' } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];
    let paramIndex = 1;

    if (status) {
      conditions.push(`po.status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }
    if (supplier_id) {
      conditions.push(`po.supplier_id = $${paramIndex}`);
      params.push(parseInt(supplier_id));
      paramIndex++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await pool.query(`SELECT COUNT(*) FROM purchase_orders po ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    const result = await pool.query(
      `SELECT po.*, s.name as supplier_name, w.name as warehouse_name,
              cb.first_name || ' ' || cb.last_name as created_by_name,
              ab.first_name || ' ' || ab.last_name as approved_by_name,
              (SELECT COUNT(*) FROM purchase_order_items WHERE purchase_order_id = po.id) as item_count
       FROM purchase_orders po
       LEFT JOIN suppliers s ON po.supplier_id = s.id
       LEFT JOIN warehouses w ON po.warehouse_id = w.id
       LEFT JOIN users cb ON po.created_by = cb.id
       LEFT JOIN users ab ON po.approved_by = ab.id
       ${where}
       ORDER BY po.created_at ${sort_order === 'asc' ? 'ASC' : 'DESC'}
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json(formatPaginationResponse(result.rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/purchase-orders/:id
exports.getById = async (req, res, next) => {
  try {
    const poResult = await pool.query(
      `SELECT po.*, s.name as supplier_name, w.name as warehouse_name,
              cb.first_name || ' ' || cb.last_name as created_by_name,
              ab.first_name || ' ' || ab.last_name as approved_by_name
       FROM purchase_orders po
       LEFT JOIN suppliers s ON po.supplier_id = s.id
       LEFT JOIN warehouses w ON po.warehouse_id = w.id
       LEFT JOIN users cb ON po.created_by = cb.id
       LEFT JOIN users ab ON po.approved_by = ab.id
       WHERE po.id = $1`,
      [req.params.id]
    );

    if (poResult.rows.length === 0) {
      return res.status(404).json({ error: 'Purchase order not found.' });
    }

    const itemsResult = await pool.query(
      `SELECT poi.*, m.name as material_name, m.sku as material_sku
       FROM purchase_order_items poi
       LEFT JOIN materials m ON poi.material_id = m.id
       WHERE poi.purchase_order_id = $1`,
      [req.params.id]
    );

    res.json({ ...poResult.rows[0], items: itemsResult.rows });
  } catch (err) {
    next(err);
  }
};

// POST /api/purchase-orders
exports.create = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { supplier_id, warehouse_id, items, expected_delivery, notes } = req.body;

    // Generate order number
    const countRes = await client.query(`SELECT COUNT(*) FROM purchase_orders WHERE EXTRACT(YEAR FROM created_at) = EXTRACT(YEAR FROM CURRENT_DATE)`);
    const orderNum = `PO-${new Date().getFullYear()}-${String(parseInt(countRes.rows[0].count) + 1).padStart(4, '0')}`;

    // Calculate total
    let totalAmount = 0;
    for (const item of items) {
      totalAmount += parseFloat(item.quantity) * parseFloat(item.unit_price);
    }

    const poResult = await client.query(
      `INSERT INTO purchase_orders (order_number, supplier_id, warehouse_id, total_amount, expected_delivery, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [orderNum, supplier_id, warehouse_id, totalAmount, expected_delivery, notes, req.user.id]
    );

    const poId = poResult.rows[0].id;

    // Insert items
    for (const item of items) {
      const totalPrice = parseFloat(item.quantity) * parseFloat(item.unit_price);
      await client.query(
        `INSERT INTO purchase_order_items (purchase_order_id, material_id, quantity, unit_price, total_price)
         VALUES ($1,$2,$3,$4,$5)`,
        [poId, item.material_id, item.quantity, item.unit_price, totalPrice]
      );
    }

    await client.query('COMMIT');
    await auditLog(req.user.id, 'CREATE', 'purchase_order', poId, null, poResult.rows[0], req);

    res.status(201).json({ message: 'Purchase order created.', purchase_order: poResult.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// PUT /api/purchase-orders/:id/approve
exports.approve = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { id } = req.params;
    const po = await client.query('SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE', [id]);

    if (po.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Purchase order not found.' });
    }

    if (po.rows[0].status !== 'pending') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Cannot approve order with status: ${po.rows[0].status}` });
    }

    // Update PO status
    await client.query(
      `UPDATE purchase_orders SET status = 'approved', approved_by = $1, approved_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [req.user.id, id]
    );

    // Update material stock from PO items
    const items = await client.query(
      'SELECT * FROM purchase_order_items WHERE purchase_order_id = $1', [id]
    );

    for (const item of items.rows) {
      const mat = await client.query('SELECT * FROM materials WHERE id = $1 FOR UPDATE', [item.material_id]);
      if (mat.rows.length > 0) {
        const prevQty = parseFloat(mat.rows[0].quantity);
        const newQty = prevQty + parseFloat(item.quantity);

        await client.query('UPDATE materials SET quantity = $1 WHERE id = $2', [newQty, item.material_id]);
        await client.query(
          `UPDATE purchase_order_items SET received_quantity = $1 WHERE id = $2`,
          [item.quantity, item.id]
        );

        // Create transaction record
        await client.query(
          `INSERT INTO transactions (material_id, type, quantity, previous_quantity, new_quantity,
            unit_price, total_price, reference_number, notes, performed_by)
           VALUES ($1, 'purchase', $2, $3, $4, $5, $6, $7, $8, $9)`,
          [item.material_id, item.quantity, prevQty, newQty, item.unit_price,
           item.total_price, `PO-${po.rows[0].order_number}`,
           `Stock added from PO ${po.rows[0].order_number}`, req.user.id]
        );
      }
    }

    await client.query('COMMIT');
    await auditLog(req.user.id, 'APPROVE', 'purchase_order', id, { status: 'pending' }, { status: 'approved' }, req);

    res.json({ message: 'Purchase order approved and stock updated.' });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// PUT /api/purchase-orders/:id/reject
exports.reject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const po = await pool.query('SELECT * FROM purchase_orders WHERE id = $1', [id]);
    if (po.rows.length === 0) {
      return res.status(404).json({ error: 'Purchase order not found.' });
    }
    if (po.rows[0].status !== 'pending') {
      return res.status(400).json({ error: `Cannot reject order with status: ${po.rows[0].status}` });
    }

    await pool.query(
      `UPDATE purchase_orders SET status = 'rejected', approved_by = $1, approved_at = CURRENT_TIMESTAMP,
       notes = COALESCE(notes || ' | ', '') || 'Rejected: ' || $2 WHERE id = $3`,
      [req.user.id, reason || 'No reason provided', id]
    );

    await auditLog(req.user.id, 'REJECT', 'purchase_order', id, { status: 'pending' }, { status: 'rejected', reason }, req);

    res.json({ message: 'Purchase order rejected.' });
  } catch (err) {
    next(err);
  }
};
