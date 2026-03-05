const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const { sendLowStockAlert } = require('../utils/email');
const { notifyAdminsAndManagers } = require('../utils/createNotification');

// GET /api/transactions
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, type, material_id, performed_by, date_from, date_to,
      department_id, sort_by = 'created_at', sort_order = 'desc' } = req.query;
    const pg = parseInt(page);
    const lim = parseInt(limit);
    const skip = (pg - 1) * lim;
    const txnSortMap = { reference_number: 'referenceNumber', type: 'type', quantity: 'quantity', total_price: 'totalPrice', created_at: 'createdAt' };
    const txnSortField = txnSortMap[sort_by] || 'createdAt';

    const where = {};
    if (type) where.type = type;
    if (material_id) where.materialId = parseInt(material_id);
    if (performed_by) where.performedBy = performed_by;
    if (department_id) where.departmentId = parseInt(department_id);
    if (date_from || date_to) {
      where.createdAt = {};
      if (date_from) where.createdAt.gte = new Date(date_from);
      if (date_to) where.createdAt.lte = new Date(date_to);
    }

    const [total, transactions] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        include: {
          material: { select: { name: true, sku: true } },
          performer: { select: { firstName: true, lastName: true } },
          department: { select: { name: true, code: true } },
          fromWarehouse: { select: { name: true } },
          toWarehouse: { select: { name: true } },
        },
        orderBy: { [txnSortField]: sort_order === 'asc' ? 'asc' : 'desc' },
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
      from_warehouse_name: t.fromWarehouse ? t.fromWarehouse.name : null,
      to_warehouse_name: t.toWarehouse ? t.toWarehouse.name : null,
      department_id: t.departmentId,
      notes: t.notes, performed_by: t.performedBy, created_at: t.createdAt,
      material_name: t.material ? t.material.name : null,
      material_sku: t.material ? t.material.sku : null,
      performed_by_name: t.performer
        ? t.performer.firstName + ' ' + t.performer.lastName : null,
      department_name: t.department ? t.department.name : null,
      department_code: t.department ? t.department.code : null,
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
        department: { select: { name: true, code: true } },
        fromWarehouse: { select: { name: true } },
        toWarehouse: { select: { name: true } },
      },
    });
    if (!t) return res.status(404).json({ error: 'Transaction not found.' });

    res.json({
      id: t.id, material_id: t.materialId, type: t.type,
      quantity: t.quantity, previous_quantity: t.previousQuantity,
      new_quantity: t.newQuantity, unit_price: t.unitPrice,
      total_price: t.totalPrice, reference_number: t.referenceNumber,
      from_warehouse_id: t.fromWarehouseId, to_warehouse_id: t.toWarehouseId,
      from_warehouse_name: t.fromWarehouse ? t.fromWarehouse.name : null,
      to_warehouse_name: t.toWarehouse ? t.toWarehouse.name : null,
      department_id: t.departmentId,
      notes: t.notes, performed_by: t.performedBy, created_at: t.createdAt,
      material_name: t.material ? t.material.name : null,
      material_sku: t.material ? t.material.sku : null,
      performed_by_name: t.performer
        ? t.performer.firstName + ' ' + t.performer.lastName : null,
      department_name: t.department ? t.department.name : null,
      department_code: t.department ? t.department.code : null,
    });
  } catch (err) { next(err); }
};

