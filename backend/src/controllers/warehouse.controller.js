const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');

const getDescendantWarehouseIds = async (rootWarehouseId, activeOnly = true) => {
  const descendants = [];
  let frontier = [rootWarehouseId];

  while (frontier.length > 0) {
    const where = {
      parentWarehouseId: { in: frontier },
    };
    if (activeOnly) where.isActive = true;

    const children = await prisma.warehouse.findMany({
      where,
      select: { id: true },
    });

    if (children.length === 0) break;

    frontier = children.map((child) => child.id);
    descendants.push(...frontier);
  }

  return descendants;
};

const toWarehouseResponse = (w, stockMap = {}, materialCount = 0, subwarehouseCount = 0) => ({
  id: w.id,
  name: w.name,
  code: w.code,
  warehouse_type: w.warehouseType,
  parent_warehouse_id: w.parentWarehouseId,
  parent_warehouse_name: w.parentWarehouse?.name || null,
  parent_warehouse_code: w.parentWarehouse?.code || null,
  address: w.address,
  city: w.city,
  state: w.state,
  country: w.country,
  capacity: w.capacity,
  manager_id: w.managerId,
  is_active: w.isActive,
  created_at: w.createdAt,
  updated_at: w.updatedAt,
  manager_name: w.manager ? w.manager.firstName + ' ' + w.manager.lastName : null,
  material_count: materialCount,
  subwarehouse_count: subwarehouseCount,
  total_stock: stockMap[w.id] || 0,
});

