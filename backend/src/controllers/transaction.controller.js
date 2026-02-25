const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const { sendLowStockAlert } = require('../utils/email');

// GET /api/transactions
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, type, material_id, performed_by, date_from, date_to,
            sort_by = 'created_at', sort_order = 'desc' } = req.query;
    const pg = parseInt(page);
    const lim = parseInt(limit);
    const skip = (pg - 1) * lim;

    const where = {};
    if (type) where.type = type;
    if (material_id) where.materialId = parseInt(material_id);
    if (performed_by) where.performedBy = performed_by;
    if (date_from || date_to) {
      where.createdAt = {};
      if (date_from) where.createdAt.gte = new Date(date_from);
      if (date_to)   where.createdAt.lte = new Date(date_to);
    }

    const [total, transactions] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        include: {
          material: { select: { name: true, sku: true } },
          performer: { select: { firstName: true, lastName: true } },
        },
        orderBy: { createdAt: sort_order === 'asc' ? 'asc' : 'desc' },
        skip,
        take: lim,
      }),
    ]);

    const rows = transactions.map(t => ({
      id: t.id, material_id: t.materialId, type: t.type,
      quantity: t.quantity, previous_quantity: t.previousQuantity,
      new_quantity: t.newQuantity, unit_price: t.unitPrice,
      total_price: t.totalPrice, reference_number: t.referenceNumber,
      from_warehouse_id: t.fromWarehouseId, to_warehouse_id: t.toWarehouseId,
      notes: t.notes, performed_by: t.performedBy, created_at: t.createdAt,
      material_name: t.material ? t.material.name : null,
      material_sku:  t.material ? t.material.sku  : null,
      performed_by_name: t.performer
        ? t.performer.firstName + ' ' + t.performer.lastName : null,
    }));

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) { next(err); }
};

// GET /api/transactions/:id
exports.getById = async (req, res, next) => {
  try {
    const t = await prisma.transaction.findUnique({
      where: { id: req.params.id },
      include: {
        material: { select: { name: true, sku: true } },
        performer: { select: { firstName: true, lastName: true } },
      },
    });
    if (!t) return res.status(404).json({ error: 'Transaction not found.' });

    res.json({
      id: t.id, material_id: t.materialId, type: t.type,
      quantity: t.quantity, previous_quantity: t.previousQuantity,
      new_quantity: t.newQuantity, unit_price: t.unitPrice,
      total_price: t.totalPrice, reference_number: t.referenceNumber,
      from_warehouse_id: t.fromWarehouseId, to_warehouse_id: t.toWarehouseId,
      notes: t.notes, performed_by: t.performedBy, created_at: t.createdAt,
      material_name: t.material ? t.material.name : null,
      material_sku:  t.material ? t.material.sku  : null,
      performed_by_name: t.performer
        ? t.performer.firstName + ' ' + t.performer.lastName : null,
    });
  } catch (err) { next(err); }
};

// POST /api/transactions
exports.create = async (req, res, next) => {
  try {
    const { material_id, type, quantity, unit_price, reference_number, notes,
            from_warehouse_id, to_warehouse_id } = req.body;

    const result = await prisma.$transaction(async (tx) => {
      // Lock material row via raw query
      const mats = await tx.$queryRawUnsafe(
        'SELECT * FROM materials WHERE id = $1 FOR UPDATE', parseInt(material_id)
      );
      if (mats.length === 0) throw { status: 404, message: 'Material not found.' };

      const material = mats[0];
      const previousQuantity = parseFloat(material.quantity);
      let newQuantity;

      switch (type) {
        case 'purchase': case 'return':
          newQuantity = previousQuantity + parseFloat(quantity);
          break;
        case 'issue':
          if (previousQuantity < parseFloat(quantity))
            throw { status: 400, message: 'Insufficient stock. Available: ' + previousQuantity };
          newQuantity = previousQuantity - parseFloat(quantity);
          break;
        case 'adjustment':
          newQuantity = parseFloat(quantity);
          break;
        case 'transfer':
          if (previousQuantity < parseFloat(quantity))
            throw { status: 400, message: 'Insufficient stock for transfer. Available: ' + previousQuantity };
          newQuantity = previousQuantity - parseFloat(quantity);
          break;
        default:
          throw { status: 400, message: 'Invalid transaction type.' };
      }

      const price = unit_price || parseFloat(material.unit_price);
      const totalPrice = parseFloat(quantity) * parseFloat(price);
      const refNum = reference_number ||
        'TXN-' + new Date().toISOString().slice(0,10).replace(/-/g,'') + '-' + Date.now().toString(36).toUpperCase();

      const txn = await tx.transaction.create({
        data: {
          materialId: parseInt(material_id), type, quantity: parseFloat(quantity),
          previousQuantity, newQuantity, unitPrice: parseFloat(price), totalPrice,
          referenceNumber: refNum, fromWarehouseId: from_warehouse_id ? parseInt(from_warehouse_id) : undefined,
          toWarehouseId: to_warehouse_id ? parseInt(to_warehouse_id) : undefined,
          notes, performedBy: req.user.id,
        },
      });

      await tx.material.update({
        where: { id: parseInt(material_id) },
        data: {
          quantity: newQuantity,
          ...(type === 'transfer' && to_warehouse_id ? { warehouseId: parseInt(to_warehouse_id) } : {}),
        },
      });

      return { txn, material, newQuantity, previousQuantity };
    });

    await auditLog(req.user.id, 'CREATE', 'transaction', result.txn.id,
      { quantity: result.previousQuantity },
      { quantity: result.newQuantity, type }, req);

    if (result.newQuantity <= parseFloat(result.material.minimum_stock)) {
      sendLowStockAlert([{ ...result.material, quantity: result.newQuantity }]).catch(console.error);
    }

    res.status(201).json({ message: 'Transaction created.', transaction: result.txn });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
};
