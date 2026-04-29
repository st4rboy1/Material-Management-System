const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const crypto = require('crypto');
const { createNotification, notifyAdminsAndManagers } = require('../utils/createNotification');

// Helper function to generate a unique order number
const generateUniqueOrderNumber = async (tx) => {
  const year = new Date().getFullYear();
  const startOfYear = new Date(year + '-01-01');
  const endOfYear = new Date(year + 1 + '-01-01');

  let orderNum;
  let attempts = 0;
  const maxAttempts = 5;

  while (attempts < maxAttempts) {
    const count = await tx.purchaseOrder.count({
      where: { createdAt: { gte: startOfYear, lt: endOfYear } },
    });
    const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    orderNum = `PO-${year}-${String(count + 1).padStart(4, '0')}-${randomSuffix}`;

    // Check if this order number already exists
    const existing = await tx.purchaseOrder.findUnique({
      where: { orderNumber: orderNum },
    });

    if (!existing) {
      return orderNum;
    }

    attempts++;
  }

  // Fallback: generate completely unique number using timestamp + crypto
  return `PO-${year}-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
};

// GET /api/purchase-orders
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      supplier_id,
      show_archived,
      sort_by = 'created_at',
      sort_order = 'desc',
    } = req.query;
    const pg = parseInt(page);
    const lim = parseInt(limit);
    const skip = (pg - 1) * lim;
    const poSortMap = {
      order_number: 'orderNumber',
      total_amount: 'totalAmount',
      status: 'status',
      created_at: 'createdAt',
    };
    const poSortField = poSortMap[sort_by] || 'createdAt';

    let where = {};
    if (show_archived === 'true') {
      where.isActive = false;
    } else {
      where.isActive = true;
    }
    if (status) where.status = status;
    if (supplier_id) where.supplierId = parseInt(supplier_id);

    const [total, orders] = await Promise.all([
      prisma.purchaseOrder.count({ where }),
      prisma.purchaseOrder.findMany({
        where,
        include: {
          supplier: { select: { name: true } },
          warehouse: { select: { name: true } },
          creator: { select: { firstName: true, lastName: true } },
          approver: { select: { firstName: true, lastName: true } },
          _count: { select: { items: true } },
        },
        orderBy: { [poSortField]: sort_order === 'asc' ? 'asc' : 'desc' },
        skip,
        take: lim,
      }),
    ]);

    const rows = orders.map((po) => ({
      id: po.id,
      order_number: po.orderNumber,
      supplier_id: po.supplierId,
      warehouse_id: po.warehouseId,
      status: po.status,
      total_amount: po.totalAmount,
      expected_delivery: po.expectedDelivery,
      actual_delivery: po.actualDelivery,
      notes: po.notes,
      created_by: po.createdBy,
      approved_by: po.approvedBy,
      approved_at: po.approvedAt,
      created_at: po.createdAt,
      updated_at: po.updatedAt,
      supplier_name: po.supplier ? po.supplier.name : null,
      warehouse_name: po.warehouse ? po.warehouse.name : null,
      created_by_name: po.creator ? po.creator.firstName + ' ' + po.creator.lastName : null,
      approved_by_name: po.approver ? po.approver.firstName + ' ' + po.approver.lastName : null,
      item_count: po._count.items,
    }));

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) {
    next(err);
  }
};

// GET /api/purchase-orders/:id
exports.getById = async (req, res, next) => {
  try {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: req.params.id },
      include: {
        supplier: { select: { name: true } },
        warehouse: { select: { name: true } },
        creator: { select: { firstName: true, lastName: true } },
        approver: { select: { firstName: true, lastName: true } },
        items: {
          include: { material: { select: { name: true, sku: true, unit: true } } },
        },
      },
    });
    if (!po) return res.status(404).json({ error: 'Purchase order not found.' });

    const items = po.items.map((i) => ({
      id: i.id,
      purchase_order_id: i.purchaseOrderId,
      material_id: i.materialId,
      quantity: i.quantity,
      unit_price: i.unitPrice,
      total_price: i.totalPrice,
      received_quantity: i.receivedQuantity,
      created_at: i.createdAt,
      material_name: i.material ? i.material.name : null,
      material_sku: i.material ? i.material.sku : null,
      material_unit: i.material ? i.material.unit : null,
      purchase_unit: i.purchaseUnit ?? null,
      conversion_factor: i.conversionFactor ? Number(i.conversionFactor) : null,
    }));

    res.json({
      id: po.id,
      order_number: po.orderNumber,
      supplier_id: po.supplierId,
      warehouse_id: po.warehouseId,
      status: po.status,
      total_amount: po.totalAmount,
      expected_delivery: po.expectedDelivery,
      actual_delivery: po.actualDelivery,
      notes: po.notes,
      created_by: po.createdBy,
      approved_by: po.approvedBy,
      approved_at: po.approvedAt,
      created_at: po.createdAt,
      updated_at: po.updatedAt,
      supplier_name: po.supplier ? po.supplier.name : null,
      warehouse_name: po.warehouse ? po.warehouse.name : null,
      created_by_name: po.creator ? po.creator.firstName + ' ' + po.creator.lastName : null,
      approved_by_name: po.approver ? po.approver.firstName + ' ' + po.approver.lastName : null,
      items,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/purchase-orders
exports.create = async (req, res, next) => {
  try {
    const { supplier_id, warehouse_id, items, expected_delivery, notes } = req.body;

    const result = await prisma.$transaction(async (tx) => {
      const orderNum = await generateUniqueOrderNumber(tx);

      let totalAmount = 0;
      for (const item of items) {
        totalAmount += parseFloat(item.quantity) * parseFloat(item.unit_price);
      }

      const po = await tx.purchaseOrder.create({
        data: {
          orderNumber: orderNum,
          supplierId: parseInt(supplier_id),
          warehouseId: warehouse_id ? parseInt(warehouse_id) : undefined,
          totalAmount,
          expectedDelivery: expected_delivery ? new Date(expected_delivery) : undefined,
          notes,
          createdBy: req.user.id,
          items: {
            create: await Promise.all(
              items.map(async (i) => {
                const mat = await tx.material.findUnique({
                  where: { id: parseInt(i.material_id) },
                  select: { purchaseUnit: true, conversionFactor: true },
                });
                return {
                  materialId: parseInt(i.material_id),
                  quantity: parseFloat(i.quantity),
                  unitPrice: parseFloat(i.unit_price),
                  totalPrice: parseFloat(i.quantity) * parseFloat(i.unit_price),
                  purchaseUnit: mat?.purchaseUnit ?? undefined,
                  conversionFactor: mat?.conversionFactor
                    ? Number(mat.conversionFactor)
                    : undefined,
                };
              }),
            ),
          },
        },
      });

      return po;
    });

    await auditLog(req.user.id, 'CREATE', 'purchase_order', result.id, null, result, req);
    res.status(201).json({ message: 'Purchase order created.', purchase_order: result });
  } catch (err) {
    next(err);
  }
};

// PUT /api/purchase-orders/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { supplier_id, warehouse_id, items, expected_delivery, notes } = req.body;

    const existing = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Purchase order not found.' });
    if (existing.status !== 'pending')
      return res
        .status(400)
        .json({ error: 'Only pending orders can be edited. Current status: ' + existing.status });

    const result = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;
      if (items && items.length > 0) {
        for (const item of items) {
          totalAmount += parseFloat(item.quantity) * parseFloat(item.unit_price);
        }
        // Delete existing items and recreate
        await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } });
        for (const item of items) {
          const mat = await tx.material.findUnique({
            where: { id: parseInt(item.material_id) },
            select: { purchaseUnit: true, conversionFactor: true },
          });
          await tx.purchaseOrderItem.create({
            data: {
              purchaseOrderId: id,
              materialId: parseInt(item.material_id),
              quantity: parseFloat(item.quantity),
              unitPrice: parseFloat(item.unit_price),
              totalPrice: parseFloat(item.quantity) * parseFloat(item.unit_price),
              purchaseUnit: mat?.purchaseUnit ?? undefined,
              conversionFactor: mat?.conversionFactor ? Number(mat.conversionFactor) : undefined,
            },
          });
        }
      } else {
        totalAmount = parseFloat(existing.totalAmount);
      }

      const po = await tx.purchaseOrder.update({
        where: { id },
        data: {
          supplierId: supplier_id ? parseInt(supplier_id) : undefined,
          warehouseId: warehouse_id ? parseInt(warehouse_id) : undefined,
          totalAmount,
          expectedDelivery: expected_delivery ? new Date(expected_delivery) : undefined,
          notes: notes !== undefined ? notes : undefined,
        },
      });

      return po;
    });

    await auditLog(req.user.id, 'UPDATE', 'purchase_order', id, existing, result, req);
    res.json({ message: 'Purchase order updated.', purchase_order: result });
  } catch (err) {
    next(err);
  }
};

// PUT /api/purchase-orders/:id/approve
exports.approve = async (req, res, next) => {
  try {
    const { id } = req.params;

    const po = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) return res.status(404).json({ error: 'Purchase order not found.' });
    if (po.status !== 'pending')
      return res.status(400).json({ error: 'Cannot approve order with status: ' + po.status });

    await prisma.purchaseOrder.update({
      where: { id },
      data: { status: 'approved', approvedBy: req.user.id, approvedAt: new Date() },
    });

    await auditLog(
      req.user.id,
      'APPROVE',
      'purchase_order',
      id,
      { status: 'pending' },
      { status: 'approved' },
      req,
    );

    if (po.createdBy && po.createdBy !== req.user.id) {
      createNotification(po.createdBy, {
        title: 'Purchase Order Approved',
        message: `Your purchase order has been approved and is ready to receive.`,
        type: 'success',
        link: '/purchase-orders',
      }).catch(() => {});
    }

    res.json({
      message: 'Purchase order approved. Stock will be updated when marked as received.',
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/purchase-orders/:id/reject
exports.reject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const po = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) return res.status(404).json({ error: 'Purchase order not found.' });
    if (po.status !== 'pending')
      return res.status(400).json({ error: 'Cannot reject order with status: ' + po.status });

    const existingNotes = po.notes ? po.notes + ' | ' : '';
    await prisma.purchaseOrder.update({
      where: { id },
      data: {
        status: 'rejected',
        approvedBy: req.user.id,
        approvedAt: new Date(),
        notes: existingNotes + 'Rejected: ' + (reason || 'No reason provided'),
      },
    });

    await auditLog(
      req.user.id,
      'REJECT',
      'purchase_order',
      id,
      { status: 'pending' },
      { status: 'rejected', reason },
      req,
    );

    if (po.createdBy && po.createdBy !== req.user.id) {
      createNotification(po.createdBy, {
        title: 'Purchase Order Rejected',
        message: `Your purchase order was rejected. Reason: ${reason || 'No reason provided'}.`,
        type: 'error',
        link: '/purchase-orders',
      }).catch(() => {});
    }

    res.json({ message: 'Purchase order rejected.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/purchase-orders/:id/receive
exports.receive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { received_items } = req.body; // optional: [{ item_id, received_quantity }]

    let finalStatus = 'received';

    await prisma.$transaction(async (tx) => {
      // Lock PO row
      const pos =
        await tx.$queryRaw`SELECT * FROM purchase_orders WHERE id = ${id}::uuid FOR UPDATE`;
      if (pos.length === 0) throw { status: 404, message: 'Purchase order not found.' };
      const po = pos[0];
      if (!['approved', 'partial'].includes(po.status))
        throw {
          status: 400,
          message:
            'Only approved or partially received orders can be updated. Current status: ' +
            po.status,
        };

      // Get PO items and build map of user-provided received quantities
      const items = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: id } });
      const receivedMap = {};
      if (received_items && Array.isArray(received_items)) {
        for (const r of received_items) {
          receivedMap[r.item_id] = parseFloat(r.received_quantity);
        }
      }

      let allFullyReceived = true;

      for (const item of items) {
        if (!item.materialId) continue;

        const orderedQty = parseFloat(item.quantity);
        const alreadyReceived = parseFloat(item.receivedQuantity) || 0;
        const remaining = orderedQty - alreadyReceived;

        // Item already fully received from a previous delivery — skip
        if (remaining <= 0.0001) continue;

        // Default to receiving all remaining if not specified
        const thisReceiveQty =
          receivedMap[item.id] !== undefined ? receivedMap[item.id] : remaining;

        // Guard: cannot receive more than what was ordered
        if (thisReceiveQty > remaining + 0.0001) {
          const fmt = (n) => (n % 1 === 0 ? String(n) : n.toFixed(3));
          throw {
            status: 400,
            message: `Cannot receive more than the remaining ordered quantity for item ${item.id}. Ordered: ${fmt(orderedQty)}, already received: ${fmt(alreadyReceived)}, remaining: ${fmt(remaining)}, attempted: ${fmt(thisReceiveQty)}.`,
          };
        }

        if (thisReceiveQty <= 0) {
          // User chose to skip this item this round — still not fully received
          allFullyReceived = false;
          continue;
        }

        const newCumulativeReceived = alreadyReceived + thisReceiveQty;
        if (newCumulativeReceived < orderedQty - 0.0001) allFullyReceived = false;

        // Lock material row
        const mats =
          await tx.$queryRaw`SELECT * FROM materials WHERE id = ${item.materialId} FOR UPDATE`;
        if (mats.length === 0) continue;
        const mat = mats[0];

        const targetWarehouseId = po.warehouse_id
          ? parseInt(String(po.warehouse_id), 10)
          : parseInt(String(mat.receiving_warehouse_id ?? mat.receivingWarehouseId ?? ''), 10);

        if (!targetWarehouseId) {
          throw {
            status: 400,
            message:
              'Purchase order does not have a receiving warehouse configured, so stock cannot be updated.',
          };
        }

        // Apply conversion: PO qty is in purchase units, stock is tracked in base units
        const convFactor = item.conversionFactor ? parseFloat(item.conversionFactor) : 1;
        const baseUnitQty = thisReceiveQty * convFactor;

        const stockRows = await tx.$queryRaw`
          SELECT * FROM stock
          WHERE material_id = ${item.materialId} AND warehouse_id = ${targetWarehouseId}
          FOR UPDATE
        `;

        const stock =
          stockRows.length > 0
            ? stockRows[0]
            : await tx.stock.create({
                data: {
                  materialId: item.materialId,
                  warehouseId: targetWarehouseId,
                  quantity: 0,
                },
              });

        const prevQty = parseFloat(String(stock.quantity || 0));
        const newQty = prevQty + baseUnitQty;

        await tx.stock.update({ where: { id: stock.id }, data: { quantity: newQty } });
        // Accumulate received quantity (not overwrite)
        await tx.purchaseOrderItem.update({
          where: { id: item.id },
          data: { receivedQuantity: newCumulativeReceived },
        });

        const notesText =
          convFactor !== 1 && item.purchaseUnit
            ? `Stock received from PO ${po.order_number} (${thisReceiveQty} ${item.purchaseUnit} × ${convFactor} = ${baseUnitQty} ${mat.unit})`
            : `Stock received from PO ${po.order_number}`;

        await tx.transaction.create({
          data: {
            materialId: item.materialId,
            type: 'purchase',
            quantity: baseUnitQty,
            previousQuantity: prevQty,
            newQuantity: newQty,
            unitPrice: parseFloat(item.unitPrice),
            totalPrice: baseUnitQty * parseFloat(item.unitPrice),
            referenceNumber: po.order_number,
            toWarehouseId: targetWarehouseId,
            notes: notesText,
            performedBy: req.user.id,
          },
        });
      }

      // Determine final PO status based on whether all items are fully received
      finalStatus = allFullyReceived ? 'received' : 'partial';

      await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: finalStatus,
          // Only stamp actual delivery date when fully received
          ...(finalStatus === 'received' ? { actualDelivery: new Date() } : {}),
        },
      });
    });

    await auditLog(
      req.user.id,
      'RECEIVE',
      'purchase_order',
      id,
      { status: 'approved' },
      { status: finalStatus },
      req,
    );

    if (finalStatus === 'received') {
      notifyAdminsAndManagers({
        title: 'Stock Received',
        message: `A purchase order has been fully received and inventory has been updated.`,
        type: 'success',
        link: '/purchase-orders',
      }).catch(() => {});
    } else {
      notifyAdminsAndManagers({
        title: 'Partial Delivery',
        message: `A purchase order was partially received. Remaining items are still pending delivery.`,
        type: 'info',
        link: '/purchase-orders',
      }).catch(() => {});
    }

    res.json({
      message:
        finalStatus === 'received'
          ? 'Purchase order fully received and stock updated.'
          : 'Partial delivery recorded. Stock updated for received items. Order remains open for remaining items.',
      status: finalStatus,
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
};

// PUT /api/purchase-orders/:id/cancel
exports.cancel = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const po = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) return res.status(404).json({ error: 'Purchase order not found.' });
    if (!['pending', 'partial'].includes(po.status))
      return res
        .status(400)
        .json({
          error:
            'Only pending or partially-received orders can be cancelled. Current status: ' +
            po.status,
        });

    const existingNotes = po.notes ? po.notes + ' | ' : '';
    const newStatus = po.status === 'partial' ? 'cancelled_partial' : 'cancelled';
    await prisma.purchaseOrder.update({
      where: { id },
      data: {
        status: newStatus,
        notes: existingNotes + 'Cancelled: ' + (reason || 'No reason provided'),
      },
    });

    await auditLog(
      req.user.id,
      'CANCEL',
      'purchase_order',
      id,
      { status: 'pending' },
      { status: 'cancelled', reason },
      req,
    );

    if (po.createdBy && po.createdBy !== req.user.id) {
      createNotification(po.createdBy, {
        title: 'Purchase Order Cancelled',
        message: `Your purchase order has been cancelled. Reason: ${reason || 'No reason provided'}.`,
        type: 'warning',
        link: '/purchase-orders',
      }).catch(() => {});
    }

    res.json({
      message:
        po.status === 'partial'
          ? 'Purchase order cancelled. Note: Some items were already received and stock has been updated.'
          : 'Purchase order cancelled.',
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/purchase-orders/:id (Soft delete pending orders only - Admin only)
exports.archive = async (req, res, next) => {
  try {
    const { id } = req.params;

    const po = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) return res.status(404).json({ error: 'Purchase order not found.' });
    if (po.status !== 'pending')
      return res.status(400).json({ error: 'Only pending orders can be archived.' });

    await prisma.purchaseOrder.update({ where: { id }, data: { isActive: false } });

    await auditLog(req.user.id, 'ARCHIVE', 'purchase_order', id, po, null, req);
    res.json({ message: 'Purchase order archived.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/purchase-orders/:id/restore
exports.restore = async (req, res, next) => {
  try {
    const { id } = req.params;

    const po = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) return res.status(404).json({ error: 'Purchase order not found.' });

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: { isActive: true },
    });

    await auditLog(req.user.id, 'RESTORE', 'purchase_order', id, po, updated, req);
    res.json({ message: 'Purchase order restored.' });
  } catch (err) {
    next(err);
  }
};
