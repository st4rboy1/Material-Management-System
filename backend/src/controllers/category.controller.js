const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');

// GET /api/categories
exports.getAll = async (req, res, next) => {
  try {
    const { search, show_archived } = req.query;
    let where = {};
    if (show_archived === 'true') {
      where.isActive = false;
    } else {
      where.isActive = true;
    }
    if (search) where.name = { contains: search, mode: 'insensitive' };

    const categories = await prisma.category.findMany({
      where,
      include: {
        parent: { select: { name: true } },
        _count: { select: { materials: { where: { isActive: true } } } },
      },
      orderBy: { name: 'asc' },
    });

    const rows = categories.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      color: c.color,
      logo_url: c.logoUrl || null,
      parent_id: c.parentId,
      is_active: c.isActive,
      created_at: c.createdAt,
      updated_at: c.updatedAt,
      parent_name: c.parent?.name || null,
      material_count: c._count.materials,
    }));

    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/categories/:id
exports.getById = async (req, res, next) => {
  try {
    const c = await prisma.category.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { parent: { select: { name: true } } },
    });
    if (!c) return res.status(404).json({ error: 'Category not found.' });

    res.json({
      id: c.id,
      name: c.name,
      description: c.description,
      color: c.color,
      logo_url: c.logoUrl || null,
      parent_id: c.parentId,
      is_active: c.isActive,
      created_at: c.createdAt,
      updated_at: c.updatedAt,
      parent_name: c.parent?.name || null,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/categories/:id/materials
exports.getMaterials = async (req, res, next) => {
  try {
    const catId = parseInt(req.params.id);
    const cat = await prisma.category.findUnique({
      where: { id: catId },
      include: { parent: { select: { name: true } } },
    });
    if (!cat) return res.status(404).json({ error: 'Category not found.' });

    const materials = await prisma.material.findMany({
      where: { categoryId: catId, isActive: true },
      include: {
        supplier: { select: { name: true } },
        stock: {
          include: { warehouse: { select: { name: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });

    const rows = materials.flatMap((m) =>
      m.stock.map((s) => ({
        id: m.id,
        name: m.name,
        sku: m.sku,
        barcode: m.barcode,
        quantity: parseFloat(s.quantity),
        minimum_stock: parseFloat(s.minimumStock),
        unit: m.unit,
        unit_price: parseFloat(m.unitPrice),
        is_low_stock: parseFloat(s.quantity) <= parseFloat(s.minimumStock),
        supplier_name: m.supplier?.name || null,
        warehouse_name: s.warehouse?.name || null,
      })),
    );

    res.json({
      id: cat.id,
      name: cat.name,
      description: cat.description,
      color: cat.color,
      logo_url: cat.logoUrl || null,
      parent_id: cat.parentId,
      is_active: cat.isActive,
      created_at: cat.createdAt,
      updated_at: cat.updatedAt,
      parent_name: cat.parent?.name || null,
      materials: rows,
      total_items: rows.length,
      low_stock_count: rows.filter((r) => r.is_low_stock).length,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/categories
exports.create = async (req, res, next) => {
  try {
    const { name, description, color, logo_url, parent_id } = req.body;
    const category = await prisma.category.create({
      data: {
        name,
        description,
        color: color || null,
        logoUrl: logo_url || null,
        parentId: parent_id || undefined,
      },
    });
    await auditLog(req.user.id, 'CREATE', 'category', category.id, null, category, req);
    res.status(201).json({ message: 'Category created.', category });
  } catch (err) {
    next(err);
  }
};

// PUT /api/categories/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, color, logo_url, parent_id, is_active } = req.body;

    const existing = await prisma.category.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Category not found.' });

    const data = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;
    if (color !== undefined) data.color = color;
    if (logo_url !== undefined) data.logoUrl = logo_url;
    if (parent_id !== undefined) data.parentId = parent_id;
    if (is_active !== undefined) data.isActive = is_active;

    const updated = await prisma.category.update({ where: { id: parseInt(id) }, data });
    await auditLog(req.user.id, 'UPDATE', 'category', id, existing, updated, req);
    res.json({ message: 'Category updated.', category: updated });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/categories/:id
exports.archive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const matCount = await prisma.material.count({
      where: { categoryId: parseInt(id), isActive: true },
    });
    if (matCount > 0) {
      return res.status(400).json({ error: 'Cannot archive category with active materials.' });
    }

    const result = await prisma.category.updateMany({
      where: { id: parseInt(id) },
      data: { isActive: false },
    });
    if (result.count === 0) return res.status(404).json({ error: 'Category not found.' });

    await auditLog(req.user.id, 'ARCHIVE', 'category', id, null, null, req);
    res.json({ message: 'Category archived.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/categories/:id/restore
exports.restore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const category = await prisma.category.findUnique({ where: { id: parseInt(id) } });
    if (!category) return res.status(404).json({ error: 'Category not found.' });

    const updated = await prisma.category.update({
      where: { id: parseInt(id) },
      data: { isActive: true },
    });

    await auditLog(req.user.id, 'RESTORE', 'category', id, category, updated, req);
    res.json({ message: 'Category restored.' });
  } catch (err) {
    next(err);
  }
};
