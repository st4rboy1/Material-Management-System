const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');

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
        _count: { select: { materials: { where: { isActive: true } } } },
      },
      orderBy: { name: 'asc' },
    });

    // Get total stock per warehouse
    const warehouseIds = warehouses.map((w) => w.id);
    const stockAgg = await prisma.material.groupBy({
      by: ['warehouseId'],
      where: { warehouseId: { in: warehouseIds }, isActive: true },
      _sum: { quantity: true },
    });
    const stockMap = {};
    for (const s of stockAgg) stockMap[s.warehouseId] = s._sum.quantity || 0;

    const rows = warehouses.map((w) => ({
      id: w.id,
      name: w.name,
      code: w.code,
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
      material_count: w._count.materials,
      total_stock: stockMap[w.id] || 0,
    }));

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
      include: { manager: { select: { firstName: true, lastName: true } } },
    });
    if (!w) return res.status(404).json({ error: 'Warehouse not found.' });

    res.json({
      id: w.id,
      name: w.name,
      code: w.code,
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
      include: { manager: { select: { firstName: true, lastName: true } } },
    });
    if (!wh) return res.status(404).json({ error: 'Warehouse not found.' });

    const materials = await prisma.material.findMany({
      where: { warehouseId: whId, isActive: true },
      include: {
        category: { select: { name: true } },
        supplier: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });

    const rows = materials.map((m) => ({
      id: m.id,
      name: m.name,
      sku: m.sku,
      barcode: m.barcode,
      quantity: parseFloat(m.quantity),
      minimum_stock: parseFloat(m.minimumStock),
      unit: m.unit,
      unit_price: parseFloat(m.unitPrice),
      warehouse_location: m.warehouseLocation,
      is_low_stock: parseFloat(m.quantity) <= parseFloat(m.minimumStock),
      category_name: m.category?.name || null,
      supplier_name: m.supplier?.name || null,
    }));

    res.json({
      id: wh.id,
      name: wh.name,
      code: wh.code,
      address: wh.address,
      city: wh.city,
      state: wh.state,
      country: wh.country,
      manager_id: wh.managerId,
      capacity: wh.capacity,
      is_active: wh.isActive,
      created_at: wh.createdAt,
      updated_at: wh.updatedAt,
      manager_name: wh.manager ? wh.manager.firstName + ' ' + wh.manager.lastName : null,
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
    const { name, code, address, city, state, country, capacity, manager_id } = req.body;
    const warehouse = await prisma.warehouse.create({
      data: {
        name,
        code,
        address,
        city,
        state,
        country: country || 'USA',
        capacity,
        managerId: manager_id || undefined,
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
    const existing = await prisma.warehouse.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Warehouse not found.' });

    const fieldMap = {
      name: 'name',
      code: 'code',
      address: 'address',
      city: 'city',
      state: 'state',
      country: 'country',
      capacity: 'capacity',
      manager_id: 'managerId',
      is_active: 'isActive',
    };
    const data = {};
    for (const [k, v] of Object.entries(fieldMap)) {
      if (req.body[k] !== undefined) data[v] = req.body[k];
    }
    if (Object.keys(data).length === 0)
      return res.status(400).json({ error: 'No fields to update.' });

    const updated = await prisma.warehouse.update({ where: { id: parseInt(id) }, data });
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
    const matCount = await prisma.material.count({
      where: { warehouseId: parseInt(id), isActive: true },
    });
    if (matCount > 0)
      return res.status(400).json({ error: 'Cannot archive warehouse with active materials.' });

    const result = await prisma.warehouse.updateMany({
      where: { id: parseInt(id) },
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
