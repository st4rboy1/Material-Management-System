const prisma = require('../config/prisma');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const { sendLowStockAlert } = require('../utils/email');

// Helper: Format a Material with its Stock records for API response
const formatMaterialResponse = (material) => {
  return {
    id: material.id,
    name: material.name,
    description: material.description,
    sku: material.sku,
    barcode: material.barcode,
    category_id: material.categoryId,
    supplier_id: material.supplierId,
    unit: material.unit,
    unit_price: material.unitPrice,
    image_url: material.imageUrl,
    is_active: material.isActive,
    created_at: material.createdAt,
    updated_at: material.updatedAt,
    purchase_unit: material.purchaseUnit ?? null,
    conversion_factor: material.conversionFactor ? Number(material.conversionFactor) : null,
    category_name: material.category?.name,
    supplier_name: material.supplier?.name,
  };
};

// Helper: Format a Stock record with warehouse info
const formatStockResponse = (stock) => {
  return {
    id: stock.id,
    material_id: stock.materialId,
    warehouse_id: stock.warehouseId,
    quantity: Number(stock.quantity),
    minimum_stock: Number(stock.minimumStock),
    maximum_stock: stock.maximumStock ? Number(stock.maximumStock) : null,
    reorder_point: stock.reorderPoint ? Number(stock.reorderPoint) : null,
    warehouse_location: stock.warehouseLocation,
    created_at: stock.createdAt,
    updated_at: stock.updatedAt,
    warehouse_name: stock.warehouse?.name,
    is_low_stock: Number(stock.quantity) <= Number(stock.minimumStock),
  };
};