// GET /api/warehouses
exports.getAll = async (req, res, next) => {
  try {
    const { search, show_archived } = req.query;
    let where = {};
    if (show_archived === 'true') {
      where.isActive = false;
    } else {
      where.isActive = true;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    const warehouses = await prisma.warehouse.findMany({
      where,
      include: {
        manager: { select: { firstName: true, lastName: true } },
        parentWarehouse: { select: { id: true, name: true, code: true } },
      },
      orderBy: { name: 'asc' },
    });

    // Get material counts and stock totals per warehouse using Stock table
    const warehouseIds = warehouses.map((w) => w.id);

    const materialCounts =
      warehouseIds.length > 0
        ? await prisma.stock.groupBy({
            by: ['warehouseId'],
            where: {
              warehouseId: { in: warehouseIds },
              material: { isActive: true },
            },
            _count: { id: true },
            _sum: { quantity: true },
          })
        : [];

    const stockMap = {};
    const materialCountMap = {};
    for (const s of materialCounts) {
      stockMap[s.warehouseId] = s._sum.quantity || 0;
      materialCountMap[s.warehouseId] = s._count.id || 0;
    }

    const parentCounts = await prisma.warehouse.groupBy({
      by: ['parentWarehouseId'],
      where: { isActive: true, parentWarehouseId: { not: null } },
      _count: { _all: true },
    });

    const parentCountMap = {};
    for (const c of parentCounts) {
      parentCountMap[c.parentWarehouseId] = c._count._all;
    }

    const rows = warehouses.map((w) =>
      toWarehouseResponse(w, stockMap, materialCountMap[w.id] || 0, parentCountMap[w.id] || 0),
    );

    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/warehouses/:id
exports.getById = async (req, res, next) => {
  try {
    const w = await prisma.warehouse.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        manager: { select: { firstName: true, lastName: true } },
        parentWarehouse: { select: { id: true, name: true, code: true } },
        subWarehouses: {
          where: { isActive: true },
          select: { id: true, name: true, code: true, warehouseType: true },
          orderBy: { name: 'asc' },
        },
      },
    });
    if (!w) return res.status(404).json({ error: 'Warehouse not found.' });

    res.json({
      ...toWarehouseResponse(w, {}, 0, 0),
      sub_warehouses: (w.subWarehouses || []).map((sw) => ({
        id: sw.id,
        name: sw.name,
        code: sw.code,
        warehouse_type: sw.warehouseType,
      })),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/warehouses/:id/materials
exports.getMaterials = async (req, res, next) => {
  try {
    const whId = parseInt(req.params.id);
    const wh = await prisma.warehouse.findUnique({
      where: { id: whId },
      include: {
        manager: { select: { firstName: true, lastName: true } },
        parentWarehouse: { select: { id: true, name: true, code: true } },
        subWarehouses: {
          where: { isActive: true },
          select: { id: true, name: true, code: true },
          orderBy: { name: 'asc' },
        },
      },
    });
    if (!wh) return res.status(404).json({ error: 'Warehouse not found.' });

    const descendantIds = await getDescendantWarehouseIds(wh.id, true);
    const targetWarehouseIds = [wh.id, ...descendantIds];

    const stocks = await prisma.stock.findMany({
      where: {
        warehouseId: { in: targetWarehouseIds },
        material: { isActive: true },
      },
      include: {
        material: {
          select: {
            id: true,
            name: true,
            sku: true,
            barcode: true,
            unit: true,
            unitPrice: true,
            category: { select: { id: true, name: true } },
            supplier: { select: { name: true } },
          },
        },
        warehouse: { select: { id: true, name: true, code: true } },
      },
      orderBy: { material: { name: 'asc' } },
    });

    const rows = stocks.map((s) => ({
      id: s.id,
      material_id: s.material.id,
      name: s.material.name,
      sku: s.material.sku,
      barcode: s.material.barcode,
      quantity: parseFloat(s.quantity),
      minimum_stock: parseFloat(s.minimumStock),
      unit: s.material.unit,
      unit_price: parseFloat(s.material.unitPrice),
      warehouse_location: s.warehouseLocation,
      is_low_stock: parseFloat(s.quantity) <= parseFloat(s.minimumStock),
      category_id: s.material.category?.id || null,
      category_name: s.material.category?.name || null,
      supplier_name: s.material.supplier?.name || null,
      sub_warehouse_id: s.warehouse.id,
      sub_warehouse_name: s.warehouse.name,
      sub_warehouse_code: s.warehouse.code,
    }));

    res.json({
      ...toWarehouseResponse(wh, {}, 0, 0),
      sub_warehouses: (wh.subWarehouses || []).map((sw) => ({
        id: sw.id,
        name: sw.name,
        code: sw.code,
      })),
      materials: rows,
      total_items: rows.length,
      low_stock_count: rows.filter((r) => r.is_low_stock).length,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/warehouses
exports.create = async (req, res, next) => {
  try {
    const { name, code, parent_warehouse_id, address, city, state, country, capacity } = req.body;

    const parentWarehouseId =
      parent_warehouse_id !== undefined &&
      parent_warehouse_id !== null &&
      parent_warehouse_id !== ''
        ? parseInt(parent_warehouse_id)
        : null;
    const warehouseType = parentWarehouseId ? 'subwarehouse' : 'building';

    let parent = null;
    if (parentWarehouseId) {
      parent = await prisma.warehouse.findUnique({ where: { id: parentWarehouseId } });
      if (!parent) {
        return res.status(400).json({ error: 'Parent warehouse not found.' });
      }
      if (parent.warehouseType !== 'building') {
        return res.status(400).json({ error: 'Parent must be a building (not a sub-room).' });
      }
    }

    const warehouse = await prisma.warehouse.create({
      data: {
        name,
        code,
        warehouseType,
        parentWarehouseId,
        address: parentWarehouseId ? parent?.address || null : address || null, // Use parent's address if available
        city: parentWarehouseId ? parent?.city || null : city || null, // Use parent's city if available
        state: parentWarehouseId ? parent?.state || null : state || null, // Use parent's state if available
        country: parentWarehouseId ? parent?.country || 'Philippines' : country || 'Philippines', // Use parent's country if available
        capacity,
      },
    });
    await auditLog(req.user.id, 'CREATE', 'warehouse', warehouse.id, null, warehouse, req);
    res.status(201).json({ message: 'Warehouse created.', warehouse });
  } catch (err) {
    next(err);
  }
};

// PUT /api/warehouses/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const warehouseId = parseInt(id);
    const existing = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!existing) return res.status(404).json({ error: 'Warehouse not found.' });

    const fieldMap = {
      name: 'name',
      code: 'code',
      warehouse_type: 'warehouseType',
      parent_warehouse_id: 'parentWarehouseId',
      address: 'address',
      city: 'city',
      state: 'state',
      country: 'country',
      capacity: 'capacity',
      is_active: 'isActive',
    };
    const data = {};
    for (const [k, v] of Object.entries(fieldMap)) {
      if (req.body[k] !== undefined) data[v] = req.body[k];
    }

    if (data.parentWarehouseId !== undefined) {
      if (data.parentWarehouseId === null || data.parentWarehouseId === '') {
        data.parentWarehouseId = null;
      } else {
        data.parentWarehouseId = parseInt(data.parentWarehouseId);
      }
    }

    if (data.parentWarehouseId === warehouseId) {
      return res.status(400).json({ error: 'Warehouse cannot be parent of itself.' });
    }

    if (Object.keys(data).length === 0)
      return res.status(400).json({ error: 'No fields to update.' });
    const nextParentWarehouseId =
      data.parentWarehouseId !== undefined ? data.parentWarehouseId : existing.parentWarehouseId;

    let parent = null;
    if (nextParentWarehouseId) {
      parent = await prisma.warehouse.findUnique({ where: { id: nextParentWarehouseId } });
      if (!parent) return res.status(400).json({ error: 'Parent warehouse not found.' });
      if (parent.warehouseType !== 'building') {
        return res.status(400).json({ error: 'Parent must be a building (not a sub-room).' });
      }

      const descendantIds = await getDescendantWarehouseIds(warehouseId, false);
      if (descendantIds.includes(nextParentWarehouseId)) {
        return res.status(400).json({ error: 'Parent warehouse cannot be a descendant.' });
      }
    }

    data.warehouseType = nextParentWarehouseId ? 'subwarehouse' : 'building';

    if (nextParentWarehouseId) {
      data.parentWarehouseId = nextParentWarehouseId;
      // Child rooms always mirror their parent building location.
      data.address = parent?.address || null;
      data.city = parent?.city || null;
      data.state = parent?.state || null;
      data.country = parent?.country || 'Philippines';
    } else {
      data.parentWarehouseId = null;
    }

    const updated = await prisma.warehouse.update({ where: { id: warehouseId }, data });
    await auditLog(req.user.id, 'UPDATE', 'warehouse', id, existing, updated, req);
    res.json({ message: 'Warehouse updated.', warehouse: updated });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/warehouses/:id
exports.archive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id);

    // Check for active stock records in this warehouse
    const activeStockCount = await prisma.stock.count({
      where: { warehouseId: parsedId, isActive: true },
    });
    if (activeStockCount > 0) {
      return res.status(400).json({
        error: `This warehouse has ${activeStockCount} active material location${activeStockCount > 1 ? 's' : ''}. Please move or archive them before archiving the warehouse.`,
      });
    }

    const activeSubwarehouseCount = await prisma.warehouse.count({
      where: { parentWarehouseId: parsedId, isActive: true },
    });
    if (activeSubwarehouseCount > 0) {
      return res.status(400).json({
        error: `This warehouse has ${activeSubwarehouseCount} active sub-warehouse${activeSubwarehouseCount > 1 ? 's' : ''}. Please archive them first before archiving this warehouse.`,
      });
    }

    const result = await prisma.warehouse.updateMany({
      where: { id: parsedId },
      data: { isActive: false },
    });
    if (result.count === 0) return res.status(404).json({ error: 'Warehouse not found.' });

    await auditLog(req.user.id, 'ARCHIVE', 'warehouse', id, null, null, req);
    res.json({ message: 'Warehouse archived.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/warehouses/:id/restore
exports.restore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const warehouse = await prisma.warehouse.findUnique({ where: { id: parseInt(id) } });
    if (!warehouse) return res.status(404).json({ error: 'Warehouse not found.' });

    const updated = await prisma.warehouse.update({
      where: { id: parseInt(id) },
      data: { isActive: true },
    });

    await auditLog(req.user.id, 'RESTORE', 'warehouse', id, warehouse, updated, req);
    res.json({ message: 'Warehouse restored.' });
  } catch (err) {
    next(err);
  }
};