// POST /api/transactions
exports.create = async (req, res, next) => {
  try {
    const { material_id, type, quantity, unit_price, reference_number, notes,
      from_warehouse_id, to_warehouse_id, department_id } = req.body;

    // Validation: Check for potential double-entry with Purchase Transactions vs POs
    // Block purchase transactions if ANY open/pending PO exists for the same material
    if (type === 'purchase') {
      const mat = await prisma.material.findUnique({ where: { id: parseInt(material_id) } });
      if (mat) {
        // Find ANY pending/planned PO for this material (regardless of approval status)
        const openPO = await prisma.purchaseOrderItem.findFirst({
          where: {
            material: {
              sku: mat.sku
            },
            purchaseOrder: {
              status: {
                in: ['pending', 'approved', 'partial_received'] // ALL open statuses
              }
            }
          },
          include: {
            purchaseOrder: {
              select: {
                id: true,
                orderNumber: true,
                status: true
              }
            },
            material: {
              select: {
                id: true,
                sku: true,
                name: true
              }
            }
          }
        });

        if (openPO) {
          return res.status(409).json({
            error: 'Purchase order already planned for this material',
            warning: `Purchase order ${openPO.purchaseOrder.orderNumber} (status: ${openPO.purchaseOrder.status}) is planned for ${openPO.material?.name} (${openPO.material?.sku}). Complete or cancel that PO first to avoid double-counting.`,
            po_id: openPO.purchaseOrder.id,
            po_number: openPO.purchaseOrder.orderNumber,
            po_status: openPO.purchaseOrder.status,
          });
        }
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      if (type === 'transfer') {
        // Special handling for transfers with multi-warehouse materials
        if (!from_warehouse_id || !to_warehouse_id) {
          throw { status: 400, message: 'Both from_warehouse_id and to_warehouse_id are required for transfers.' };
        }
        if (from_warehouse_id === to_warehouse_id) {
          throw { status: 400, message: 'Source and destination warehouses cannot be the same.' };
        }

        // Lock and find source material
        const sourceMaterials = await tx.$queryRaw`
          SELECT * FROM materials WHERE id = ${parseInt(material_id)} AND warehouse_id = ${parseInt(from_warehouse_id)} FOR UPDATE
        `;
        if (sourceMaterials.length === 0) {
          throw { status: 404, message: 'Material not found in source warehouse.' };
        }

        const sourceMaterial = sourceMaterials[0];
        const previousQuantity = parseFloat(sourceMaterial.quantity);
        const transferQty = parseFloat(quantity);

        if (previousQuantity < transferQty) {
          throw { status: 400, message: `Insufficient stock for transfer. Available: ${previousQuantity}` };
        }

        const newSourceQuantity = previousQuantity - transferQty;
        const price = unit_price || parseFloat(sourceMaterial.unit_price);
        const totalPrice = transferQty * price;
        const refNum = reference_number ||
          'TXN-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Date.now().toString(36).toUpperCase();

        // Update source material quantity
        await tx.material.update({
          where: { id: parseInt(material_id) },
          data: { quantity: newSourceQuantity },
        });

        // Lock and find destination material using raw query to ensure proper locking
        const destMaterials = await tx.$queryRaw`
          SELECT * FROM materials 
          WHERE sku = ${sourceMaterial.sku} AND warehouse_id = ${parseInt(to_warehouse_id)} 
          FOR UPDATE
        `;

        let newDestinationQuantity;
        let destinationMaterial;
        
        if (destMaterials && destMaterials.length > 0) {
          // Update existing destination material
          destinationMaterial = destMaterials[0];
          const prevDestQuantity = parseFloat(destinationMaterial.quantity);
          newDestinationQuantity = prevDestQuantity + transferQty;
          
          await tx.material.update({
            where: { id: destinationMaterial.id },
            data: { quantity: newDestinationQuantity },
          });
        } else {
          // Create new destination material record
          newDestinationQuantity = transferQty;
          destinationMaterial = await tx.material.create({
            data: {
              name: sourceMaterial.name,
              description: sourceMaterial.description,
              sku: sourceMaterial.sku,
              barcode: sourceMaterial.barcode,
              categoryId: sourceMaterial.category_id,
              supplierId: sourceMaterial.supplier_id,
              warehouseId: parseInt(to_warehouse_id),
              quantity: newDestinationQuantity,
              unit: sourceMaterial.unit,
              unitPrice: parseFloat(sourceMaterial.unit_price),
              minimumStock: parseFloat(sourceMaterial.minimum_stock || 0),
              maximumStock: sourceMaterial.maximum_stock ? parseFloat(sourceMaterial.maximum_stock) : null,
              reorderPoint: sourceMaterial.reorder_point ? parseFloat(sourceMaterial.reorder_point) : null,
              warehouseLocation: sourceMaterial.warehouse_location,
              imageUrl: sourceMaterial.image_url,
              isActive: sourceMaterial.is_active,
            },
          });
        }

        // Create transfer transaction
        const txn = await tx.transaction.create({
          data: {
            materialId: parseInt(material_id),
            type: 'transfer',
            quantity: transferQty,
            previousQuantity,
            newQuantity: newSourceQuantity,
            unitPrice: price,
            totalPrice,
            referenceNumber: refNum,
            fromWarehouseId: parseInt(from_warehouse_id),
            toWarehouseId: parseInt(to_warehouse_id),
            departmentId: department_id ? parseInt(department_id) : undefined,
            notes,
            performedBy: req.user.id,
          },
        });

        return { 
          txn, 
          sourceMaterial, 
          destinationMaterial, 
          newQuantity: newSourceQuantity, 
          previousQuantity,
          transferQuantity: transferQty,
        };
      } else {
        // Original logic for non-transfer transactions
        // Lock material row via raw query
        const mats = await tx.$queryRaw`SELECT * FROM materials WHERE id = ${parseInt(material_id)} FOR UPDATE`;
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
          default:
            throw { status: 400, message: 'Invalid transaction type.' };
        }

        const price = unit_price || parseFloat(material.unit_price);
        const totalPrice = parseFloat(quantity) * parseFloat(price);
        const refNum = reference_number ||
          'TXN-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Date.now().toString(36).toUpperCase();

        const txn = await tx.transaction.create({
          data: {
            materialId: parseInt(material_id), type, quantity: parseFloat(quantity),
            previousQuantity, newQuantity, unitPrice: parseFloat(price), totalPrice,
            referenceNumber: refNum, fromWarehouseId: from_warehouse_id ? parseInt(from_warehouse_id) : undefined,
            toWarehouseId: to_warehouse_id ? parseInt(to_warehouse_id) : undefined,
            departmentId: department_id ? parseInt(department_id) : undefined,
            notes, performedBy: req.user.id,
          },
        });

        await tx.material.update({
          where: { id: parseInt(material_id) },
          data: { quantity: newQuantity },
        });

        return { txn, material, newQuantity, previousQuantity };
      }
    });

    await auditLog(req.user.id, 'CREATE', 'transaction', result.txn.id,
      { quantity: result.previousQuantity },
      { 
        quantity: result.newQuantity, 
        type, 
        ...(type === 'transfer' ? { destination_quantity: result.transferQuantity } : {})
      }, req);

    if (result.newQuantity <= parseFloat((result.sourceMaterial || result.material).minimum_stock)) {
      const mat = result.sourceMaterial || result.material;
      sendLowStockAlert([{ ...mat, quantity: result.newQuantity }]).catch(console.error);
      notifyAdminsAndManagers({
        title: 'Low Stock Alert',
        message: `${mat.name} is running low (${result.newQuantity} ${mat.unit} remaining — minimum: ${mat.minimum_stock}).`,
        type: 'warning', link: '/materials',
      }).catch(() => {});
    }

    res.status(201).json({ message: 'Transaction created.', transaction: result.txn });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
};