// GET /api/materials
// Returns one row per Stock record (material + warehouse combination)
// Filters available: search, category_id, supplier_id, low_stock, show_archived
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      category_id,
      supplier_id,
      low_stock,
      show_archived,
      sort_by = 'createdAt',
      sort_order = 'desc',
    } = req.query;
    const skip = (page - 1) * limit;

    // Build Material filter
    let materialWhere = {};
    if (show_archived === 'true') {
      materialWhere.isActive = false;
    } else {
      materialWhere.isActive = true;
    }
    if (search) {
      materialWhere.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (category_id) materialWhere.categoryId = parseInt(category_id);
    if (supplier_id) materialWhere.supplierId = parseInt(supplier_id);

    // Fetch all matching stock records with related data
    // (pagination happens after joining with warehouses)
    const allStock = await prisma.stock.findMany({
      where: {
        material: materialWhere,
      },
      include: {
        material: {
          include: { category: true, supplier: true },
        },
        warehouse: true,
      },
      orderBy: {
        [sort_by === 'created_at' ? 'createdAt' : sort_by]: sort_order === 'asc' ? 'asc' : 'desc',
      },
    });

    // Filter low stock in JS if needed
    let filteredStock = allStock;
    if (low_stock === 'true') {
      filteredStock = allStock.filter((s) => Number(s.quantity) <= Number(s.minimumStock));
    }

    const total = filteredStock.length;
    const paginatedStock = filteredStock.slice(skip, skip + parseInt(limit));

    // Format response: expand stock records with material info
    const rows = paginatedStock.map((s) => {
      const material = formatMaterialResponse(s.material);
      const stock = formatStockResponse(s);
      return {
        ...material,
        ...stock, // Stock fields override if names overlap
      };
    });

    res.json(formatPaginationResponse(rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/:id
// Returns Material with all related Stock records
exports.getById = async (req, res, next) => {
  try {
    const m = await prisma.material.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        category: true,
        supplier: true,
        stock: {
          include: { warehouse: true },
        },
      },
    });
    if (!m) return res.status(404).json({ error: 'Material not found.' });

    const material = formatMaterialResponse(m);
    const stocks = m.stock.map(formatStockResponse);

    res.json({
      ...material,
      stocks,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/materials
// Creates Material with optional warehouse_stocks array
// warehouse_stocks: [{warehouse_id, quantity, minimum_stock, maximum_stock, reorder_point, warehouse_location}, ...]
exports.create = async (req, res, next) => {
  try {
    const {
      name,
      description,
      sku,
      barcode,
      category_id,
      supplier_id,
      unit,
      unit_price,
      image_url,
      purchase_unit,
      conversion_factor,
      warehouse_stocks,
    } = req.body;

    // Create Material first (without warehouse/stock fields)
    const material = await prisma.material.create({
      data: {
        name,
        description,
        sku,
        barcode,
        unit,
        unitPrice: unit_price !== undefined && unit_price !== '' ? parseFloat(unit_price) : 0,
        imageUrl: image_url,
        categoryId: category_id ? parseInt(category_id) : undefined,
        supplierId: supplier_id ? parseInt(supplier_id) : undefined,
        purchaseUnit: purchase_unit || undefined,
        conversionFactor:
          conversion_factor !== undefined && conversion_factor !== ''
            ? parseFloat(conversion_factor)
            : undefined,
      },
      include: {
        category: true,
        supplier: true,
      },
    });

    // Create Stock records if warehouse_stocks provided
    let stocks = [];
    if (Array.isArray(warehouse_stocks) && warehouse_stocks.length > 0) {
      for (const ws of warehouse_stocks) {
        const stock = await prisma.stock.create({
          data: {
            materialId: material.id,
            warehouseId: parseInt(ws.warehouse_id),
            quantity: ws.quantity !== undefined && ws.quantity !== '' ? parseFloat(ws.quantity) : 0,
            minimumStock:
              ws.minimum_stock !== undefined && ws.minimum_stock !== ''
                ? parseFloat(ws.minimum_stock)
                : 0,
            maximumStock:
              ws.maximum_stock !== undefined && ws.maximum_stock !== ''
                ? parseFloat(ws.maximum_stock)
                : undefined,
            reorderPoint:
              ws.reorder_point !== undefined && ws.reorder_point !== ''
                ? parseFloat(ws.reorder_point)
                : undefined,
            warehouseLocation: ws.warehouse_location,
          },
          include: { warehouse: true },
        });
        stocks.push(stock);
      }
    }

    await auditLog(req.user.id, 'CREATE', 'material', material.id, null, material, req);

    const materialData = formatMaterialResponse(material);
    const stocksData = stocks.map(formatStockResponse);

    res.status(201).json({
      message: 'Material created.',
      material: {
        ...materialData,
        stocks: stocksData,
      },
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/materials/:id
// Updates Material fields only (name, description, sku, barcode, category, supplier, unit, unit_price, purchase_unit, conversion_factor, image_url, is_active)
// Note: Stock records should be updated via PATCH /api/materials/:id/stock/:stock_id (separate endpoint)
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.material.findUnique({
      where: { id: parseInt(id) },
      include: { category: true, supplier: true },
    });
    if (!existing) return res.status(404).json({ error: 'Material not found.' });

    // Only allow updating Material fields (NOT warehouse/stock fields)
    const allowedFields = {
      name: 'name',
      description: 'description',
      sku: 'sku',
      barcode: 'barcode',
      category_id: 'categoryId',
      supplier_id: 'supplierId',
      unit: 'unit',
      unit_price: 'unitPrice',
      image_url: 'imageUrl',
      purchase_unit: 'purchaseUnit',
      conversion_factor: 'conversionFactor',
      is_active: 'isActive',
    };

    const intFields = new Set(['categoryId', 'supplierId']);
    const floatFields = new Set(['unitPrice', 'conversionFactor']);
    const boolFields = new Set(['isActive']);

    const data = {};
    for (const [bodyKey, prismaKey] of Object.entries(allowedFields)) {
      if (req.body[bodyKey] === undefined) continue;
      const val = req.body[bodyKey];
      if (intFields.has(prismaKey)) {
        data[prismaKey] = val !== null && val !== '' ? parseInt(val) : null;
      } else if (floatFields.has(prismaKey)) {
        data[prismaKey] = val !== null && val !== '' ? parseFloat(val) : null;
      } else if (boolFields.has(prismaKey)) {
        data[prismaKey] = Boolean(val);
      } else {
        data[prismaKey] = val;
      }
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: 'No fields to update.' });
    }

    const updated = await prisma.material.update({
      where: { id: parseInt(id) },
      data,
      include: { category: true, supplier: true },
    });

    await auditLog(req.user.id, 'UPDATE', 'material', id, existing, updated, req);

    const materialData = formatMaterialResponse(updated);
    res.json({ message: 'Material updated.', material: materialData });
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
// Returns Stock records where quantity <= minimumStock with material and warehouse info
exports.getLowStock = async (req, res, next) => {
  try {
    const lowStockRecords = await prisma.stock.findMany({
      where: {
        material: { isActive: true },
      },
      include: {
        material: {
          include: { category: true, supplier: true },
        },
        warehouse: true,
      },
      orderBy: [{ materialId: 'asc' }, { warehouseId: 'asc' }],
    });

    // Filter and sort by stock ratio (quantity / minimumStock)
    const filtered = lowStockRecords
      .filter((s) => Number(s.quantity) <= Number(s.minimumStock))
      .sort((a, b) => {
        const ratioA =
          Number(a.minimumStock) === 0 ? 0 : Number(a.quantity) / Number(a.minimumStock);
        const ratioB =
          Number(b.minimumStock) === 0 ? 0 : Number(b.quantity) / Number(b.minimumStock);
        return ratioA - ratioB;
      });

    // Format response: expand stock records with material info
    const rows = filtered.map((s) => {
      const material = formatMaterialResponse(s.material);
      const stock = formatStockResponse(s);
      return {
        ...material,
        ...stock,
      };
    });

    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/barcode/:barcode
// Returns Material with all related Stock records
exports.getByBarcode = async (req, res, next) => {
  try {
    const m = await prisma.material.findUnique({
      where: { barcode: req.params.barcode },
      include: {
        category: true,
        supplier: true,
        stock: {
          include: { warehouse: true },
        },
      },
    });
    if (!m) return res.status(404).json({ error: 'Material not found for this barcode.' });

    const material = formatMaterialResponse(m);
    const stocks = m.stock.map(formatStockResponse);

    res.json({
      ...material,
      stocks,
    });
  } catch (err) {
    next(err);
  }
};
