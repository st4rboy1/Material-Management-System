const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const { sendLowStockAlert } = require('../utils/email');

const validateMaterialWarehouse = async (warehouseId) => {
  if (!warehouseId) {
    return { ok: false, error: 'Warehouse is required.' };
  }

  const warehouse = await prisma.warehouse.findUnique({
    where: { id: warehouseId },
    select: {
      id: true,
      name: true,
      code: true,
      isActive: true,
      warehouseType: true,
      parentWarehouseId: true,
    },
  });

  if (!warehouse) {
    return { ok: false, error: 'Warehouse not found.' };
  }

  if (!warehouse.isActive) {
    return { ok: false, error: 'Warehouse is inactive.' };
  }

  if (warehouse.warehouseType !== 'subwarehouse') {
    return {
      ok: false,
      error:
        'Materials must be assigned to a sub-warehouse (room). Select a room under the building.',
    };
  }

  return { ok: true, warehouse };
};

// GET /api/materials
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      category_id,
      supplier_id,
      warehouse_id,
      low_stock,
      show_archived,
      sort_by = 'createdAt',
      sort_order = 'desc',
    } = req.query;
    const skip = (page - 1) * limit;
    let where = {};

    // Filter by active/archived status
    if (show_archived === 'true') {
      where.isActive = false;
    } else {
      where.isActive = true;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (category_id) where.categoryId = parseInt(category_id);
    if (supplier_id) where.supplierId = parseInt(supplier_id);
    if (warehouse_id) where.warehouseId = parseInt(warehouse_id);

    const sortMap = {
      name: 'name',
      sku: 'sku',
      quantity: 'quantity',
      unit_price: 'unitPrice',
      created_at: 'createdAt',
      updated_at: 'updatedAt',
    };
    const orderField = sortMap[sort_by] || 'createdAt';
    const orderDir = sort_order === 'asc' ? 'asc' : 'desc';

    let materials, total;

    if (low_stock === 'true') {
      // Prisma can't compare two columns (quantity <= minimumStock), so fetch all matching
      // rows first, filter in JS, then paginate from the full filtered set
      const allMaterials = await prisma.material.findMany({
        where,
        include: { category: true, supplier: true, warehouse: true },
        orderBy: { [orderField]: orderDir },
      });

      const filtered = allMaterials.filter((m) => Number(m.quantity) <= Number(m.minimumStock));
      total = filtered.length;
      materials = filtered.slice(skip, skip + parseInt(limit));
    } else {
      [materials, total] = await Promise.all([
        prisma.material.findMany({
          where,
          include: { category: true, supplier: true, warehouse: true },
          orderBy: { [orderField]: orderDir },
          skip,
          take: parseInt(limit),
        }),
        prisma.material.count({ where }),
      ]);
    }

    const rows = materials.map((m) => ({
      id: m.id,
      name: m.name,
      description: m.description,
      sku: m.sku,
      barcode: m.barcode,
      category_id: m.categoryId,
      supplier_id: m.supplierId,
      warehouse_id: m.warehouseId,
      quantity: m.quantity,
      unit: m.unit,
      unit_price: m.unitPrice,
      minimum_stock: m.minimumStock,
      maximum_stock: m.maximumStock,
      reorder_point: m.reorderPoint,
      warehouse_location: m.warehouseLocation,
      image_url: m.imageUrl,
      is_active: m.isActive,
      created_at: m.createdAt,
      updated_at: m.updatedAt,
      category_name: m.category?.name,
      supplier_name: m.supplier?.name,
      warehouse_name: m.warehouse?.name,
      is_low_stock: Number(m.quantity) <= Number(m.minimumStock),
      purchase_unit: m.purchaseUnit ?? null,
      conversion_factor: m.conversionFactor ? Number(m.conversionFactor) : null,
    }));

    res.json(formatPaginationResponse(rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/:id
exports.getById = async (req, res, next) => {
  try {
    const m = await prisma.material.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { category: true, supplier: true, warehouse: true },
    });
    if (!m) return res.status(404).json({ error: 'Material not found.' });

    res.json({
      id: m.id,
      name: m.name,
      description: m.description,
      sku: m.sku,
      barcode: m.barcode,
      category_id: m.categoryId,
      supplier_id: m.supplierId,
      warehouse_id: m.warehouseId,
      quantity: m.quantity,
      unit: m.unit,
      unit_price: m.unitPrice,
      minimum_stock: m.minimumStock,
      maximum_stock: m.maximumStock,
      reorder_point: m.reorderPoint,
      warehouse_location: m.warehouseLocation,
      image_url: m.imageUrl,
      is_active: m.isActive,
      created_at: m.createdAt,
      updated_at: m.updatedAt,
      category_name: m.category?.name,
      supplier_name: m.supplier?.name,
      warehouse_name: m.warehouse?.name,
      is_low_stock: Number(m.quantity) <= Number(m.minimumStock),
      purchase_unit: m.purchaseUnit ?? null,
      conversion_factor: m.conversionFactor ? Number(m.conversionFactor) : null,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/materials
exports.create = async (req, res, next) => {
  try {
    const {
      name,
      description,
      sku,
      barcode,
      category_id,
      supplier_id,
      warehouse_id,
      quantity,
      unit,
      unit_price,
      minimum_stock,
      maximum_stock,
      reorder_point,
      warehouse_location,
      image_url,
      purchase_unit,
      conversion_factor,
    } = req.body;

    const parsedWarehouseId = warehouse_id ? parseInt(warehouse_id) : null;
    const warehouseValidation = await validateMaterialWarehouse(parsedWarehouseId);
    if (!warehouseValidation.ok) {
      return res.status(400).json({ error: warehouseValidation.error });
    }

    const material = await prisma.material.create({
      data: {
        name,
        description,
        sku,
        barcode,
        categoryId: category_id ? parseInt(category_id) : undefined,
        supplierId: supplier_id ? parseInt(supplier_id) : undefined,
        warehouseId: parsedWarehouseId,
        quantity: quantity !== undefined && quantity !== '' ? parseFloat(quantity) : 0,
        unit,
        unitPrice: unit_price !== undefined && unit_price !== '' ? parseFloat(unit_price) : 0,
        minimumStock:
          minimum_stock !== undefined && minimum_stock !== '' ? parseFloat(minimum_stock) : 0,
        maximumStock:
          maximum_stock !== undefined && maximum_stock !== ''
            ? parseFloat(maximum_stock)
            : undefined,
        reorderPoint:
          reorder_point !== undefined && reorder_point !== ''
            ? parseFloat(reorder_point)
            : undefined,
        warehouseLocation: warehouse_location,
        imageUrl: image_url,
        purchaseUnit: purchase_unit || undefined,
        conversionFactor:
          conversion_factor !== undefined && conversion_factor !== ''
            ? parseFloat(conversion_factor)
            : undefined,
      },
    });

    await auditLog(req.user.id, 'CREATE', 'material', material.id, null, material, req);
    res.status(201).json({ message: 'Material created.', material });
  } catch (err) {
    next(err);
  }
};

// PUT /api/materials/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.material.findUnique({ where: { id: parseInt(id) } });
    if (!existing) return res.status(404).json({ error: 'Material not found.' });

    const fieldMap = {
      name: 'name',
      description: 'description',
      sku: 'sku',
      barcode: 'barcode',
      category_id: 'categoryId',
      supplier_id: 'supplierId',
      warehouse_id: 'warehouseId',
      quantity: 'quantity',
      unit: 'unit',
      unit_price: 'unitPrice',
      minimum_stock: 'minimumStock',
      maximum_stock: 'maximumStock',
      reorder_point: 'reorderPoint',
      warehouse_location: 'warehouseLocation',
      image_url: 'imageUrl',
      purchase_unit: 'purchaseUnit',
      conversion_factor: 'conversionFactor',
    };

    const intFields = new Set(['categoryId', 'supplierId', 'warehouseId']);
    const floatFields = new Set([
      'quantity',
      'unitPrice',
      'minimumStock',
      'maximumStock',
      'reorderPoint',
      'conversionFactor',
    ]);

    const data = {};
    for (const [bodyKey, prismaKey] of Object.entries(fieldMap)) {
      if (req.body[bodyKey] === undefined) continue;
      const val = req.body[bodyKey];
      if (intFields.has(prismaKey))
        data[prismaKey] = val !== null && val !== '' ? parseInt(val) : null;
      else if (floatFields.has(prismaKey))
        data[prismaKey] = val !== null && val !== '' ? parseFloat(val) : null;
      else data[prismaKey] = val;
    }

    if (data.warehouseId !== undefined) {
      const warehouseValidation = await validateMaterialWarehouse(data.warehouseId);
      if (!warehouseValidation.ok) {
        return res.status(400).json({ error: warehouseValidation.error });
      }
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: 'No fields to update.' });
    }

    const updated = await prisma.material.update({ where: { id: parseInt(id) }, data });
    await auditLog(req.user.id, 'UPDATE', 'material', id, existing, updated, req);

    if (Number(updated.quantity) <= Number(updated.minimumStock)) {
      sendLowStockAlert([updated]).catch(console.error);
    }

    res.json({ message: 'Material updated.', material: updated });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/materials/:id
exports.archive = async (req, res, next) => {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return res.status(400).json({ error: 'Invalid material ID. Must be a number.' });
    }

    try {
      await prisma.material.update({
        where: { id: parsedId },
        data: { isActive: false },
      });
    } catch (err) {
      if (err.code === 'P2025') {
        return res.status(404).json({ error: 'Material not found.' });
      }
      throw err;
    }

    await auditLog(req.user.id, 'ARCHIVE', 'material', id, null, null, req);
    res.json({ message: 'Material archived.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/materials/:id/restore
exports.restore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return res.status(400).json({ error: 'Invalid material ID. Must be a number.' });
    }

    const material = await prisma.material.findUnique({ where: { id: parsedId } });
    if (!material) return res.status(404).json({ error: 'Material not found.' });

    const updated = await prisma.material.update({
      where: { id: parsedId },
      data: { isActive: true },
    });

    await auditLog(req.user.id, 'RESTORE', 'material', id, material, updated, req);
    res.json({ message: 'Material restored.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/low-stock
exports.getLowStock = async (req, res, next) => {
  try {
    const materials = await prisma.material.findMany({
      where: { isActive: true },
      include: { category: true, supplier: true, warehouse: true },
    });

    const lowStock = materials
      .filter((m) => Number(m.quantity) <= Number(m.minimumStock))
      .sort((a, b) => {
        const ratioA =
          Number(a.minimumStock) === 0 ? 0 : Number(a.quantity) / Number(a.minimumStock);
        const ratioB =
          Number(b.minimumStock) === 0 ? 0 : Number(b.quantity) / Number(b.minimumStock);
        return ratioA - ratioB;
      })
      .map((m) => ({
        ...m,
        category_name: m.category?.name,
        supplier_name: m.supplier?.name,
        warehouse_name: m.warehouse?.name,
      }));

    res.json(lowStock);
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/barcode/:barcode
exports.getByBarcode = async (req, res, next) => {
  try {
    const m = await prisma.material.findUnique({
      where: { barcode: req.params.barcode },
      include: { category: true, supplier: true },
    });
    if (!m) return res.status(404).json({ error: 'Material not found for this barcode.' });

    res.json({
      ...m,
      category_name: m.category?.name,
      supplier_name: m.supplier?.name,
    });
  } catch (err) {
    next(err);
  }
};