// PUT /api/transactions/:id (Update notes/type only - audit-safe)
exports.update = async (req, res, next) => {
  try {
    const { notes, type } = req.body;
    const txn = await prisma.transaction.findUnique({ where: { id: req.params.id } });
    if (!txn) return res.status(404).json({ error: 'Transaction not found.' });

    const oldData = { notes: txn.notes, type: txn.type };
    const updateData = {};
    if (notes !== undefined) updateData.notes = notes;
    if (type && ['purchase', 'issue', 'return', 'adjustment', 'transfer'].includes(type)) {
      updateData.type = type;
    }

    const updated = await prisma.transaction.update({
      where: { id: req.params.id },
      data: updateData,
    });

    await auditLog(req.user.id, 'UPDATE', 'transaction', req.params.id, oldData, updateData, req);
    res.json({ message: 'Transaction updated.', transaction: updated });
  } catch (err) { next(err); }
};

// DELETE /api/transactions/:id (Soft delete - Admin only)
exports.delete = async (req, res, next) => {
  try {
    const txn = await prisma.transaction.findUnique({ where: { id: req.params.id } });
    if (!txn) return res.status(404).json({ error: 'Transaction not found.' });

    await prisma.transaction.delete({ where: { id: req.params.id } });

    await auditLog(req.user.id, 'DELETE', 'transaction', req.params.id, txn, null, req);
    res.json({ message: 'Transaction deleted.' });
  } catch (err) { next(err); }
};
