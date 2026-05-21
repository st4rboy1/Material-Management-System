const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const { sendLowStockAlert } = require('../utils/email');
const { notifyAdminsAndManagers } = require('../utils/createNotification');

// GET /api/transactions
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      type,
      material_id,
      performed_by,
      date_from,
      date_to,
      department_id,
      employee_id,
      sort_by = 'created_at',
      sort_order = 'desc',
      search,
    } = req.query;
    const pg = parseInt(page);
    const lim = parseInt(limit);
    const skip = (pg - 1) * lim;
    const txnSortMap = {
      reference_number: 'referenceNumber',
      type: 'type',
      quantity: 'quantity',
      total_price: 'totalPrice',
      created_at: 'createdAt',
    };
    const txnSortField = txnSortMap[sort_by] || 'createdAt';

    const where = {};
    if (type) where.type = type;
    if (material_id) where.materialId = parseInt(material_id);
    if (performed_by) where.performedBy = performed_by;
    if (department_id) where.departmentId = parseInt(department_id);
    if (employee_id) where.employeeId = parseInt(employee_id);
    if (date_from || date_to) {
      where.createdAt = {};
      if (date_from) where.createdAt.gte = new Date(date_from);
      if (date_to) where.createdAt.lte = new Date(date_to);
    }
    if (search) {
      where.OR = [
        { referenceNumber: { contains: search, mode: 'insensitive' } },
        { material: { name: { contains: search, mode: 'insensitive' } } },
        { material: { sku: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, transactions] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        include: {
          material: { select: { name: true, sku: true } },
          performer: { select: { firstName: true, lastName: true } },
          department: {
            select: {
              name: true,
              code: true,
              company: { select: { id: true, name: true, code: true } },
            },
          },
          employee: {
            select: {
              firstName: true,
              lastName: true,
              employeeCode: true,
              department: { select: { company: { select: { id: true, name: true, code: true } } } },
            },
          },
          fromWarehouse: { select: { name: true } },
          toWarehouse: { select: { name: true } },
        },
        orderBy: { [txnSortField]: sort_order === 'asc' ? 'asc' : 'desc' },
        skip,
        take: lim,
      }),
    ]);

    const rows = transactions.map((t) => {
      const company = t.department?.company || t.employee?.department?.company || null;

      return {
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
        from_warehouse_name: t.fromWarehouse ? t.fromWarehouse.name : null,
        to_warehouse_name: t.toWarehouse ? t.toWarehouse.name : null,
        department_id: t.departmentId,
        employee_id: t.employeeId,
        company_id: company?.id || null,
        company_name: company?.name || null,
        company_code: company?.code || null,
        notes: t.notes,
        performed_by: t.performedBy,
        created_at: t.createdAt,
        material_name: t.material ? t.material.name : null,
        material_sku: t.material ? t.material.sku : null,
        performed_by_name: t.performer ? t.performer.firstName + ' ' + t.performer.lastName : null,
        department_name: t.department ? t.department.name : null,
        department_code: t.department ? t.department.code : null,
        employee_name: t.employee ? t.employee.firstName + ' ' + t.employee.lastName : null,
        employee_code: t.employee?.employeeCode || null,
      };
    });

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) {
    next(err);
  }
};

