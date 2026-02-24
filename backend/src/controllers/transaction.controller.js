const pool = require('../config/database');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const { sendLowStockAlert } = require('../utils/email');

// GET /api/transactions
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, type, material_id, performed_by, date_from, date_to,
            sort_by = 'created_at', sort_order = 'desc' } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];
    let paramIndex = 1;

    if (type) {
      conditions.push(`t.type = $${paramIndex}`);
      params.push(type);
      paramIndex++;
    }
    if (material_id) {
      conditions.push(`t.material_id = $${paramIndex}`);
      params.push(parseInt(material_id));
      paramIndex++;
    }
    if (performed_by) {
      conditions.push(`t.performed_by = $${paramIndex}`);
      params.push(performed_by);
      paramIndex++;
    }
    if (date_from) {
      conditions.push(`t.created_at >= $${paramIndex}`);
      params.push(date_from);
      paramIndex++;
    }
    if (date_to) {
      conditions.push(`t.created_at <= $${paramIndex}`);
      params.push(date_to);
      paramIndex++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await pool.query(`SELECT COUNT(*) FROM transactions t ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    const result = await pool.query(
      `SELECT t.*, m.name as material_name, m.sku as material_sku,
              u.first_name || ' ' || u.last_name as performed_by_name
       FROM transactions t
       LEFT JOIN materials m ON t.material_id = m.id
       LEFT JOIN users u ON t.performed_by = u.id
       ${where}
       ORDER BY t.created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json(formatPaginationResponse(result.rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/transactions/:id
exports.getById = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT t.*, m.name as material_name, m.sku as material_sku,
              u.first_name || ' ' || u.last_name as performed_by_name
       FROM transactions t
       LEFT JOIN materials m ON t.material_id = m.id
       LEFT JOIN users u ON t.performed_by = u.id
       WHERE t.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// POST /api/transactions
exports.create = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { material_id, type, quantity, unit_price, reference_number, notes,
            from_warehouse_id, to_warehouse_id } = req.body;

    // Get current material
    const matResult = await client.query(
      'SELECT * FROM materials WHERE id = $1 FOR UPDATE', [material_id]
    );
    if (matResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Material not found.' });
    }

    const material = matResult.rows[0];
    const previousQuantity = parseFloat(material.quantity);
    let newQuantity;

    switch (type) {
      case 'purchase':
      case 'return':
        newQuantity = previousQuantity + parseFloat(quantity);
        break;
      case 'issue':
        if (previousQuantity < parseFloat(quantity)) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: `Insufficient stock. Available: ${previousQuantity}` });
        }
        newQuantity = previousQuantity - parseFloat(quantity);
        break;
      case 'adjustment':
        newQuantity = parseFloat(quantity); // Direct set
        break;
      case 'transfer':
        newQuantity = previousQuantity; // Transfer doesn't change source total
        break;
      default:
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Invalid transaction type.' });
    }

    const price = unit_price || material.unit_price;
    const totalPrice = parseFloat(quantity) * parseFloat(price);

    // Generate reference number
    const refNum = reference_number ||
      `TXN-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${Date.now().toString(36).toUpperCase()}`;

    // Create transaction
    const txnResult = await client.query(
      `INSERT INTO transactions (material_id, type, quantity, previous_quantity, new_quantity,
        unit_price, total_price, reference_number, from_warehouse_id, to_warehouse_id, notes, performed_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [material_id, type, quantity, previousQuantity, newQuantity, price, totalPrice,
       refNum, from_warehouse_id, to_warehouse_id, notes, req.user.id]
    );

    // Update material quantity
    await client.query('UPDATE materials SET quantity = $1 WHERE id = $2', [newQuantity, material_id]);

    await client.query('COMMIT');

    await auditLog(req.user.id, 'CREATE', 'transaction', txnResult.rows[0].id,
      { quantity: previousQuantity }, { quantity: newQuantity, type }, req);

    // Check low stock alert
    if (newQuantity <= material.minimum_stock) {
      const updatedMat = { ...material, quantity: newQuantity };
      sendLowStockAlert([updatedMat]).catch(console.error);
    }

    res.status(201).json({ message: 'Transaction created.', transaction: txnResult.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};