// GET /api/transactions/:id
exports.getById = async (req, res, next) => {
  try {
    const t = await prisma.transaction.findUnique({
      where: { id: req.params.id },
      include: {
        material: { select: { name: true, sku: true } },
        performer: { select: { firstName: true, lastName: true } },
        department: {
          select: {
            name: true,
            code: true,
            company: { select: { id: true, name: true, code: true } },
          },
        },
        employee: {
          select: {
            firstName: true,
            lastName: true,
            employeeCode: true,
            department: { select: { company: { select: { id: true, name: true, code: true } } } },
          },
        },
        fromWarehouse: { select: { name: true } },
        toWarehouse: { select: { name: true } },
      },
    });
    if (!t) return res.status(404).json({ error: 'Transaction not found.' });

    const company = t.department?.company || t.employee?.department?.company || null;

    res.json({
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
      from_warehouse_name: t.fromWarehouse ? t.fromWarehouse.name : null,
      to_warehouse_name: t.toWarehouse ? t.toWarehouse.name : null,
      department_id: t.departmentId,
      employee_id: t.employeeId,
      company_id: company?.id || null,
      company_name: company?.name || null,
      company_code: company?.code || null,
      notes: t.notes,
      performed_by: t.performedBy,
      created_at: t.createdAt,
      material_name: t.material ? t.material.name : null,
      material_sku: t.material ? t.material.sku : null,
      performed_by_name: t.performer ? t.performer.firstName + ' ' + t.performer.lastName : null,
      department_name: t.department ? t.department.name : null,
      department_code: t.department ? t.department.code : null,
      employee_name: t.employee ? t.employee.firstName + ' ' + t.employee.lastName : null,
      employee_code: t.employee?.employeeCode || null,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/transactions
exports.create = async (req, res, next) => {
  try {
    const {
      material_id,
      type,
      quantity,
      unit_price,
      reference_number,
      notes,
      from_warehouse_id,
      to_warehouse_id,
      department_id,
      employee_id,
      company_id,
    } = req.body;

    const parsedDepartmentId = department_id ? parseInt(department_id) : null;
    const parsedEmployeeId = employee_id ? parseInt(employee_id) : null;
    const parsedCompanyId = company_id ? parseInt(company_id) : null;

    if (parsedEmployeeId && !parsedDepartmentId) {
      return res
        .status(400)
        .json({ error: 'department_id is required when employee_id is provided.' });
    }

    if (parsedEmployeeId) {
      const employee = await prisma.employee.findUnique({ where: { id: parsedEmployeeId } });
      if (!employee) {
        return res.status(400).json({ error: 'Employee not found.' });
      }
      if (parsedDepartmentId && employee.departmentId !== parsedDepartmentId) {
        return res
          .status(400)
          .json({ error: 'Employee does not belong to the selected department.' });
      }
      if (!employee.isActive) {
        return res.status(400).json({ error: 'Selected employee is inactive.' });
      }
    }

    // Validation: Check for potential double-entry with Purchase Transactions vs POs
    // Block purchase transactions if ANY open/pending PO exists for the same material
    if (type === 'purchase') {
      const mat = await prisma.material.findUnique({ where: { id: parseInt(material_id) } });
      if (mat) {
        // Find ANY pending/planned PO for this material (regardless of approval status)
        const openPO = await prisma.purchaseOrderItem.findFirst({
          where: {
            material: {
              sku: mat.sku,
            },
            purchaseOrder: {
              status: {
                in: ['pending', 'approved', 'partial'], // ALL open statuses
              },
            },
          },
          include: {
            purchaseOrder: {
              select: {
                id: true,
                orderNumber: true,
                status: true,
              },
            },
            material: {
              select: {
                id: true,
                sku: true,
                name: true,
              },
            },
          },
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
          throw {
            status: 400,
            message: 'Both from_warehouse_id and to_warehouse_id are required for transfers.',
          };
        }
        if (from_warehouse_id === to_warehouse_id) {
          throw { status: 400, message: 'Source and destination warehouses cannot be the same.' };
        }

        // Lock and find source material
        const sourceMaterials = await tx.$queryRaw`
          SELECT s.*, m.name, m.sku, m.barcode, m.category_id, m.supplier_id, m.unit, m.unit_price, m.image_url, m.is_active
          FROM stock s
          JOIN materials m ON s.material_id = m.id
          WHERE s.material_id = ${parseInt(material_id)} AND s.warehouse_id = ${parseInt(from_warehouse_id)} FOR UPDATE
        `;
        if (sourceMaterials.length === 0) {
          throw { status: 404, message: 'Material not found in source warehouse.' };
        }

        const sourceMaterial = sourceMaterials[0];
        const previousQuantity = parseFloat(sourceMaterial.quantity);
        const transferQty = parseFloat(quantity);

        if (previousQuantity < transferQty) {
          throw {
            status: 400,
            message: `Insufficient stock for transfer. Available: ${previousQuantity}`,
          };
        }

        const newSourceQuantity = previousQuantity - transferQty;
        const price = unit_price || parseFloat(sourceMaterial.unit_price);
        const totalPrice = transferQty * price;
        const refNum =
          reference_number ||
          'TXN-' +
            new Date().toISOString().slice(0, 10).replace(/-/g, '') +
            '-' +
            Date.now().toString(36).toUpperCase();

        // Update source stock quantity
        await tx.stock.update({
          where: { id: sourceMaterial.id },
          data: { quantity: newSourceQuantity },
        });

        // Lock and find destination material using raw query to ensure proper locking
        const destMaterials = await tx.$queryRaw`
          SELECT s.*, m.name, m.sku, m.barcode, m.category_id, m.supplier_id, m.unit, m.unit_price, m.image_url, m.is_active
          FROM stock s
          JOIN materials m ON s.material_id = m.id
          WHERE m.sku = ${sourceMaterial.sku} AND s.warehouse_id = ${parseInt(to_warehouse_id)}
          FOR UPDATE
        `;

        let newDestinationQuantity;
        let destinationMaterial;

        if (destMaterials && destMaterials.length > 0) {
          // Update existing destination stock
          destinationMaterial = destMaterials[0];
          const prevDestQuantity = parseFloat(destinationMaterial.quantity);
          newDestinationQuantity = prevDestQuantity + transferQty;

          await tx.stock.update({
            where: { id: destinationMaterial.id },
            data: { quantity: newDestinationQuantity },
          });
        } else {
          // Create new destination stock record
          newDestinationQuantity = transferQty;
          destinationMaterial = await tx.stock.create({
            data: {
              materialId: parseInt(material_id),
              warehouseId: parseInt(to_warehouse_id),
              quantity: newDestinationQuantity,
              minimumStock: parseFloat(sourceMaterial.minimum_stock || 0),
              maximumStock: sourceMaterial.maximum_stock
                ? parseFloat(sourceMaterial.maximum_stock)
                : null,
              reorderPoint: sourceMaterial.reorder_point
                ? parseFloat(sourceMaterial.reorder_point)
                : null,
              warehouseLocation: sourceMaterial.warehouse_location,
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
            departmentId: parsedDepartmentId || undefined,
            employeeId: parsedEmployeeId || undefined,
            companyId: parsedCompanyId || undefined,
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
          currentStock: {
            minimumStock: parseFloat(sourceMaterial.minimum_stock || 0),
            reorderPoint: sourceMaterial.reorder_point
              ? parseFloat(sourceMaterial.reorder_point)
              : null,
            warehouseId: parseInt(from_warehouse_id),
            warehouseLocation: sourceMaterial.warehouse_location || null,
          },
        };
      } else {
        // Original logic for non-transfer transactions
        // For issue transactions, we'll validate in the switch statement after fetching material

        // For return transactions, validate that quantity doesn't exceed available to return
        if (type === 'return' && department_id) {
          const txns = await tx.transaction.findMany({
            where: {
              materialId: parseInt(material_id),
              departmentId: parseInt(department_id),
              type: { in: ['issue', 'return'] },
            },
          });

          const issued = txns
            .filter((t) => t.type === 'issue')
            .reduce((sum, t) => sum + parseFloat(t.quantity), 0);
          const returned = txns
            .filter((t) => t.type === 'return')
            .reduce((sum, t) => sum + parseFloat(t.quantity), 0);
          const availableToReturn = issued - returned;

          const returnQty = parseFloat(quantity);
          if (returnQty > availableToReturn) {
            throw {
              status: 400,
              message: `Cannot return ${returnQty} pcs. Only ${availableToReturn} pcs available to return.`,
            };
          }
        }

        // Fetch material catalog entry and determine which warehouse's stock to update
        const material = await tx.material.findUnique({
          where: { id: parseInt(material_id) },
        });
        if (!material) throw { status: 404, message: 'Material not found.' };

        // Determine target warehouse based on transaction type and provided parameters
        // For issue: prefer from_warehouse_id, then use material's receiving warehouse, then skip if neither available
        // For purchase/return: prefer to_warehouse_id, then use material's receiving warehouse, then skip if neither available
        let targetWarehouseId = type === 'issue' ? from_warehouse_id : to_warehouse_id;
        if (!targetWarehouseId) {
          targetWarehouseId = material.receivingWarehouseId;
        }

        let stock = null;
        let previousQuantity = 0;

        // Only find/create stock if we have a warehouse
        if (targetWarehouseId) {
          stock = await tx.stock.findUnique({
            where: {
              unique_material_warehouse: {
                materialId: parseInt(material_id),
                warehouseId: parseInt(targetWarehouseId),
              },
            },
          });

          if (!stock) {
            // Stock doesn't exist yet, create it
            stock = await tx.stock.create({
              data: {
                materialId: parseInt(material_id),
                warehouseId: parseInt(targetWarehouseId),
                quantity: 0,
              },
            });
          }
          previousQuantity = parseFloat(String(stock.quantity));
        }

        let newQuantity;

        console.log(
          `[CREATE TXN] Material ${material_id} (SKU: ${material.sku}): previousQty=${previousQuantity}, type=${type}, quantity=${quantity}, warehouseId=${targetWarehouseId}`,
        );

        switch (type) {
          case 'purchase':
            newQuantity = previousQuantity + parseFloat(quantity);
            break;
          case 'return':
            // For return type: add stock back to the selected warehouse (to_warehouse_id)
            // Note: for return type, stock (above) already points to to_warehouse_id
            // No separate warehouse lookup needed — use the stock we already fetched
            newQuantity = previousQuantity + parseFloat(quantity);
            break;
          case 'issue': {
            // For issue type: validate and deduct from this specific warehouse material
            const issueQty = parseFloat(quantity);
            if (issueQty > previousQuantity) {
              throw {
                status: 400,
                message: `Cannot issue ${issueQty} pcs. Only ${previousQuantity} pcs available in this warehouse.`,
              };
            }
            newQuantity = previousQuantity - issueQty;
            break;
          }
          default:
            throw { status: 400, message: 'Invalid transaction type.' };
        }

        const price = unit_price || parseFloat(material.unit_price);
        const totalPrice = parseFloat(quantity) * parseFloat(price);
        const refNum =
          reference_number ||
          'TXN-' +
            new Date().toISOString().slice(0, 10).replace(/-/g, '') +
            '-' +
            Date.now().toString(36).toUpperCase();

        const txnPreviousQty = previousQuantity;

        const txn = await tx.transaction.create({
          data: {
            materialId: parseInt(material_id),
            type,
            quantity: parseFloat(quantity),
            previousQuantity: txnPreviousQty,
            newQuantity,
            unitPrice: parseFloat(price),
            totalPrice,
            referenceNumber: refNum,
            fromWarehouseId: from_warehouse_id ? parseInt(from_warehouse_id) : undefined,
            toWarehouseId: to_warehouse_id ? parseInt(to_warehouse_id) : undefined,
            departmentId: parsedDepartmentId || undefined,
            employeeId: parsedEmployeeId || undefined,
            companyId: parsedCompanyId || undefined,
            notes,
            performedBy: req.user.id,
          },
        });

        console.log(
          `[CREATE TXN] Transaction created: ID=${txn.id}, type=${type}, quantity=${quantity}, previousQty=${previousQuantity}, newQty=${newQuantity}`,
        );

        // Update the stock quantity in the target warehouse (if stock exists)
        if (stock) {
          console.log(
            `[CREATE TXN] Updating stock ID ${stock.id}: ${previousQuantity} → ${newQuantity}`,
          );
          await tx.stock.update({
            where: { id: stock.id },
            data: { quantity: newQuantity },
          });
        } else {
          console.log(
            `[CREATE TXN] No warehouse specified or available - transaction recorded but stock not updated`,
          );
        }

        return {
          txn,
          material,
          newQuantity,
          previousQuantity,
          currentStock: stock
            ? {
                minimumStock: parseFloat(String(stock.minimumStock || 0)),
                reorderPoint: stock.reorderPoint ? parseFloat(String(stock.reorderPoint)) : null,
                warehouseId: targetWarehouseId ? parseInt(String(targetWarehouseId)) : null,
                warehouseLocation: stock.warehouseLocation || null,
              }
            : null,
        };
      }
    });

    await auditLog(
      req.user.id,
      'CREATE',
      'transaction',
      result.txn.id,
      { quantity: result.previousQuantity },
      {
        quantity: result.newQuantity,
        type,
        referenceNumber: result.txn.referenceNumber,
        ...(type === 'transfer' ? { destination_quantity: result.transferQuantity } : {}),
      },
      req,
    );

    const stockThresholds = result.currentStock || null;
    const minimumStock = stockThresholds ? Number(stockThresholds.minimumStock || 0) : null;
    const reorderPoint = stockThresholds ? Number(stockThresholds.reorderPoint || 0) : null;
    const warehouseId = stockThresholds ? Number(stockThresholds.warehouseId || 0) : 0;
    const warehouseLocation = stockThresholds?.warehouseLocation || null;

    let warehouseName = null;
    if (warehouseId > 0) {
      try {
        const wh = await prisma.warehouse.findUnique({
          where: { id: warehouseId },
          select: { name: true },
        });
        warehouseName = wh?.name || null;
      } catch {
        warehouseName = null;
      }
    }

    const cleanWarehouseName = warehouseName && String(warehouseName).trim();
    const cleanWarehouseLocation = warehouseLocation && String(warehouseLocation).trim();
    const locationContext = cleanWarehouseName
      ? cleanWarehouseLocation
        ? ` at ${cleanWarehouseName} (${cleanWarehouseLocation})`
        : ` at ${cleanWarehouseName}`
      : cleanWarehouseLocation
        ? ` at ${cleanWarehouseLocation}`
        : '';
    const isLowStock = minimumStock !== null && result.newQuantity <= minimumStock;
    const isReorderStock =
      reorderPoint !== null &&
      reorderPoint > 0 &&
      result.newQuantity <= reorderPoint &&
      (minimumStock === null || result.newQuantity > minimumStock);

    if (isLowStock) {
      const mat = result.sourceMaterial || result.material;
      sendLowStockAlert([{ ...mat, quantity: result.newQuantity }]).catch(console.error);
      notifyAdminsAndManagers({
        title: 'Low Stock Alert',
        message: `${mat.name}${locationContext}: ${result.newQuantity} ${mat.unit} left (min ${minimumStock}).`,
        type: 'warning',
        link: '/materials',
      }).catch(() => {});
    } else if (isReorderStock) {
      const mat = result.sourceMaterial || result.material;
      notifyAdminsAndManagers({
        title: 'Reorder Alert',
        message: `${mat.name}${locationContext}: ${result.newQuantity} ${mat.unit} left (reorder ${reorderPoint}).`,
        type: 'info',
        link: '/purchase-orders',
      }).catch(() => {});
    }

    res.status(201).json({
      message: 'Transaction created.',
      transaction: {
        id: result.txn.id,
        material_id: result.txn.materialId,
        type: result.txn.type,
        quantity: result.txn.quantity,
        previous_quantity: result.txn.previousQuantity,
        new_quantity: result.txn.newQuantity,
        unit_price: result.txn.unitPrice,
        total_price: result.txn.totalPrice,
        reference_number: result.txn.referenceNumber,
        from_warehouse_id: result.txn.fromWarehouseId,
        to_warehouse_id: result.txn.toWarehouseId,
        department_id: result.txn.departmentId,
        employee_id: result.txn.employeeId,
        notes: result.txn.notes,
        performed_by: result.txn.performedBy,
        created_at: result.txn.createdAt,
      },
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
};

// DELETE/api/transactions/:id (Soft delete - Admin only)
exports.delete = async (req, res, next) => {
  try {
    const txn = await prisma.transaction.findUnique({ where: { id: req.params.id } });
    if (!txn) return res.status(404).json({ error: 'Transaction not found.' });

    await prisma.transaction.delete({ where: { id: req.params.id } });

    await auditLog(req.user.id, 'DELETE', 'transaction', req.params.id, txn, null, req);
    res.json({ message: 'Transaction deleted.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/transactions/materials-held-by-department/:departmentId
exports.getMaterialsHeldByDepartment = async (req, res, next) => {
  try {
    const { departmentId } = req.params;
    const deptId = parseInt(departmentId);

    // Validate departmentId
    if (!departmentId || isNaN(deptId) || deptId <= 0) {
      return res
        .status(400)
        .json({ error: 'Valid department_id required (must be positive integer).' });
    }

    console.log(`[API] Fetching materials held by department ID: ${deptId}`);

    // Fetch all issue and return transactions for this department
    const transactions = await prisma.transaction.findMany({
      where: {
        departmentId: deptId,
        type: { in: ['issue', 'return'] },
      },
      include: {
        material: {
          select: { id: true, name: true, sku: true, unit: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    console.log(`[API] Found ${transactions.length} transactions for dept ${deptId}`);

    // Aggregate by material: quantity_held = issued - returned
    const materialMap = new Map();

    for (const txn of transactions) {
      if (!txn.material) continue;

      const key = txn.material.id;
      if (!materialMap.has(key)) {
        materialMap.set(key, {
          id: txn.material.id,
          name: txn.material.name,
          sku: txn.material.sku,
          unit: txn.material.unit,
          issued_quantity: 0,
          returned_quantity: 0,
        });
      }

      const item = materialMap.get(key);
      const qty = parseFloat(txn.quantity);

      if (txn.type === 'issue') {
        item.issued_quantity += qty;
      } else if (txn.type === 'return') {
        item.returned_quantity += qty;
      }
    }

    // Convert to array and calculate quantity_held = issued - returned
    const result = Array.from(materialMap.values())
      .map((item) => ({
        id: item.id,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        quantity_held: item.issued_quantity - item.returned_quantity,
        issued_quantity: item.issued_quantity,
        returned_quantity: item.returned_quantity,
      }))
      .filter((item) => item.quantity_held > 0) // Only show materials they actually hold
      .sort((a, b) => b.quantity_held - a.quantity_held); // Sort by quantity descending

    console.log(`[API] Department ${deptId} holds ${result.length} material types`);
    res.json(result);
  } catch (err) {
    console.error(`[ERROR] getMaterialsHeldByDepartment:`, err.message);
    next(err);
  }
};

// GET /api/transactions/materials-issued-to-department/:departmentId
exports.getMaterialsIssuedToDepartment = async (req, res, next) => {
  try {
    const { departmentId } = req.params;
    const deptId = parseInt(departmentId);

    // Validate departmentId
    if (!departmentId || isNaN(deptId) || deptId <= 0) {
      return res
        .status(400)
        .json({ error: 'Valid department_id required (must be positive integer).' });
    }

    console.log(`[API] Fetching materials issued to department ID: ${deptId}`);

    // Fetch all issue and return transactions for this department
    const transactions = await prisma.transaction.findMany({
      where: {
        departmentId: deptId,
        type: { in: ['issue', 'return'] },
      },
      include: {
        material: {
          select: { id: true, name: true, sku: true, unit: true },
        },
        fromWarehouse: {
          select: { id: true, name: true, code: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    console.log(`[API] Found ${transactions.length} transactions for dept ${deptId}`);

    // Aggregate by material — track issued warehouse too
    const materialMap = new Map();

    for (const txn of transactions) {
      if (!txn.material) continue;

      const matKey = txn.material.id;
      if (!materialMap.has(matKey)) {
        materialMap.set(matKey, {
          id: txn.material.id,
          name: txn.material.name,
          sku: txn.material.sku,
          unit: txn.material.unit,
          issued_quantity: 0,
          returned_quantity: 0,
          from_warehouse_id: null,
          from_warehouse_name: null,
          from_warehouse_code: null,
        });
      }

      const mat = materialMap.get(matKey);
      const qty = parseFloat(txn.quantity) || 0;

      if (txn.type === 'issue') {
        mat.issued_quantity += qty;
        // Track which warehouse this was issued from (last issue warehouse wins)
        if (txn.fromWarehouse) {
          mat.from_warehouse_id = txn.fromWarehouse.id;
          mat.from_warehouse_name = txn.fromWarehouse.name;
          mat.from_warehouse_code = txn.fromWarehouse.code;
        }
      } else if (txn.type === 'return') {
        mat.returned_quantity += qty;
      }
    }

    // Convert to array and calculate available
    const materials = Array.from(materialMap.values()).map((m) => ({
      ...m,
      available_to_return: m.issued_quantity - m.returned_quantity,
    }));

    console.log(`[API] Returning ${materials.length} materials with aggregated quantities`);
    res.json(materials);
  } catch (err) {
    console.error('[API Error] getMaterialsIssuedToDepartment:', err.message || err);
    next(err);
  }
};
